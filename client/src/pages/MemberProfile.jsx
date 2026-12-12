import { useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft, Phone, Mail, MapPin, Camera, ScanLine, RefreshCw, Wallet, Snowflake, Play, MessageCircle, Pencil, Trash2, KeyRound,
  Calendar, Droplet, Target, Printer, Plus, Dumbbell, Salad, HeartPulse, Lock, IdCard,
} from 'lucide-react';
import { useApi, useAction, useSettings } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import api, { upload } from '../lib/api';
import { Card, Button, Badge, Avatar, Spinner, Tabs, Table, Empty, Modal, Input, Select, Confirm, Progress, Textarea, cx } from '../components/ui';
import { Lines } from '../components/charts';
import MemberForm from '../components/MemberForm';
import { AssignPlanModal, CollectDueModal } from '../components/BillingModals';
import { inr, date, time, daysLeft, age, title, whatsappLink, fillTemplate, dayjs } from '../lib/format';

export default function MemberProfile() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const canEdit = user.role !== 'trainer';
  const { data, isLoading } = useApi(['member', id], `/members/${id}`);
  const { data: settings } = useSettings();
  const [tab, setTab] = useState('overview');
  const [modal, setModal] = useState(null);
  const [dueMs, setDueMs] = useState(null);
  const fileRef = useRef();
  const inv = ['member', 'members', 'dashboard'];
  const checkIn = useAction(() => api.post('/attendance/checkin', { memberId: id, method: 'manual' }), { success: (r) => (r.already ? 'Already checked in today' : 'Checked in ✅'), invalidate: inv });
  const freeze = useAction((msId) => api.post(`/memberships/${msId}/freeze`, { reason: 'Requested by member' }), { success: 'Membership frozen', invalidate: inv });
  const unfreeze = useAction((msId) => api.post(`/memberships/${msId}/unfreeze`), { success: (r) => `Unfrozen · extended by ${r.extendedByDays} days`, invalidate: inv });
  const del = useAction(() => api.delete(`/members/${id}`), { success: 'Member deleted', invalidate: ['members'], onSuccess: () => nav('/members') });
  const photo = useAction((file) => upload(`/members/${id}/photo`, 'photo', file), { success: 'Photo updated', invalidate: inv });
  const makeLogin = useAction((password) => api.post(`/members/${id}/login`, { password }), { success: (r) => `Login ready for ${r.email}`, invalidate: inv, onSuccess: () => setModal(null) });

  if (isLoading || !data) return <Spinner />;
  const { member: m, memberships, payments, attendance, measurements, assignments, bookings, locker, stats } = data;
  const cur = m.currentMembership;
  const left = daysLeft(m.expiryDate);
  const totalDays = cur ? Math.max(1, dayjs(cur.endDate).diff(cur.startDate, 'day')) : 1;
  const used = cur ? Math.min(totalDays, Math.max(0, dayjs().diff(cur.startDate, 'day'))) : 0;
  const wa = (tpl, vars) => window.open(whatsappLink(m.phone, fillTemplate(tpl, { name: m.name.split(' ')[0], gym: settings?.gymName, ...vars })), '_blank');
  const dueMemberships = memberships.filter((x) => x.due > 0 && x.status !== 'cancelled');

  return (
    <div className="space-y-6">
      <button onClick={() => nav(-1)} className="btn-ghost btn-sm -ml-2"><ArrowLeft className="h-4 w-4" />Back</button>

      <div className="card relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-r from-brand-400/30 via-sky-400/20 to-violet-400/20" />
        <div className="relative flex flex-col gap-6 p-5 pt-14 lg:flex-row lg:items-end">
          <div className="relative w-fit">
            <Avatar src={m.photo} name={m.name} size={104} className="ring-4" />
            {canEdit && <button onClick={() => fileRef.current.click()} className="absolute bottom-1 right-1 grid h-8 w-8 place-items-center rounded-full bg-ink-900 text-white ring-2 ring-white dark:ring-ink-900"><Camera className="h-4 w-4" /></button>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && photo.mutate(e.target.files[0])} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{m.name}</h1><Badge status={m.status} />{m.user && <Badge tone="violet">App access</Badge>}</div>
            <p className="mt-1 text-sm muted">{m.memberCode} · Joined {date(m.joinDate)} · {title(m.gender)}{m.dob ? `, ${age(m.dob)} yrs` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <a href={`tel:${m.phone}`} className="flex items-center gap-1.5 muted hover:text-brand-600"><Phone className="h-3.5 w-3.5" />{m.phone}</a>
              {m.email && <a href={`mailto:${m.email}`} className="flex items-center gap-1.5 muted hover:text-brand-600"><Mail className="h-3.5 w-3.5" />{m.email}</a>}
              {m.address && <span className="flex items-center gap-1.5 muted"><MapPin className="h-3.5 w-3.5" />{m.address}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={ScanLine} loading={checkIn.isPending} onClick={() => checkIn.mutate()}>Check in</Button>
            {canEdit && <Button variant="secondary" icon={RefreshCw} onClick={() => setModal(m.status === 'inactive' ? 'assign' : 'renew')}>{m.status === 'inactive' ? 'Assign plan' : 'Renew'}</Button>}
            {canEdit && dueMemberships.length > 0 && <Button variant="secondary" icon={Wallet} onClick={() => setDueMs(dueMemberships[0])}>Collect {inr(stats.totalDue)}</Button>}
            <Button variant="secondary" icon={MessageCircle} onClick={() => wa(settings?.whatsappTemplateRenewal, { plan: cur?.planName || 'gym', date: date(m.expiryDate) })} title="WhatsApp" />
            <Button variant="secondary" icon={IdCard} onClick={() => setModal('card')} title="Member card" />
            {canEdit && <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')} title="Edit" />}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card card-pad"><p className="text-xs uppercase tracking-wide muted">Days left</p><p className={cx('mt-1 font-display text-2xl font-bold', left !== null && left <= 7 && 'text-amber-500', left !== null && left < 0 && 'text-rose-500')}>{left === null ? '—' : left < 0 ? 'Expired' : left}</p>{cur && <div className="mt-2"><Progress value={used} max={totalDays} tone={left <= 7 ? 'bg-amber-400' : 'bg-brand-400'} /></div>}</div>
        <div className="card card-pad"><p className="text-xs uppercase tracking-wide muted">Total visits</p><p className="mt-1 font-display text-2xl font-bold">{stats.visits}</p><p className="text-xs muted">Last {m.lastCheckIn ? dayjs(m.lastCheckIn).fromNow() : 'never'}</p></div>
        <div className="card card-pad"><p className="text-xs uppercase tracking-wide muted">Lifetime value</p><p className="mt-1 font-display text-2xl font-bold">{inr(stats.totalPaid)}</p><p className="text-xs muted">{payments.length} invoices</p></div>
        <div className="card card-pad"><p className="text-xs uppercase tracking-wide muted">Balance due</p><p className={cx('mt-1 font-display text-2xl font-bold', stats.totalDue > 0 && 'text-rose-500')}>{inr(stats.totalDue)}</p>{stats.totalDue > 0 && <button className="text-xs font-semibold text-emerald-600" onClick={() => wa(settings?.whatsappTemplateDue, { amount: stats.totalDue })}>Send WhatsApp reminder</button>}</div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'overview', label: 'Overview' }, { value: 'memberships', label: 'Memberships', count: memberships.length }, { value: 'payments', label: 'Payments', count: payments.length },
        { value: 'attendance', label: 'Attendance' }, { value: 'progress', label: 'Progress' }, { value: 'training', label: 'Workout & diet' }, { value: 'classes', label: 'Classes', count: bookings.length },
      ]} />

      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Current membership" className="lg:col-span-2">
            {!cur ? <Empty title="No membership" text="Assign a plan to activate this member." action={canEdit && <Button onClick={() => setModal('assign')}>Assign plan</Button>} /> : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="font-display text-xl font-bold">{cur.planName}</p><p className="text-sm muted">{date(cur.startDate)} → {date(cur.endDate)}</p></div>
                  <div className="flex gap-2">
                    {canEdit && cur.status === 'active' && <Button variant="secondary" size="sm" icon={Snowflake} onClick={() => freeze.mutate(cur._id)}>Freeze</Button>}
                    {canEdit && cur.status === 'frozen' && <Button size="sm" icon={Play} onClick={() => unfreeze.mutate(cur._id)}>Unfreeze</Button>}
                  </div>
                </div>
                <Progress value={used} max={totalDays} />
                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Info label="Total" value={inr(cur.total, 2)} /><Info label="Paid" value={inr(cur.paid, 2)} /><Info label="Due" value={inr(cur.due, 2)} /><Info label="Sessions used" value={cur.sessionsUsed || 0} />
                </div>
                {cur.status === 'frozen' && <p className="rounded-xl bg-sky-500/10 p-3 text-sm text-sky-700 dark:text-sky-300">Frozen since {date(cur.freezes?.at(-1)?.from)}. Unfreezing extends the end date by the frozen days.</p>}
              </div>
            )}
          </Card>
          <Card title="Profile">
            <div className="space-y-3 text-sm">
              <Row icon={Target} label="Goal" value={title(m.goal)} /><Row icon={Droplet} label="Blood group" value={m.bloodGroup || '—'} />
              <Row icon={Calendar} label="Birthday" value={m.dob ? date(m.dob, 'D MMMM') : '—'} /><Row icon={Dumbbell} label="Trainer" value={m.trainer?.name || '—'} />
              <Row icon={Lock} label="Locker" value={locker ? `${locker.number} · till ${date(locker.expiresAt)}` : '—'} />
              <Row icon={HeartPulse} label="Medical" value={m.medicalNotes || 'None noted'} />
              <Row icon={Phone} label="Emergency" value={m.emergencyContact?.name ? `${m.emergencyContact.name} (${m.emergencyContact.relation}) ${m.emergencyContact.phone}` : '—'} />
            </div>
            {canEdit && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-ink-100 pt-4 dark:border-white/5">
                <Button variant="secondary" size="sm" icon={KeyRound} onClick={() => setModal('login')}>{m.user ? 'Reset app password' : 'Give app access'}</Button>
                {user.role === 'admin' && <Button variant="danger" size="sm" icon={Trash2} onClick={() => setModal('delete')}>Delete</Button>}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'memberships' && (
        <Card pad={false}>
          <Table rows={memberships} columns={[
            { label: 'Plan', render: (x) => <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: x.plan?.color }} /><span className="font-medium">{x.planName}</span></div> },
            { label: 'Period', render: (x) => `${date(x.startDate)} → ${date(x.endDate)}` },
            { label: 'Total', render: (x) => inr(x.total, 2) }, { label: 'Paid', render: (x) => inr(x.paid, 2) },
            { label: 'Due', render: (x) => (x.due > 0 ? <button disabled={!canEdit} onClick={() => setDueMs(x)} className="font-semibold text-rose-500 hover:underline">{inr(x.due, 2)}</button> : '—') },
            { label: 'Status', render: (x) => <Badge status={x.status} /> },
          ]} />
        </Card>
      )}

      {tab === 'payments' && (
        <Card pad={false}>
          <Table rows={payments} empty={<Empty title="No payments yet" />} columns={[
            { label: 'Invoice', render: (p) => <span className="font-mono text-xs font-semibold">{p.invoiceNo}</span> },
            { label: 'Date', render: (p) => date(p.date) }, { label: 'For', render: (p) => <span className="capitalize">{p.items?.[0]?.description || p.category}</span> },
            { label: 'Mode', render: (p) => <Badge tone="gray">{p.mode}</Badge> }, { label: 'Amount', render: (p) => <b>{inr(p.amount, 2)}</b> },
            { label: '', render: (p) => <Link to={`/invoice/${p._id}`} className="btn-ghost btn-sm"><Printer className="h-3.5 w-3.5" />Invoice</Link> },
          ]} />
        </Card>
      )}

      {tab === 'attendance' && <AttendanceTab attendance={attendance} />}
      {tab === 'progress' && <ProgressTab memberId={id} measurements={measurements} />}
      {tab === 'training' && <TrainingTab memberId={id} assignments={assignments} />}
      {tab === 'classes' && (
        <Card pad={false}>
          <Table rows={bookings} empty={<Empty title="No class bookings" />} columns={[
            { label: 'Class', render: (b) => <span className="font-medium">{b.gymClass?.name}</span> }, { label: 'Date', render: (b) => date(b.date) },
            { label: 'Time', render: (b) => b.gymClass?.startTime }, { label: 'Trainer', render: (b) => b.gymClass?.trainer?.name }, { label: 'Status', render: (b) => <Badge status={b.status} /> },
          ]} />
        </Card>
      )}

      <MemberForm open={modal === 'edit'} onClose={() => setModal(null)} member={m} />
      <AssignPlanModal open={modal === 'assign' || modal === 'renew'} renew={modal === 'renew'} onClose={() => setModal(null)} member={m} />
      <CollectDueModal open={!!dueMs} onClose={() => setDueMs(null)} membership={dueMs} memberName={m.name} />
      <Confirm open={modal === 'delete'} onClose={() => setModal(null)} loading={del.isPending} onConfirm={() => del.mutate()} title={`Delete ${m.name}?`} message="This removes the member with their memberships, attendance and progress. Invoices stay in your billing records." />
      <LoginModal open={modal === 'login'} onClose={() => setModal(null)} member={m} onSubmit={(p) => makeLogin.mutate(p)} loading={makeLogin.isPending} />
      <Modal open={modal === 'card'} onClose={() => setModal(null)} title="Member card" size="sm" footer={<Button icon={Printer} onClick={() => window.print()}>Print</Button>}>
        <div className="print-area mx-auto w-full max-w-xs overflow-hidden rounded-2xl bg-ink-950 text-white shadow-xl">
          <div className="bg-gradient-to-br from-brand-400 to-brand-600 p-4 text-ink-950"><p className="font-display text-lg font-bold">{settings?.gymName}</p><p className="text-xs font-medium opacity-80">Member card</p></div>
          <div className="flex items-center gap-4 p-4">
            <div className="rounded-xl bg-white p-2"><QRCodeSVG value={m.memberCode} size={96} /></div>
            <div className="min-w-0"><p className="truncate font-semibold">{m.name}</p><p className="font-mono text-sm text-brand-400">{m.memberCode}</p><p className="mt-1 text-xs text-ink-400">Valid till {date(m.expiryDate)}</p></div>
          </div>
          <p className="border-t border-white/10 px-4 py-2 text-center text-[11px] text-ink-400">Scan at the front desk to check in</p>
        </div>
      </Modal>
    </div>
  );
}

