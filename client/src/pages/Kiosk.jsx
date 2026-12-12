import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Keyboard } from 'lucide-react';
import api from '../lib/api';
import { useSettings } from '../lib/hooks';
import QrScanner from '../components/QrScanner';
import { Avatar } from '../components/ui';
import { date, daysLeft, dayjs } from '../lib/format';

export default function Kiosk() {
  const { data: s } = useSettings();
  const [res, setRes] = useState(null);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(dayjs());
  useEffect(() => { const t = setInterval(() => setNow(dayjs()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!res) return; const t = setTimeout(() => setRes(null), 5000); return () => clearTimeout(t); }, [res]);
  const check = useCallback(async (c) => {
    try { const r = await api.post('/attendance/checkin', { code: c, method: 'kiosk' }); setRes({ ok: true, ...r }); }
    catch (e) { setRes({ ok: false, message: e.message, member: e.data?.member }); }
  }, []);
  const left = res?.member?.expiryDate ? daysLeft(res.member.expiryDate) : null;
  return (
    <div className="dark min-h-screen bg-ink-950 text-white">
      <div className="absolute -left-40 top-0 h-[30rem] w-[30rem] rounded-full bg-brand-400/15 blur-3xl" />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col p-6">
        <div className="flex items-center justify-between">
          <Link to="/attendance" className="btn-ghost btn-sm text-ink-400"><ArrowLeft className="h-4 w-4" />Exit kiosk</Link>
          <div className="text-right"><p className="font-display text-3xl font-bold tabular-nums">{now.format('hh:mm:ss A')}</p><p className="text-sm text-ink-400">{now.format('dddd, D MMMM')}</p></div>
        </div>
        <div className="grid flex-1 items-center gap-10 py-8 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[.2em] text-brand-400">{s?.gymName}</p>
            <h1 className="mt-3 text-5xl font-extrabold leading-tight">Scan your<br />member QR</h1>
            <p className="mt-4 text-lg text-ink-400">Hold your card or the QR in your member app up to the camera.</p>
            <form onSubmit={(e) => { e.preventDefault(); if (code) { check(code); setCode(''); } }} className="mt-8 flex max-w-sm gap-2">
              <div className="relative flex-1"><Keyboard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" /><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Or type your code" className="input h-12 border-white/10 bg-white/5 pl-9 text-white" /></div>
              <button className="btn-primary h-12">Enter</button>
            </form>
          </div>
          <div className="relative">
            <QrScanner onScan={check} className="aspect-square w-full ring-1 ring-white/10" />
            {res && (
              <div className={`absolute inset-0 grid place-items-center rounded-2xl p-8 text-center backdrop-blur-md animate-fade-in ${res.ok ? 'bg-emerald-950/90' : 'bg-rose-950/90'}`}>
                <div>
                  {res.member ? <Avatar src={res.member.photo} name={res.member.name} size={120} className="mx-auto ring-4 ring-white/20" /> : null}
                  <div className="mt-5 flex items-center justify-center gap-2">{res.ok ? <CheckCircle2 className="h-8 w-8 text-emerald-400" /> : <XCircle className="h-8 w-8 text-rose-400" />}
                    <p className="font-display text-3xl font-bold">{res.ok ? (res.already ? 'Welcome back!' : `Hi ${res.member.name.split(' ')[0]}!`) : 'Please see the front desk'}</p></div>
                  <p className="mt-2 text-lg text-white/80">{res.ok ? (res.already ? 'You are already checked in today.' : 'Have a great workout 💪') : res.message}</p>
                  {res.ok && left !== null && <p className={`mt-4 inline-block rounded-full px-4 py-1.5 text-sm font-semibold ${left <= 7 ? 'bg-amber-400 text-ink-950' : 'bg-white/10'}`}>{left <= 7 ? `Membership ends in ${left} day${left === 1 ? '' : 's'} — renew at the desk` : `Valid till ${date(res.member.expiryDate)}`}</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
