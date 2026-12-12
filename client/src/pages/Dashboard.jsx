import { Link, useNavigate } from 'react-router-dom';
import { Users, IndianRupee, ScanLine, AlertTriangle, Wallet, Target, UserPlus, Cake, CalendarClock, ArrowRight, Activity, Receipt } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Card, StatCard, Spinner, Avatar, Badge, Empty, Progress, Button } from '../components/ui';
import { AreaTrend, Bars, Donut } from '../components/charts';
import { inr, compactInr, monthLabel, date, time, daysLeft, t12, dayjs } from '../lib/format';

const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data: d, isLoading } = useApi('dashboard', '/dashboard', { refetchInterval: 60_000 });
  if (isLoading || !d) return <Spinner />;
  const k = d.kpis;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const isMgr = user.role !== 'trainer';
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand-600 dark:text-brand-400">{dayjs().format('dddd, D MMMM')}</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{greet}, {user.name.split(' ')[0]} 👋</h1>
          <p className="mt-1 text-sm muted">Here's how your gym is doing today.</p>
        </div>
        <div className="flex gap-2">
          {isMgr && <Button variant="secondary" icon={Receipt} onClick={() => nav('/billing?new=1')}>New sale</Button>}
          {isMgr && <Button icon={UserPlus} onClick={() => nav('/members?new=1')}>Add member</Button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active members" value={k.active} icon={Users} tone="lime" hint={`of ${k.totalMembers} total · ${k.retention}% retention`} onClick={() => nav('/members?status=active')} />
        {isMgr ? <StatCard label="Revenue this month" value={compactInr(k.thisMonthRevenue)} icon={IndianRupee} tone="teal" delta={pct(k.thisMonthRevenue, k.prevMonthRevenue)} hint="vs last month" onClick={() => nav('/reports')} />
          : <StatCard label="New this month" value={k.newThisMonth} icon={UserPlus} tone="teal" />}
        <StatCard label="Check-ins today" value={k.todayCheckIns} icon={ScanLine} tone="blue" hint="Live" onClick={() => nav('/attendance')} />
        <StatCard label="Expiring in 7 days" value={k.expiringSoon} icon={AlertTriangle} tone="amber" hint="Send renewal reminders" onClick={() => nav(isMgr ? '/reminders' : '/members')} />
      </div>
      {isMgr && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Today's collection" value={inr(k.todayRevenue)} icon={Wallet} tone="violet" onClick={() => nav('/billing')} />
          <StatCard label="Pending dues" value={inr(k.totalDue)} icon={AlertTriangle} tone="rose" onClick={() => nav('/reminders?tab=dues')} />
          <StatCard label="Open leads" value={k.openLeads} icon={Target} tone="blue" onClick={() => nav('/leads')} />
          <StatCard label="New members" value={k.newThisMonth} icon={UserPlus} tone="lime" delta={pct(k.newThisMonth, k.newPrevMonth)} hint="this month" />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {isMgr ? (
          <Card title="Revenue vs expenses" subtitle="Last 12 months" className="xl:col-span-2" action={<Link to="/reports" className="text-xs font-semibold text-brand-600 dark:text-brand-400">Reports →</Link>}>
            <AreaTrend data={d.revenue} x="month" xFmt={monthLabel} money series={[{ key: 'revenue', name: 'Revenue' }, { key: 'expenses', name: 'Expenses', color: '#fb7185' }]} />
          </Card>
        ) : (
          <Card title="Check-ins" subtitle="Last 14 days" className="xl:col-span-2"><Bars data={d.attendance} x="day" xFmt={(v) => dayjs(v).format('D MMM')} series={[{ key: 'count', name: 'Check-ins' }]} /></Card>
        )}
        <Card title="Active plans" subtitle="Members by plan">
          {d.planMix.length ? <Donut data={d.planMix} center="Active" height={170} /> : <Empty title="No active plans" />}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {isMgr && <Card title="Check-ins" subtitle="Last 14 days"><Bars data={d.attendance} x="day" height={220} xFmt={(v) => dayjs(v).format('D')} series={[{ key: 'count', name: 'Check-ins' }]} /></Card>}
        <Card title="Peak hours" subtitle="Last 30 days — plan staff around the rush"><Bars data={d.peak} x="hour" height={220} xFmt={(h) => (h % 3 === 0 ? dayjs().hour(h).format('hA') : '')} series={[{ key: 'count', name: 'Check-ins', color: '#38bdf8' }]} /></Card>
        <Card title="Today's classes" action={<Link to="/classes" className="text-xs font-semibold text-brand-600 dark:text-brand-400">Schedule →</Link>}>
          {!d.classesToday.length ? <Empty icon={CalendarClock} title="No classes today" /> : (
            <div className="space-y-3">
              {d.classesToday.map((c) => (
                <div key={c._id} className="flex items-center gap-3">
                  <div className="w-16 text-xs font-semibold muted">{t12(c.startTime)}</div>
                  <div className="h-9 w-1 rounded-full" style={{ background: c.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.name}</p>
                    <p className="text-xs muted">{c.trainer?.name} · {c.room}</p>
                    <Progress value={c.booked} max={c.capacity} />
                  </div>
                  <span className="text-xs font-semibold">{c.booked}/{c.capacity}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Expiring soon" action={<Link to="/reminders" className="text-xs font-semibold text-brand-600 dark:text-brand-400">Remind all →</Link>} pad={false}>
          {!d.expiring.length ? <Empty title="No renewals due this week" /> : d.expiring.map((m) => {
            const left = daysLeft(m.expiryDate);
            return (
              <Link to={`/members/${m._id}`} key={m._id} className="flex items-center gap-3 border-b border-ink-100 px-5 py-3 last:border-0 hover:bg-ink-50 dark:border-white/5 dark:hover:bg-white/[.02]">
                <Avatar src={m.photo} name={m.name} size={36} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{m.name}</p><p className="text-xs muted">{m.currentMembership?.planName} · ends {date(m.expiryDate, 'D MMM')}</p></div>
                <Badge tone={left <= 2 ? 'red' : 'amber'}>{left <= 0 ? 'today' : `${left}d left`}</Badge>
              </Link>
            );
          })}
        </Card>
        <Card title="Live check-ins" action={<Activity className="h-4 w-4 animate-pulse text-emerald-500" />} pad={false}>
          {!d.todayAtt.length ? <Empty icon={ScanLine} title="No check-ins yet today" /> : d.todayAtt.map((a) => a.member && (
            <div key={a._id} className="flex items-center gap-3 border-b border-ink-100 px-5 py-3 last:border-0 dark:border-white/5">
              <Avatar src={a.member.photo} name={a.member.name} size={36} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{a.member.name}</p><p className="text-xs muted">{a.member.memberCode}</p></div>
              <span className="text-xs muted">{time(a.checkIn)}</span>
            </div>
          ))}
        </Card>
        {isMgr ? (
          <Card title="Recent payments" action={<Link to="/billing" className="text-xs font-semibold text-brand-600 dark:text-brand-400">All →</Link>} pad={false}>
            {d.recentPayments.map((p) => (
              <Link to={`/invoice/${p._id}`} key={p._id} className="flex items-center gap-3 border-b border-ink-100 px-5 py-3 last:border-0 hover:bg-ink-50 dark:border-white/5 dark:hover:bg-white/[.02]">
                <Avatar src={p.member?.photo} name={p.member?.name || 'Walk-in'} size={36} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.member?.name || 'Walk-in sale'}</p><p className="text-xs capitalize muted">{p.category} · {p.mode}</p></div>
                <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">+{inr(p.amount)}</span>
              </Link>
            ))}
          </Card>
        ) : null}
      </div>

      {(d.birthdays.length > 0 || isMgr) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {d.birthdays.length > 0 && (
            <Card title="Birthdays today 🎂">
              <div className="flex flex-wrap gap-3">
                {d.birthdays.map((m) => <Link key={m._id} to={`/members/${m._id}`} className="flex items-center gap-2 rounded-full bg-ink-100 py-1 pl-1 pr-3 text-sm dark:bg-white/5"><Avatar src={m.photo} name={m.name} size={28} />{m.name}<Cake className="h-3.5 w-3.5 text-pink-500" /></Link>)}
              </div>
            </Card>
          )}
          {isMgr && (
            <Card title="Lead pipeline" action={<Link to="/leads" className="text-xs font-semibold text-brand-600 dark:text-brand-400">Open board <ArrowRight className="inline h-3 w-3" /></Link>}>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {d.pipeline.map((p) => (
                  <div key={p.status} className="rounded-xl bg-ink-50 p-3 text-center dark:bg-white/[.03]">
                    <p className="font-display text-xl font-bold">{p.count}</p><p className="text-[11px] capitalize muted">{p.status}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