const Info = ({ label, value }) => <div className="rounded-xl bg-ink-50 p-3 dark:bg-white/[.03]"><p className="text-xs muted">{label}</p><p className="mt-0.5 font-semibold">{value}</p></div>;
const Row = ({ icon: I, label, value }) => <div className="flex gap-3"><I className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" /><span className="w-24 shrink-0 muted">{label}</span><span className="min-w-0 flex-1 font-medium">{value}</span></div>;

function LoginModal({ open, onClose, member, onSubmit, loading }) {
  const [p, setP] = useState('');
  return (
    <Modal open={open} onClose={onClose} title="Member app access" size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={loading} disabled={!member.email} onClick={() => onSubmit(p)}>Save</Button></>}>
      {!member.email ? <p className="text-sm text-rose-500">Add an email address to this member first (Edit → Email).</p> : (
        <div className="space-y-3"><p className="text-sm muted">They'll sign in with <b>{member.email}</b> to book classes, see workouts, track progress and download invoices.</p>
          <Input label="Password" value={p} onChange={(e) => setP(e.target.value)} placeholder={`Leave empty to use phone (${member.phone})`} /></div>
      )}
    </Modal>
  );
}

function AttendanceTab({ attendance }) {
  const days = new Set(attendance.map((a) => a.day));
  const cells = Array.from({ length: 84 }, (_, i) => dayjs().subtract(83 - i, 'day'));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Last 12 weeks" className="lg:col-span-2">
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
          {cells.map((d) => <div key={d.format('YYYY-MM-DD')} title={d.format('ddd, D MMM')} className={cx('h-4 w-4 rounded', days.has(d.format('YYYY-MM-DD')) ? 'bg-brand-400' : 'bg-ink-100 dark:bg-white/5')} />)}
        </div>
        <p className="mt-3 text-xs muted">{attendance.filter((a) => dayjs(a.checkIn).isAfter(dayjs().subtract(30, 'day'))).length} visits in the last 30 days</p>
      </Card>
      <Card title="Recent visits" pad={false}>
        <div className="max-h-80 overflow-y-auto">
          {attendance.slice(0, 30).map((a) => (
            <div key={a._id} className="flex justify-between border-b border-ink-100 px-5 py-2.5 text-sm last:border-0 dark:border-white/5">
              <span>{date(a.checkIn, 'ddd, D MMM')}</span><span className="muted">{time(a.checkIn)}{a.checkOut ? ` – ${time(a.checkOut)}` : ''}</span>
            </div>
          ))}
          {!attendance.length && <Empty title="No visits yet" />}
        </div>
      </Card>
    </div>
  );
}

