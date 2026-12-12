import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, Download, Users, MessageCircle, LayoutGrid, List } from 'lucide-react';
import { useApi, useSettings } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import api from '../lib/api';
import { Card, PageHeader, Button, SearchInput, Tabs, Table, Avatar, Badge, Spinner, Empty, Select, cx } from '../components/ui';
import MemberForm from '../components/MemberForm';
import { date, daysLeft, ago, downloadCSV, whatsappLink, fillTemplate, inr } from '../lib/format';
import { store } from '../lib/store.js';

export default function Members() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [status, setStatus] = useState(sp.get('status') || '');
  const [trainer, setTrainer] = useState('');
  const [view, setView] = useState(() => store.get('membersView') || 'list');
  const [open, setOpen] = useState(sp.get('new') === '1');
  const { data: settings } = useSettings();
  useEffect(() => { const t = setTimeout(() => setDq(q), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => store.set('membersView', view), [view]);
  const params = new URLSearchParams({ limit: 300, ...(dq && { q: dq }), ...(status && { status }), ...(trainer && { trainer }) }).toString();
  const { data, isLoading } = useApi(['members', params], `/members?${params}`);
  const { data: staff } = useApi(['staff', 'trainers'], '/staff?role=trainer');
  const c = data?.counts || {};
  const canEdit = user.role !== 'trainer';

  const exportCsv = async () => {
    const r = await api.get('/members?limit=500');
    downloadCSV('members.csv', r.items.map((m) => ({ code: m.memberCode, name: m.name, phone: m.phone, email: m.email, gender: m.gender, status: m.status, plan: m.currentMembership?.planName, expiry: date(m.expiryDate), joined: date(m.joinDate), trainer: m.trainer?.name })));
  };
  const remind = (m) => window.open(whatsappLink(m.phone, fillTemplate(settings?.whatsappTemplateRenewal, { name: m.name.split(' ')[0], plan: m.currentMembership?.planName || 'gym', gym: settings?.gymName, date: date(m.expiryDate) })), '_blank');

  const columns = [
    { label: 'Member', render: (m) => (
      <div className="flex items-center gap-3"><Avatar src={m.photo} name={m.name} size={38} /><div className="min-w-0"><p className="truncate font-semibold">{m.name}</p><p className="text-xs muted">{m.memberCode} · {m.phone}</p></div></div>
    ) },
    { label: 'Plan', render: (m) => <div><p className="font-medium">{m.currentMembership?.planName || '—'}</p>{m.currentMembership?.due > 0 && <p className="text-xs text-rose-500">Due {inr(m.currentMembership.due)}</p>}</div> },
    { label: 'Expires', render: (m) => {
      const d = daysLeft(m.expiryDate);
      return m.expiryDate ? <div><p>{date(m.expiryDate)}</p><p className={cx('text-xs', d < 0 ? 'text-rose-500' : d <= 7 ? 'text-amber-500' : 'muted')}>{d < 0 ? `${-d} days ago` : d === 0 ? 'today' : `in ${d} days`}</p></div> : '—';
    } },
    { label: 'Trainer', className: 'hidden lg:table-cell', render: (m) => m.trainer?.name || <span className="muted">—</span> },
    { label: 'Last visit', className: 'hidden md:table-cell', render: (m) => <span className="muted">{ago(m.lastCheckIn)}</span> },
    { label: 'Status', render: (m) => <Badge status={m.status} /> },
    { label: '', render: (m) => (
      <button title="WhatsApp reminder" onClick={(e) => { e.stopPropagation(); remind(m); }} className="btn-ghost btn-sm !p-1.5 text-emerald-600"><MessageCircle className="h-4 w-4" /></button>
    ) },
  ];

  return (
    <div>
      <PageHeader title="Members" subtitle={`${data?.total ?? '…'} members${status ? ` · ${status}` : ''}`}
        actions={<>
          <Button variant="secondary" icon={Download} onClick={exportCsv}>Export</Button>
          {canEdit && <Button icon={UserPlus} onClick={() => setOpen(true)}>Add member</Button>}
        </>} />
      <Card pad={false}>
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 dark:border-white/5 lg:flex-row lg:items-center">
          <Tabs value={status} onChange={(v) => { setStatus(v); setSp(v ? { status: v } : {}); }} tabs={[
            { value: '', label: 'All', count: (c.active || 0) + (c.expired || 0) + (c.frozen || 0) + (c.inactive || 0) },
            { value: 'active', label: 'Active', count: c.active }, { value: 'expired', label: 'Expired', count: c.expired },
            { value: 'frozen', label: 'Frozen', count: c.frozen }, { value: 'inactive', label: 'No plan', count: c.inactive },
          ]} />
          <div className="flex flex-1 gap-2 lg:justify-end">
            <SearchInput className="w-full lg:max-w-xs" value={q} onChange={setQ} placeholder="Name, phone or code" />
            <Select className="hidden w-44 sm:block" value={trainer} onChange={(e) => setTrainer(e.target.value)} placeholder="All trainers" options={(staff?.items || []).map((s) => ({ value: s._id, label: s.name }))} />
            <div className="hidden rounded-xl bg-ink-100 p-1 dark:bg-white/5 sm:flex">
              {[['list', List], ['grid', LayoutGrid]].map(([v, I]) => <button key={v} onClick={() => setView(v)} className={cx('rounded-lg p-1.5', view === v && 'bg-white shadow-sm dark:bg-ink-800')}><I className="h-4 w-4" /></button>)}
            </div>
          </div>
        </div>
        {isLoading ? <Spinner /> : !data.items.length ? (
          <Empty icon={Users} title="No members found" text={q ? 'Try a different search.' : 'Add your first member to get started.'} action={canEdit && !q && <Button icon={UserPlus} onClick={() => setOpen(true)}>Add member</Button>} />
        ) : view === 'list' ? (
          <Table columns={columns} rows={data.items} onRowClick={(m) => nav(`/members/${m._id}`)} />
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.items.map((m) => (
              <button key={m._id} onClick={() => nav(`/members/${m._id}`)} className="card p-4 text-left transition hover:border-brand-400/40 hover:shadow-glow">
                <div className="flex items-center gap-3"><Avatar src={m.photo} name={m.name} size={48} /><div className="min-w-0"><p className="truncate font-semibold">{m.name}</p><p className="text-xs muted">{m.memberCode}</p></div></div>
                <div className="mt-4 flex items-center justify-between text-xs"><span className="muted">{m.currentMembership?.planName || 'No plan'}</span><Badge status={m.status} /></div>
                <p className="mt-1 text-xs muted">Expires {date(m.expiryDate)}</p>
              </button>
            ))}
          </div>
        )}
      </Card>
      <MemberForm open={open} onClose={() => { setOpen(false); if (sp.get('new')) setSp({}); }} onSaved={(d) => d?.member?._id && nav(`/members/${d.member._id}`)} />
    </div>
  );
}
