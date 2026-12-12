import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ScanLine, Camera, LogOut, Users, Monitor, Clock, Download } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { Card, PageHeader, Button, Avatar, Badge, Table, Empty, Spinner, StatCard, Input, Tabs } from '../components/ui';
import { Bars } from '../components/charts';
import QrScanner from '../components/QrScanner';
import { time, date, dayjs, downloadCSV, daysLeft } from '../lib/format';

export default function Attendance() {
  const [code, setCode] = useState('');
  const [cam, setCam] = useState(false);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('today');
  const [range, setRange] = useState({ from: dayjs().subtract(6, 'day').format('YYYY-MM-DD'), to: dayjs().format('YYYY-MM-DD') });
  const { data: today, isLoading } = useApi('attendance-today', '/attendance/today', { refetchInterval: 30_000 });
  const { data: hist } = useApi(['attendance', range], `/attendance?from=${range.from}&to=${range.to}`, { enabled: tab === 'history' });
  const [matches, setMatches] = useState([]);

  const doCheckIn = useCallback(async (payload) => {
    try {
      const r = await api.post('/attendance/checkin', payload);
      setResult({ ok: true, ...r });
      toast.success(r.already ? `${r.member.name} is already checked in` : `Welcome, ${r.member.name.split(' ')[0]}!`);
      setCode(''); setMatches([]);
    } catch (e) {
      setResult({ ok: false, message: e.message, member: e.data?.member });
      toast.error(e.message);
    }
  }, []);
  const checkout = useAction((id) => api.post(`/attendance/${id}/checkout`), { success: 'Checked out', invalidate: ['attendance-today'] });
  const onScan = useCallback((t) => doCheckIn({ code: t, method: 'qr' }), [doCheckIn]);

  const search = async (v) => {
    setCode(v);
    if (v.length < 2) return setMatches([]);
    const r = await api.get('/dashboard/search', { params: { q: v } });
    setMatches(r.members);
  };
  const submit = (e) => { e.preventDefault(); if (code.trim()) doCheckIn({ code: code.trim(), method: 'manual' }); };

  return (
    <div className="space-y-6">
      <PageHeader title="Check-in" subtitle="Scan a member QR, type their code, or search by name." actions={<Link to="/kiosk" className="btn-secondary"><Monitor className="h-4 w-4" />Kiosk mode</Link>} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <form onSubmit={submit} className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <ScanLine className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-500" />
                <input autoFocus value={code} onChange={(e) => search(e.target.value)} placeholder="Member code (PF0012), name or phone" className="input h-14 pl-12 text-base" />
              </div>
              <Button className="h-14 px-6">Check in</Button>
              <Button type="button" variant="secondary" className="h-14" icon={Camera} onClick={() => setCam((c) => !c)}>{cam ? 'Hide' : 'Scan'}</Button>
            </div>
            {matches.length > 0 && (
              <div className="card absolute left-0 right-0 top-16 z-10 p-1.5 dark:bg-ink-900">
                {matches.map((m) => (
                  <button type="button" key={m._id} onClick={() => doCheckIn({ memberId: m._id })} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-ink-100 dark:hover:bg-white/5">
                    <Avatar src={m.photo} name={m.name} size={34} /><span className="flex-1"><span className="block text-sm font-medium">{m.name}</span><span className="text-xs muted">{m.memberCode} · {m.phone}</span></span><Badge status={m.status} />
                  </button>
                ))}
              </div>
            )}
          </form>
          {cam && <QrScanner onScan={onScan} className="mt-4 aspect-video" />}
          {result && (
            <div className={`mt-4 flex items-center gap-4 rounded-2xl p-4 ${result.ok ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
              {result.member && <Avatar src={result.member.photo} name={result.member.name} size={56} />}
              <div className="flex-1">
                <p className={`font-semibold ${result.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{result.ok ? (result.already ? 'Already inside' : 'Checked in ✓') : 'Entry blocked'}</p>
                <p className="text-sm">{result.ok ? `${result.member.name} · ${result.member.currentMembership?.planName || ''}` : result.message}</p>
                {result.member?.expiryDate && <p className="text-xs muted">Membership {daysLeft(result.member.expiryDate) < 0 ? 'expired' : 'valid till'} {date(result.member.expiryDate)}{result.member.currentMembership?.due > 0 ? ` · Due ₹${result.member.currentMembership.due}` : ''}</p>}
              </div>
              {result.member && <Link to={`/members/${result.member._id}`} className="btn-secondary btn-sm">Profile</Link>}
            </div>
          )}
        </Card>
        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-1">
          <StatCard label="Checked in today" value={today?.items?.length ?? '…'} icon={Users} tone="lime" />
          <StatCard label="In the gym now" value={today?.inside ?? '…'} icon={Clock} tone="blue" hint="Not checked out yet" />
        </div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'today', label: "Today's log" }, { value: 'history', label: 'History & trends' }]} />
      {tab === 'today' ? (
        <Card pad={false}>
          {isLoading ? <Spinner /> : (
            <Table rows={today.items} empty={<Empty icon={ScanLine} title="No check-ins yet today" />} columns={[
              { label: 'Member', render: (a) => <Link to={`/members/${a.member._id}`} className="flex items-center gap-3"><Avatar src={a.member.photo} name={a.member.name} size={34} /><div><p className="font-medium">{a.member.name}</p><p className="text-xs muted">{a.member.memberCode}</p></div></Link> },
              { label: 'In', render: (a) => time(a.checkIn) }, { label: 'Out', render: (a) => (a.checkOut ? time(a.checkOut) : <Badge tone="green">Inside</Badge>) },
              { label: 'Method', render: (a) => <Badge tone="gray">{a.method}</Badge> },
              { label: '', render: (a) => !a.checkOut && <Button size="sm" variant="secondary" icon={LogOut} onClick={() => checkout.mutate(a._id)}>Check out</Button> },
            ]} />
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <Input label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            <Input label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            <Button variant="secondary" icon={Download} onClick={() => downloadCSV('attendance.csv', (hist?.items || []).map((a) => ({ date: date(a.checkIn), in: time(a.checkIn), out: time(a.checkOut), member: a.member?.name, code: a.member?.memberCode, method: a.method })))}>Export</Button>
          </div>
          {hist && (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Visits per day"><Bars data={Object.entries(hist.byDay).sort().map(([day, count]) => ({ day, count }))} x="day" xFmt={(v) => dayjs(v).format('D MMM')} series={[{ key: 'count', name: 'Visits' }]} /></Card>
                <Card title="By hour of day"><Bars data={hist.byHour.filter((h) => h.hour >= 5 && h.hour <= 23)} x="hour" xFmt={(h) => dayjs().hour(h).format('hA')} series={[{ key: 'count', name: 'Visits', color: '#38bdf8' }]} /></Card>
              </div>
              <Card pad={false} title={`${hist.items.length} visits`}>
                <Table rows={hist.items.slice(0, 200)} columns={[
                  { label: 'Member', render: (a) => <div className="flex items-center gap-2"><Avatar src={a.member.photo} name={a.member.name} size={28} />{a.member.name}</div> },
                  { label: 'Date', render: (a) => date(a.checkIn, 'ddd, D MMM') }, { label: 'In', render: (a) => time(a.checkIn) }, { label: 'Out', render: (a) => time(a.checkOut) },
                ]} />
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}