export function ProgressTab({ memberId, measurements, portal }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({});
  const save = useAction((b) => (portal ? api.post('/portal/measurements', b) : api.post('/measurements', { ...b, member: memberId })), { success: 'Measurement saved', invalidate: ['member', 'portal'], onSuccess: () => { setOpen(false); setF({}); } });
  const last = measurements.at(-1); const first = measurements[0];
  const delta = (k) => (last && first && last[k] && first[k] ? Math.round((last[k] - first[k]) * 10) / 10 : null);
  const data = measurements.map((x) => ({ ...x, d: date(x.date, 'D MMM') }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['weight', 'Weight', 'kg'], ['bmi', 'BMI', ''], ['bodyFat', 'Body fat', '%'], ['waist', 'Waist', 'cm']].map(([k, l, u]) => (
          <div key={k} className="card card-pad"><p className="text-xs uppercase tracking-wide muted">{l}</p><p className="mt-1 font-display text-2xl font-bold">{last?.[k] ?? '—'}<span className="text-sm font-medium muted"> {u}</span></p>
            {delta(k) !== null && <p className={cx('text-xs font-semibold', delta(k) <= 0 ? 'text-emerald-500' : 'text-amber-500')}>{delta(k) > 0 ? '+' : ''}{delta(k)} {u} since start</p>}</div>
        ))}
      </div>
      <Card title="Body progress" action={<Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Add measurement</Button>}>
        {measurements.length < 2 ? <Empty title="Not enough data yet" text="Add at least two measurements to see a trend." /> : <Lines data={data} x="d" series={[{ key: 'weight', name: 'Weight (kg)' }, { key: 'bodyFat', name: 'Body fat %', color: '#fb7185' }, { key: 'waist', name: 'Waist (cm)', color: '#38bdf8' }]} />}
      </Card>
      {measurements.length > 0 && (
        <Card pad={false}><Table rows={[...measurements].reverse()} columns={[
          { label: 'Date', render: (x) => date(x.date) }, { label: 'Weight', key: 'weight' }, { label: 'BMI', key: 'bmi' }, { label: 'Fat %', key: 'bodyFat' },
          { label: 'Chest', key: 'chest' }, { label: 'Waist', key: 'waist' }, { label: 'Arms', key: 'arms' }, { label: 'Thighs', key: 'thighs' },
        ]} /></Card>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New measurement" footer={<Button loading={save.isPending} onClick={() => save.mutate(f)}>Save</Button>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Input label="Date" type="date" value={f.date || dayjs().format('YYYY-MM-DD')} onChange={(e) => setF({ ...f, date: e.target.value })} />
          {[['weight', 'Weight (kg)'], ['height', 'Height (cm)'], ['bodyFat', 'Body fat %'], ['muscleMass', 'Muscle (kg)'], ['chest', 'Chest (cm)'], ['waist', 'Waist (cm)'], ['hips', 'Hips (cm)'], ['arms', 'Arms (cm)'], ['thighs', 'Thighs (cm)']].map(([k, l]) => (
            <Input key={k} label={l} type="number" step="0.1" value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={k === 'height' && last?.height ? String(last.height) : ''} />
          ))}
        </div>
        <Textarea className="mt-3" label="Notes" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </Modal>
    </div>
  );
}

function TrainingTab({ memberId, assignments }) {
  const [kind, setKind] = useState(null);
  const [planId, setPlanId] = useState('');
  const { data: wps } = useApi('workouts', '/workouts?limit=200');
  const { data: dps } = useApi('diets', '/diets?limit=200');
  const assign = useAction((b) => api.post('/assignments', b), { success: 'Plan assigned', invalidate: ['member'], onSuccess: () => { setKind(null); setPlanId(''); } });
  const w = assignments.find((a) => a.kind === 'workout'); const d = assignments.find((a) => a.kind === 'diet');
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Workout plan" action={<Button size="sm" variant="secondary" icon={Dumbbell} onClick={() => setKind('workout')}>{w ? 'Change' : 'Assign'}</Button>}>
        {w?.workoutPlan ? <WorkoutView plan={w.workoutPlan} /> : <Empty icon={Dumbbell} title="No workout assigned" />}
      </Card>
      <Card title="Diet plan" action={<Button size="sm" variant="secondary" icon={Salad} onClick={() => setKind('diet')}>{d ? 'Change' : 'Assign'}</Button>}>
        {d?.dietPlan ? <DietView plan={d.dietPlan} /> : <Empty icon={Salad} title="No diet assigned" />}
      </Card>
      <Modal open={!!kind} onClose={() => setKind(null)} title={`Assign ${kind} plan`} size="sm" footer={<Button disabled={!planId} loading={assign.isPending} onClick={() => assign.mutate({ member: memberId, kind, [kind === 'workout' ? 'workoutPlan' : 'dietPlan']: planId })}>Assign</Button>}>
        <Select label="Template" value={planId} onChange={(e) => setPlanId(e.target.value)} placeholder="Choose…" options={((kind === 'workout' ? wps : dps)?.items || []).map((p) => ({ value: p._id, label: p.name }))} />
      </Modal>
    </div>
  );
}

