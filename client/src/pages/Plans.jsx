import { useState } from 'react';
import { Plus, Check, Pencil, Trash2, Sparkles, Layers } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { useAuth } from '../lib/auth';
import { PageHeader, Button, Modal, Confirm, Spinner, Empty, Tabs, Badge } from '../components/ui';
import { FormFields } from '../components/CrudPage';
import { inr } from '../lib/format';

const FIELDS = [
  { name: 'name', label: 'Plan name', required: true }, { name: 'type', label: 'Type', type: 'select', options: [{ value: 'membership', label: 'Membership' }, { value: 'pt', label: 'Personal training' }, { value: 'class_pack', label: 'Class pack' }] },
  { name: 'durationValue', label: 'Duration', type: 'number' }, { name: 'durationUnit', label: 'Unit', type: 'select', options: ['months', 'days'] },
  { name: 'price', label: 'Price (₹, before GST)', type: 'number' }, { name: 'admissionFee', label: 'Admission fee (₹, new members)', type: 'number' },
  { name: 'taxPct', label: 'GST %', type: 'number' }, { name: 'sessions', label: 'Sessions (0 = unlimited)', type: 'number' },
  { name: 'freezeDaysAllowed', label: 'Freeze days allowed', type: 'number' }, { name: 'color', label: 'Card colour', type: 'color' },
  { name: 'features', label: 'Features', type: 'tags' }, { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'popular', label: 'Mark as most popular', type: 'toggle' }, { name: 'active', label: 'Active (available to sell)', type: 'toggle' },
];
export const durationLabel = (p) => `${p.durationValue} ${p.durationValue === 1 ? p.durationUnit.replace(/s$/, '') : p.durationUnit}`;

export default function Plans() {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const [type, setType] = useState('all');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const { data, isLoading } = useApi('plans', '/plans?limit=100');
  const save = useAction((b) => { const body = { ...b, features: (b.features || []).map((s) => s.trim()).filter(Boolean) }; return b._id ? api.put(`/plans/${b._id}`, body) : api.post('/plans', body); }, { success: 'Plan saved', invalidate: ['plans'], onSuccess: () => setEdit(null) });
  const remove = useAction((id) => api.delete(`/plans/${id}`), { success: 'Plan deleted', invalidate: ['plans'], onSuccess: () => setDel(null) });
  const plans = (data?.items || []).filter((p) => type === 'all' || p.type === type);
  return (
    <div className="space-y-6">
      <PageHeader title="Membership plans" subtitle="Pricing your members see at the desk, on the website and in their app."
        actions={admin && <Button icon={Plus} onClick={() => setEdit({ type: 'membership', durationValue: 1, durationUnit: 'months', taxPct: 18, admissionFee: 0, sessions: 0, color: '#a3e635', active: true, features: [] })}>New plan</Button>} />
      <Tabs value={type} onChange={setType} tabs={[{ value: 'all', label: 'All' }, { value: 'membership', label: 'Memberships' }, { value: 'pt', label: 'Personal training' }, { value: 'class_pack', label: 'Class packs' }]} />
      {isLoading ? <Spinner /> : plans.length === 0 ? <Empty icon={Layers} title="No plans yet" /> : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <div key={p._id} className={`card relative flex flex-col overflow-hidden p-6 ${p.popular ? 'ring-2 ring-brand-400' : ''} ${!p.active ? 'opacity-60' : ''}`}>
              <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: p.color }} />
              {p.popular && <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-brand-400 px-2.5 py-1 text-[11px] font-bold text-ink-950"><Sparkles className="h-3 w-3" />Most popular</span>}
              <p className="text-xs font-semibold uppercase tracking-wider muted">{p.type === 'pt' ? 'Personal training' : p.type === 'class_pack' ? 'Class pack' : 'Membership'} · {durationLabel(p)}</p>
              <h3 className="mt-1 font-display text-xl font-bold">{p.name}</h3>
              <p className="mt-4"><span className="font-display text-4xl font-extrabold">{inr(p.price)}</span><span className="text-sm muted"> + {p.taxPct}% GST</span></p>
              <p className="mt-1 text-xs muted">{p.admissionFee > 0 ? `+ ${inr(p.admissionFee)} one-time admission` : 'No admission fee'}{p.sessions ? ` · ${p.sessions} sessions` : ''}{p.freezeDaysAllowed ? ` · ${p.freezeDaysAllowed} freeze days` : ''}</p>
              {p.description && <p className="mt-3 text-sm muted">{p.description}</p>}
              <ul className="mt-4 flex-1 space-y-2">{(p.features || []).map((f) => <li key={f} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />{f}</li>)}</ul>
              <div className="mt-5 flex items-center gap-2">
                {!p.active && <Badge tone="gray">Inactive</Badge>}
                {admin && <><Button size="sm" variant="secondary" icon={Pencil} className="ml-auto" onClick={() => setEdit(p)}>Edit</Button><button className="btn-ghost btn-sm text-rose-500" onClick={() => setDel(p)}><Trash2 className="h-4 w-4" /></button></>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? 'Edit plan' : 'New plan'} size="lg" footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate(edit)}>Save plan</Button></>}>
        {edit && <FormFields fields={FIELDS} value={edit} onChange={setEdit} />}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} loading={remove.isPending} onConfirm={() => remove.mutate(del._id)} title={`Delete ${del?.name}?`} message="Existing memberships keep their details. You can also just mark a plan inactive." />
    </div>
  );
}
