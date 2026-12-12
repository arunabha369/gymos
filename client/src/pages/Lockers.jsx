import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Plus, Search } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { PageHeader, Button, Modal, Spinner, Avatar, Select, Input, Badge, StatCard } from '../components/ui';
import { date, daysLeft, inr } from '../lib/format';

export default function Lockers() {
  const { data, isLoading } = useApi('lockers', '/lockers?limit=500');
  const [sel, setSel] = useState(null);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ months: 1 });
  const [q, setQ] = useState(''); const [found, setFound] = useState([]);
  const [nl, setNl] = useState({ number: '', size: 'medium', monthlyFee: 300 });
  const assign = useAction(() => api.post(`/lockers/${sel._id}/assign`, { member: f.member._id, months: f.months }), { success: 'Locker assigned', invalidate: ['lockers'], onSuccess: () => setSel(null) });
  const release = useAction(() => api.post(`/lockers/${sel._id}/release`), { success: 'Locker released', invalidate: ['lockers'], onSuccess: () => setSel(null) });
  const status = useAction((s) => api.put(`/lockers/${sel._id}`, { status: s }), { success: 'Updated', invalidate: ['lockers'], onSuccess: () => setSel(null) });
  const create = useAction(() => api.post('/lockers', nl), { success: 'Locker added', invalidate: ['lockers'], onSuccess: () => setAdd(false) });
  const find = async (v) => { setQ(v); setFound(v.length > 1 ? (await api.get('/dashboard/search', { params: { q: v } })).members : []); };
  const items = data?.items || [];
  const color = (l) => (l.status === 'available' ? 'border-emerald-400/40 bg-emerald-500/5 hover:bg-emerald-500/10' : l.status === 'maintenance' ? 'border-ink-300 bg-ink-100 dark:border-white/10 dark:bg-white/5' : daysLeft(l.expiresAt) < 0 ? 'border-rose-400/50 bg-rose-500/10' : 'border-amber-400/50 bg-amber-500/10');
  return (
    <div className="space-y-6">
      <PageHeader title="Lockers" subtitle="Tap a locker to assign, release or mark it for maintenance." actions={<Button icon={Plus} onClick={() => setAdd(true)}>Add locker</Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total" value={items.length} icon={KeyRound} />
        <StatCard label="Available" value={items.filter((l) => l.status === 'available').length} tone="teal" icon={KeyRound} />
        <StatCard label="Occupied" value={items.filter((l) => l.status === 'occupied').length} tone="amber" icon={KeyRound} />
        <StatCard label="Rental overdue" value={items.filter((l) => l.status === 'occupied' && daysLeft(l.expiresAt) < 0).length} tone="rose" icon={KeyRound} />
      </div>
      {isLoading ? <Spinner /> : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
          {items.map((l) => (
            <button key={l._id} onClick={() => { setSel(l); setF({ months: 1 }); setQ(''); setFound([]); }} className={`flex aspect-[3/4] flex-col items-center justify-between rounded-2xl border-2 p-3 text-center transition ${color(l)}`}>
              <span className="font-display text-xl font-bold">{l.number}</span>
              {l.member ? <><Avatar src={l.member.photo} name={l.member.name} size={34} /><span className="w-full truncate text-[11px] font-medium">{l.member.name.split(' ')[0]}</span></> : <span className="text-[11px] uppercase tracking-wide muted">{l.status}</span>}
              <span className="text-[10px] muted">{l.size}</span>
            </button>
          ))}
        </div>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} title={`Locker ${sel?.number}`} size="sm">
        {sel && (sel.status === 'occupied' ? (
          <div className="space-y-4">
            <Link to={`/members/${sel.member?._id}`} className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 dark:bg-white/5"><Avatar src={sel.member?.photo} name={sel.member?.name} size={40} /><div><p className="font-medium">{sel.member?.name}</p><p className="text-xs muted">Since {date(sel.assignedAt)} · until {date(sel.expiresAt)}</p></div></Link>
            {daysLeft(sel.expiresAt) < 0 && <Badge tone="red">Rental ended {date(sel.expiresAt)}</Badge>}
            <Button variant="danger" className="w-full" loading={release.isPending} onClick={() => release.mutate()}>Release locker</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm muted">{sel.size} locker · {inr(sel.monthlyFee)}/month</p>
            {f.member ? <div className="flex items-center gap-3 rounded-xl border border-ink-200 p-2 dark:border-white/10"><Avatar src={f.member.photo} name={f.member.name} size={32} /><span className="flex-1 text-sm font-medium">{f.member.name}</span><button className="text-xs muted" onClick={() => setF({ ...f, member: null })}>Change</button></div> : (
              <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" /><input className="input pl-9" placeholder="Find member" value={q} onChange={(e) => find(e.target.value)} />
                {found.length > 0 && <div className="card absolute z-10 mt-1 w-full p-1 dark:bg-ink-900">{found.map((m) => <button key={m._id} onClick={() => { setF({ ...f, member: m }); setFound([]); }} className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-ink-100 dark:hover:bg-white/5"><Avatar src={m.photo} name={m.name} size={26} />{m.name}</button>)}</div>}</div>
            )}
            <Select label="Rent for" value={f.months} onChange={(e) => setF({ ...f, months: Number(e.target.value) })} options={[1, 3, 6, 12].map((m) => ({ value: m, label: `${m} month${m > 1 ? 's' : ''} · ${inr(m * sel.monthlyFee)}` }))} />
            <p className="text-xs muted">Collect the rent as a "Locker" sale in Billing.</p>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={!f.member} loading={assign.isPending} onClick={() => assign.mutate()}>Assign</Button>
              <Button variant="secondary" onClick={() => status.mutate(sel.status === 'maintenance' ? 'available' : 'maintenance')}>{sel.status === 'maintenance' ? 'Mark available' : 'Maintenance'}</Button>
            </div>
          </div>
        ))}
      </Modal>
      <Modal open={add} onClose={() => setAdd(false)} title="Add locker" size="sm" footer={<Button loading={create.isPending} onClick={() => create.mutate()}>Add</Button>}>
        <div className="space-y-4"><Input label="Locker number" value={nl.number} onChange={(e) => setNl({ ...nl, number: e.target.value })} /><Select label="Size" value={nl.size} onChange={(e) => setNl({ ...nl, size: e.target.value })} options={['small', 'medium', 'large']} /><Input label="Monthly fee (₹)" type="number" value={nl.monthlyFee} onChange={(e) => setNl({ ...nl, monthlyFee: Number(e.target.value) })} /></div>
      </Modal>
    </div>
  );
}
