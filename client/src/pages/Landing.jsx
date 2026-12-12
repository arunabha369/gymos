import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, MapPin, Phone, Clock, Mail, Star, ArrowRight, Dumbbell, HeartPulse, Users, Sparkles, Menu, X } from 'lucide-react';
import { useApi } from '../lib/hooks';
import api, { fileUrl } from '../lib/api';
import { Avatar, Spinner } from '../components/ui';
import { inr, t12 } from '../lib/format';
import { durationLabel } from './Plans';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export default function Landing() {
  const { data, isLoading } = useApi('public', '/public/info');
  const [f, setF] = useState({ name: '', phone: '', interest: '', message: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  if (isLoading) return <Spinner className="min-h-screen" />;
  const { gym: g, plans, classes, trainers } = data;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/public/enquiry', f); setSent(true); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const memberships = plans.filter((p) => p.type === 'membership' && p.durationUnit === 'months');
  const days = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="dark min-h-screen bg-ink-950 text-white">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/5 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <a href="#top" className="flex items-center gap-2.5 font-display text-lg font-bold">
            {g.logo ? <img src={fileUrl(g.logo)} className="h-9 w-9 rounded-xl object-cover" alt="" /> : <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400 text-ink-950"><Dumbbell className="h-5 w-5" /></span>}{g.gymName}
          </a>
          <nav className="ml-auto hidden items-center gap-6 text-sm text-ink-300 md:flex"><a href="#plans" className="hover:text-white">Plans</a><a href="#classes" className="hover:text-white">Classes</a><a href="#trainers" className="hover:text-white">Trainers</a><a href="#contact" className="hover:text-white">Contact</a></nav>
          <Link to="/login" className="btn-secondary btn-sm ml-auto hidden border-white/10 bg-white/5 text-white md:ml-0 md:inline-flex">Member login</Link>
          <a href="#join" className="btn-primary btn-sm hidden md:inline-flex">Free trial</a>
          <button className="ml-auto md:hidden" onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        </div>
        {menu && <div className="flex flex-col gap-3 border-t border-white/5 p-5 text-sm md:hidden" onClick={() => setMenu(false)}><a href="#plans">Plans</a><a href="#classes">Classes</a><a href="#trainers">Trainers</a><a href="#contact">Contact</a><Link to="/login">Member login</Link></div>}
      </header>

      <section id="top" className="relative overflow-hidden pt-32 pb-20">
        <div className="absolute -left-40 top-10 h-[34rem] w-[34rem] rounded-full bg-brand-400/20 blur-3xl" />
        <div className="absolute right-0 top-40 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-brand-300"><Sparkles className="h-3.5 w-3.5" />{g.address?.split(',').slice(-2).join(',').trim() || 'Now open'}</span>
            <h1 className="mt-5 font-display text-5xl font-extrabold leading-[1.05] sm:text-6xl">{g.tagline || 'Train hard. Live strong.'}</h1>
            <p className="mt-5 max-w-lg text-lg text-ink-300">Modern equipment, certified coaches and group classes every day. Track your workouts, diet and progress in our member app.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#join" className="btn-primary h-12 px-6 text-base">Book a free trial <ArrowRight className="h-4 w-4" /></a><a href="#plans" className="btn-secondary h-12 border-white/10 bg-white/5 px-6 text-base text-white">See plans</a></div>
            <div className="mt-10 flex gap-8 text-sm">{[[`${trainers.length}+`, 'Expert coaches'], [`${classes.length}`, 'Weekly classes'], ['7', 'Days a week']].map(([a, b]) => <div key={b}><p className="font-display text-3xl font-bold text-brand-400">{a}</p><p className="text-ink-400">{b}</p></div>)}</div>
          </div>
          <div className="relative grid grid-cols-2 gap-4">
            {[{ i: Dumbbell, t: 'Strength zone', d: 'Free weights, racks and plate-loaded machines' }, { i: HeartPulse, t: 'Cardio deck', d: 'Treadmills, bikes and rowers with a view' }, { i: Users, t: 'Group classes', d: 'Yoga, Zumba, HIIT, CrossFit-style WODs' }, { i: Star, t: 'Personal training', d: 'One-on-one coaching with diet plans' }].map(({ i: I, t, d }, k) => (
              <div key={t} className={`rounded-3xl border border-white/10 bg-white/[.04] p-6 ${k % 2 ? 'translate-y-8' : ''}`}><I className="h-8 w-8 text-brand-400" /><p className="mt-4 font-semibold">{t}</p><p className="mt-1 text-sm text-ink-400">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center font-display text-4xl font-bold">Simple, honest pricing</h2>
        <p className="mt-3 text-center text-ink-400">No hidden charges. All prices + 18% GST.</p>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {memberships.map((p) => (
            <div key={p._id} className={`relative flex flex-col rounded-3xl border p-6 ${p.popular ? 'border-brand-400 bg-brand-400/[.07]' : 'border-white/10 bg-white/[.03]'}`}>
              {p.popular && <span className="absolute -top-3 left-6 rounded-full bg-brand-400 px-3 py-1 text-xs font-bold text-ink-950">Most popular</span>}
              <p className="text-sm text-ink-400">{durationLabel(p)}</p><p className="font-display text-xl font-bold">{p.name}</p>
              <p className="mt-4 font-display text-4xl font-extrabold">{inr(p.price)}</p>
              <p className="text-xs text-ink-400">{inr(Math.round(p.price / (p.durationValue || 1)))}/month{p.admissionFee ? ` · ${inr(p.admissionFee)} joining` : ''}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">{(p.features || []).map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-400" />{x}</li>)}</ul>
              <a href="#join" onClick={() => setF((s) => ({ ...s, interest: p.name }))} className={`mt-6 ${p.popular ? 'btn-primary' : 'btn-secondary border-white/10 bg-white/5 text-white'}`}>Choose {p.name}</a>
            </div>
          ))}
        </div>
        {plans.filter((p) => p.type !== 'membership' || p.durationUnit !== 'months').length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">{plans.filter((p) => p.type !== 'membership' || p.durationUnit !== 'months').map((p) => <span key={p._id} className="rounded-full border border-white/10 px-4 py-2 text-ink-300">{p.name} · <b className="text-white">{inr(p.price)}</b></span>)}</div>
        )}
      </section>

      <section id="classes" className="border-y border-white/5 bg-white/[.02] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-4xl font-bold">Weekly timetable</h2>
          <p className="mt-3 text-ink-400">Members book classes from the app. Spots are limited.</p>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {days.map((d) => (
              <div key={d} className="rounded-2xl border border-white/10 p-3">
                <p className="mb-3 text-sm font-semibold text-brand-400">{DOW[d]}</p>
                <div className="space-y-2">{classes.filter((c) => c.dayOfWeek === d).map((c) => <div key={c._id} className="rounded-xl bg-white/5 p-2.5" style={{ borderLeft: `3px solid ${c.color}` }}><p className="text-xs text-ink-400">{t12(c.startTime)}</p><p className="text-sm font-medium">{c.name}</p><p className="text-[11px] text-ink-500">{c.trainer?.name}</p></div>)}
                  {!classes.some((c) => c.dayOfWeek === d) && <p className="text-xs text-ink-500">Open gym</p>}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="trainers" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="font-display text-4xl font-bold">Meet your coaches</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {trainers.map((t) => (
            <div key={t._id} className="rounded-3xl border border-white/10 bg-white/[.03] p-6 text-center">
              <Avatar src={t.photo} name={t.name} size={96} className="mx-auto !ring-white/10" />
              <p className="mt-4 font-semibold">{t.name}</p>
              <p className="mt-1 text-xs text-brand-300">{(t.specializations || []).slice(0, 3).join(' · ')}</p>
              {t.bio && <p className="mt-3 text-sm text-ink-400">{t.bio}</p>}
              <p className="mt-3 inline-flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{t.rating}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="join" className="mx-auto max-w-6xl px-5 pb-20">
        <div className="grid overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-brand-400/15 via-white/[.03] to-sky-500/10 lg:grid-cols-2">
          <div className="p-8 sm:p-12">
            <h2 className="font-display text-4xl font-bold">Your first session is on us</h2>
            <p className="mt-3 text-ink-300">Leave your number and we'll call you to book a free trial and a body-composition check.</p>
            <div id="contact" className="mt-8 space-y-3 text-sm text-ink-300">
              {g.address && <p className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-brand-400" />{g.address}</p>}
              {g.phone && <p className="flex gap-3"><Phone className="h-5 w-5 text-brand-400" /><a href={`tel:${g.phone}`}>{g.phone}</a></p>}
              {g.email && <p className="flex gap-3"><Mail className="h-5 w-5 text-brand-400" />{g.email}</p>}
              {g.openingHours && <p className="flex gap-3"><Clock className="h-5 w-5 text-brand-400" />{g.openingHours}</p>}
            </div>
          </div>
          <div className="bg-ink-950/50 p-8 sm:p-12">
            {sent ? (
              <div className="grid h-full place-items-center text-center"><div><div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-400 text-ink-950"><Check className="h-8 w-8" /></div><p className="mt-4 font-display text-2xl font-bold">Thanks, {f.name.split(' ')[0]}!</p><p className="mt-2 text-ink-400">We'll call you shortly to set up your free trial.</p></div></div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <input required className="input h-12 border-white/10 bg-white/5 text-white" placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
                <input required className="input h-12 border-white/10 bg-white/5 text-white" placeholder="Phone number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
                <select className="input h-12 border-white/10 bg-white/5 text-white" value={f.interest} onChange={(e) => setF({ ...f, interest: e.target.value })}>
                  <option value="">What are you interested in?</option>{['Weight loss', 'Muscle gain', 'General fitness', 'Personal training', 'Group classes', ...memberships.map((p) => p.name)].map((x) => <option key={x}>{x}</option>)}
                </select>
                <textarea className="input min-h-[96px] border-white/10 bg-white/5 text-white" placeholder="Anything we should know? (optional)" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
                <button disabled={busy} className="btn-primary h-12 w-full text-base">{busy ? 'Sending…' : 'Book my free trial'}</button>
              </form>
            )}
          </div>
        </div>
      </section>
      <footer className="border-t border-white/5 py-8 text-center text-sm text-ink-500">© {new Date().getFullYear()} {g.gymName} · <Link to="/login" className="hover:text-white">Staff & member login</Link></footer>
    </div>
  );
}
