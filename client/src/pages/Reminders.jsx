import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BellRing, MessageCircle, RefreshCw, Cake, Wallet, CalendarClock, UserX } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { useAuth, can } from '../lib/auth';
import { Card, PageHeader, Button, Avatar, Badge, Table, Empty, Spinner, Tabs, Select } from '../components/ui';
import { AssignPlanModal, CollectDueModal } from '../components/BillingModals';
import { inr, date, daysLeft, ago, whatsappLink, fillTemplate, downloadCSV } from '../lib/format';
import { useSettings } from '../lib/hooks';

export default function Reminders() {
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const { data: s } = useSettings();
  const [tab, setTab] = useState(sp.get('tab') || 'expiring');
  const [days, setDays] = useState('15');
  const [renew, setRenew] = useState(null);
  const [collect, setCollect] = useState(null);
  const { data: exp, isLoading } = useApi(['members', 'expiring', days], `/members?expiring=${days}&limit=300&sort=expiryDate`);
  const { data: expired } = useApi(['members', 'expired-recent'], '/members?status=expired&limit=300&sort=-expiryDate', { enabled: tab === 'expired' });
  const { data: dues } = useApi('dues', '/payments/dues');
  const { data: dash } = useApi('dashboard', '/dashboard', { enabled: tab === 'birthdays' });
  const mgr = can(user, 'admin', 'staff');
  const renewMsg = (m) => fillTemplate(s?.whatsappTemplateRenewal, { name: m.name.split(' ')[0], plan: m.currentMembership?.planName || 'membership', gym: s?.gymName, date: date(m.expiryDate) });
  const dueMsg = (d) => fillTemplate(s?.whatsappTemplateDue, { name: d.member.name.split(' ')[0], amount: d.due, gym: s?.gymName, plan: d.planName });
  const winback = (m) => `Hi ${m.name.split(' ')[0]}, we miss you at ${s?.gymName}! Come back this week and get your renewal sorted at the desk. Reply here and we'll hold a slot for you. 💪`;

  const memberCell = (m) => <Link to={`/members/${m._id}`} className="flex items-center gap-3"><Avatar src={m.photo} name={m.name} size={34} /><div><p className="font-medium">{m.name}</p><p className="text-xs muted">{m.memberCode} · {m.phone}</p></div></Link>;
  const wa = (phone, text) => <a className="btn-secondary btn-sm" target="_blank" rel="noreferrer" href={whatsappLink(phone, text)}><MessageCircle className="h-4 w-4 text-emerald-500" />WhatsApp</a>;

  return (
    <div className="space-y-6">
      <PageHeader title="Renewals & reminders" subtitle="Everyone who needs a nudge, with one-tap WhatsApp messages from your templates." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'expiring', label: 'Expiring soon', count: exp?.total },
        { value: 'dues', label: 'Pending dues', count: dues?.items?.length },
        { value: 'expired', label: 'Win back (expired)' },
        { value: 'birthdays', label: 'Birthdays' },
      ]} />
      {tab === 'expiring' && (
        <Card pad={false} title="Memberships ending soon" action={<div className="flex items-center gap-2"><Select value={days} onChange={(e) => setDays(e.target.value)} options={[{ value: '7', label: 'Next 7 days' }, { value: '15', label: 'Next 15 days' }, { value: '30', label: 'Next 30 days' }]} /><Button size="sm" variant="secondary" onClick={() => downloadCSV('expiring.csv', exp.items.map((m) => ({ name: m.name, phone: m.phone, plan: m.currentMembership?.planName, expires: date(m.expiryDate) })))}>CSV</Button></div>}>
          <div className="pt-3">{isLoading ? <Spinner /> : (
            <Table rows={exp.items} empty={<Empty icon={CalendarClock} title="No one expiring in this window" />} columns={[
              { label: 'Member', render: memberCell },
              { label: 'Plan', render: (m) => m.currentMembership?.planName || '—' },
              { label: 'Expires', render: (m) => { const d = daysLeft(m.expiryDate); return <div><p>{date(m.expiryDate)}</p><Badge tone={d <= 3 ? 'red' : d <= 7 ? 'amber' : 'gray'}>{d <= 0 ? 'Today' : `${d} day${d === 1 ? '' : 's'} left`}</Badge></div>; } },
              { label: 'Last visit', render: (m) => <span className="muted">{ago(m.lastCheckIn)}</span> },
              { key: 'a', label: '', render: (m) => <div className="flex justify-end gap-2">{wa(m.phone, renewMsg(m))}{mgr && <Button size="sm" icon={RefreshCw} onClick={() => setRenew(m)}>Renew</Button>}</div> },
            ]} />
          )}</div>
        </Card>
      )}
      {tab === 'dues' && (
        <Card pad={false}>{!dues ? <Spinner /> : (
          <Table rows={dues.items} empty={<Empty icon={Wallet} title="No pending dues 🎉" />} columns={[
            { label: 'Member', render: (d) => memberCell(d.member) },
            { label: 'Plan', render: (d) => d.planName },
            { label: 'Due', render: (d) => <span className="font-semibold text-rose-600 dark:text-rose-400">{inr(d.due, 2)}</span> },
            { key: 'a', label: '', render: (d) => <div className="flex justify-end gap-2">{wa(d.member.phone, dueMsg(d))}{mgr && <Button size="sm" onClick={() => setCollect(d)}>Collect</Button>}</div> },
          ]} />
        )}</Card>
      )}
      {tab === 'expired' && (
        <Card pad={false} title="Lapsed members" subtitle="Expired members, most recent first. A friendly nudge brings many back.">
          <div className="pt-3">{!expired ? <Spinner /> : (
            <Table rows={expired.items} empty={<Empty icon={UserX} title="No expired members" />} columns={[
              { label: 'Member', render: memberCell },
              { label: 'Expired', render: (m) => <div><p>{date(m.expiryDate)}</p><p className="text-xs muted">{ago(m.expiryDate)}</p></div> },
              { label: 'Last plan', render: (m) => m.currentMembership?.planName || '—' },
              { key: 'a', label: '', render: (m) => <div className="flex justify-end gap-2">{wa(m.phone, winback(m))}{mgr && <Button size="sm" icon={RefreshCw} onClick={() => setRenew(m)}>Renew</Button>}</div> },
            ]} />
          )}</div>
        </Card>
      )}
      {tab === 'birthdays' && (
        <Card title="Birthdays today">{!dash ? <Spinner /> : dash.birthdays?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dash.birthdays.map((m) => (
              <div key={m._id} className="flex items-center gap-3 rounded-2xl border border-ink-100 p-3 dark:border-white/5">
                <Avatar src={m.photo} name={m.name} size={44} />
                <div className="flex-1"><p className="font-medium">{m.name}</p><p className="text-xs muted"><Cake className="mr-1 inline h-3.5 w-3.5" />{date(m.dob, 'D MMMM')}</p></div>
                {wa(m.phone, `Happy birthday, ${m.name.split(' ')[0]}! 🎉 Wishing you a strong year ahead from all of us at ${s?.gymName}.`)}
              </div>
            ))}
          </div>
        ) : <Empty icon={Cake} title="No birthdays today" />}</Card>
      )}
      <Card><div className="flex items-start gap-3 text-sm"><BellRing className="mt-0.5 h-5 w-5 text-brand-500" /><p className="muted">GymOS also checks every morning at 7 AM and adds expiry, due, birthday, follow-up, low-stock and service alerts to the bell icon. Edit the WhatsApp message templates in Settings.</p></div></Card>
      <AssignPlanModal open={!!renew} onClose={() => setRenew(null)} member={renew} renew />
      <CollectDueModal open={!!collect} onClose={() => setCollect(null)} membership={collect} memberName={collect?.member?.name} />
    </div>
  );
}
