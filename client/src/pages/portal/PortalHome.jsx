import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Flame, CalendarDays, Footprints, Megaphone, Pin, ChevronRight, Dumbbell, AlertTriangle } from 'lucide-react';
import { usePortal } from './usePortal';
import { useSettings } from '../../lib/hooks';
import { Card, Spinner, Avatar, Badge, Progress } from '../../components/ui';
import { date, daysLeft, ago, t12, inr, dayjs } from '../../lib/format';

export default function PortalHome() {
  const { data, isLoading } = usePortal();
  const { data: s } = useSettings();
  if (isLoading) return <Spinner />;
  const { member: m, stats, bookings, announcements, attendance } = data;
  const ms = m.currentMembership;
  const left = daysLeft(m.expiryDate);
  const totalDays = ms ? Math.max(1, dayjs(ms.endDate).diff(ms.startDate, 'day')) : 1;
  const week = Array.from({ length: 7 }, (_, i) => dayjs().subtract(6 - i, 'day'));
  const visited = new Set(attendance.map((a) => a.day));
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar src={m.photo} name={m.name} size={56} />
        <div><p className="text-sm muted">{dayjs().hour() < 12 ? 'Good morning' : dayjs().hour() < 17 ? 'Good afternoon' : 'Good evening'}</p><h1 className="font-display text-2xl font-bold">{m.name.split(' ')[0]} 👋</h1></div>
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        <div className="relative overflow-hidden rounded-3xl bg-ink-900 p-6 text-white md:col-span-3">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-400/25 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">{s?.gymName}</p>
              <p className="mt-2 font-display text-2xl font-bold">{ms?.planName || 'No active plan'}</p>
              <p className="text-sm text-ink-300">Member ID {m.memberCode}</p>
              <div className="mt-4"><Badge status={m.status} className="!bg-white/10 !text-white" /></div>
            </div>
            <div className="rounded-2xl bg-white p-2.5"><QRCodeSVG value={m.memberCode} size={104} /></div>
          </div>
          {ms && (
            <div className="relative mt-6">
              <div className="mb-1.5 flex justify-between text-xs text-ink-300"><span>{date(ms.startDate, 'D MMM')}</span><span>{left > 0 ? `${left} days left` : 'Ended'} · {date(ms.endDate, 'D MMM YYYY')}</span></div>
              <Progress value={totalDays - Math.max(0, left)} max={totalDays} />
            </div>
          )}
          <p className="relative mt-4 text-xs text-ink-400">Show this QR at the entrance to check in.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 md:col-span-2 md:grid-cols-1">
          <Stat icon={Flame} label="Day streak" value={stats.streak} tone="text-orange-500" />
          <Stat icon={CalendarDays} label="Visits this month" value={stats.monthVisits} tone="text-sky-500" />
          <Stat icon={Footprints} label="Last visit" value={m.lastCheckIn ? ago(m.lastCheckIn) : '—'} tone="text-brand-500" small />
        </div>
      </div>
      {(left !== null && left <= 7) || ms?.due > 0 ? (
        <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
          <p>{left !== null && left <= 7 ? (left < 0 ? `Your membership ended on ${date(m.expiryDate)}. ` : `Your membership ends in ${left} day${left === 1 ? '' : 's'}. `) : ''}{ms?.due > 0 ? `A balance of ${inr(ms.due)} is pending. ` : ''}You can renew or pay at the front desk{s?.upiId ? ` or by UPI to ${s.upiId}` : ''}.</p>
        </div>
      ) : null}
      <Card title="This week">
        <div className="flex justify-between">{week.map((d) => { const on = visited.has(d.format('YYYY-MM-DD')); return <div key={d.format()} className="flex flex-col items-center gap-1.5"><span className="text-[11px] muted">{d.format('dd')}</span><span className={`grid h-10 w-10 place-items-center rounded-full text-sm font-semibold ${on ? 'bg-brand-400 text-ink-950' : 'bg-ink-100 dark:bg-white/5'}`}>{on ? '✓' : d.format('D')}</span></div>; })}</div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Upcoming classes" action={<Link to="/portal/classes" className="text-sm font-medium text-brand-700 dark:text-brand-400">Book<ChevronRight className="inline h-4 w-4" /></Link>}>
          {bookings.length === 0 ? <p className="py-4 text-sm muted">No classes booked. Find one you like in Classes.</p> : (
            <div className="space-y-2">{bookings.slice(0, 4).map((b) => <div key={b._id} className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 dark:bg-white/5"><span className="h-9 w-1.5 rounded-full" style={{ background: b.gymClass.color }} /><div className="flex-1"><p className="text-sm font-medium">{b.gymClass.name}</p><p className="text-xs muted">{dayjs(b.date).format('ddd D MMM')} · {t12(b.gymClass.startTime)} · {b.gymClass.trainer?.name}</p></div><Badge status={b.status} /></div>)}</div>
          )}
        </Card>
        <Card title="Your coach">
          {m.trainer ? <div className="flex items-center gap-3"><Avatar src={m.trainer.photo} name={m.trainer.name} size={48} /><div className="flex-1"><p className="font-medium">{m.trainer.name}</p><p className="text-xs muted">{(m.trainer.specializations || []).join(' · ')}</p></div><Link to="/portal/training" className="btn-secondary btn-sm"><Dumbbell className="h-4 w-4" />Plan</Link></div> : <p className="py-4 text-sm muted">Ask the front desk to assign you a coach.</p>}
        </Card>
      </div>
      {announcements.length > 0 && (
        <Card title="From the gym">
          <div className="space-y-3">{announcements.map((a) => <div key={a._id} className="flex gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-400/15 text-brand-700 dark:text-brand-300">{a.pinned ? <Pin className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}</div><div><p className="text-sm font-medium">{a.title}</p><p className="text-sm muted">{a.body}</p><p className="mt-0.5 text-xs muted">{ago(a.createdAt)}</p></div></div>)}</div>
        </Card>
      )}
    </div>
  );
}
const Stat = ({ icon: Icon, label, value, tone, small }) => <div className="card card-pad"><Icon className={`h-5 w-5 ${tone}`} /><p className={`mt-2 font-display font-bold ${small ? 'text-base' : 'text-2xl'}`}>{value}</p><p className="text-xs muted">{label}</p></div>;