export function WorkoutView({ plan }) {
  const [day, setDay] = useState(0);
  return (
    <div>
      <p className="font-semibold">{plan.name}</p>
      <p className="mb-3 text-xs muted">{title(plan.level)} · {plan.durationWeeks} weeks</p>
      <div className="mb-3 flex flex-wrap gap-1.5">{plan.days?.map((dd, i) => <button key={i} onClick={() => setDay(i)} className={cx('chip', day === i && 'on')}>{dd.title}</button>)}</div>
      <div className="space-y-2">
        {plan.days?.[day]?.exercises?.map((e, i) => (
          <div key={i} className="flex items-center justify-between rounded-xl bg-ink-50 px-3 py-2.5 text-sm dark:bg-white/[.03]">
            <span className="font-medium">{e.name}</span><span className="text-xs muted">{e.sets} × {e.reps} · rest {e.rest}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
export function DietView({ plan }) {
  const tot = plan.meals?.flatMap((m) => m.items).reduce((s, i) => ({ c: s.c + (i.calories || 0), p: s.p + (i.protein || 0) }), { c: 0, p: 0 });
  return (
    <div>
      <p className="font-semibold">{plan.name}</p>
      <p className="mb-3 text-xs muted">{title(plan.preference)} · {tot?.c} kcal · {tot?.p} g protein</p>
      <div className="space-y-3">
        {plan.meals?.map((m, i) => (
          <div key={i}>
            <p className="text-xs font-semibold uppercase tracking-wide muted">{m.time} · {m.title}</p>
            {m.items.map((it, j) => <div key={j} className="flex justify-between py-1 text-sm"><span>{it.food} <span className="muted">({it.quantity})</span></span><span className="text-xs muted">{it.calories} kcal</span></div>)}
          </div>
        ))}
      </div>
    </div>
  );
}
