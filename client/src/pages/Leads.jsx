import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Phone, MessageCircle, CalendarClock, UserPlus, Send, Target } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { PageHeader, Button, Modal, Spinner, Badge, Drawer, Select, Input, Textarea, StatCard, SearchInput } from '../components/ui';
import { FormFields } from '../components/CrudPage';
import { date, ago, daysLeft, title, whatsappLink, inr } from '../lib/format';

const STAGES = [
  { key: 'new', label: 'New', dot: 'bg-brand-400' }, { key: 'contacted', label: 'Contacted', dot: 'bg-sky-400' },
  { key: 'trial', label: 'Trial', dot: 'bg-violet-400' }, { key: 'negotiation', label: 'Negotiation', dot: 'bg-amber-400' },
  { key: 'converted', label: 'Joined', dot: 'bg-emerald-400' }, { key: 'lost', label: 'Lost', dot: 'bg-rose-400' },
];
const SOURCES = ['walk_in', 'website', 'instagram', 'facebook', 'google', 'referral', 'phone', 'other'];

export default function Leads() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const { data, isLoading } = useApi(['leads', q], `/leads?limit=500${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const { data: staff } = useApi(['staff', 'list'], '/staff?limit=100');
  const { data: plans } = useApi(['plans', 'active'], '/plans?active=true');
  const [add, setAdd] = useState(null);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState({ text: '', followUpDate: '' });
  const [conv, setConv] = useState(null);
  const [drag, setDrag] = useState(null);
  const save = useAction((b) => (b._id ? api.put(`/leads/${b._id}`, b) : api.post('/leads', b)), { success: 'Lead saved', invalidate: ['leads', 'dashboard'], onSuccess: (l) => { setAdd(null); if (open) setOpen(l); } });
  const move = useAction(({ id, status }) => api.put(`/leads/${id}`, { status }), { invalidate: ['leads', 'dashboard'] });
  const addNote = useAction(() => api.post(`/leads/${open._id}/note`, note), { success: 'Note added', invalidate: ['leads'], onSuccess: (l) => { setOpen(l); setNote({ text: '', followUpDate: '' }); } });
  const convert = useAction(() => api.post(`/leads/${conv._id}/convert`, { planId: conv.planId || undefined, payAmount: conv.payAmount === '' || conv.payAmount === undefined ? 'full' : conv.payAmount, mode: conv.mode, gender: conv.gender }), {
    success: 'Converted to member 🎉', invalidate: ['leads', 'members', 'dashboard'], onSuccess: (r) => { setConv(null); setOpen(null); nav(r.payment ? `/invoice/${r.payment._id}` : `/members/${r.member._id}`); },
  });
  const items = data?.items || [];
  const open30 = items.filter((l) => !['converted', 'lost'].includes(l.status));
  const conversion = items.length ? Math.round((items.filter((l) => l.status === 'converted').length / items.length) * 100) : 0;
  const dueToday = open30.filter((l) => l.followUpDate && daysLeft(l.followUpDate) <= 0).length;
  const staffOpts = (staff?.items || []).map((s) => ({ value: s._id, label: s.name }));
  const fields = [
    { name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone', required: true },
    { name: 'email', label: 'Email' }, { name: 'source', label: 'Source', type: 'select', options: SOURCES },
    { name: 'interest', label: 'Interested in', placeholder: 'Weight loss, PT, Zumba…' }, { name: 'status', label: 'Stage', type: 'select', options: STAGES.map((s) => ({ value: s.key, label: s.label })) },
    { name: 'followUpDate', label: 'Follow up on', type: 'date' }, { name: 'assignedTo', label: 'Assigned to', type: 'select', options: staffOpts, placeholder: 'Unassigned' },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Leads & enquiries" subtitle="Drag cards between stages. Website enquiries land here automatically." actions={<Button icon={Plus} onClick={() => setAdd({ source: 'walk_in', status: 'new' })}>Add lead</Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open leads" value={open30.length} icon={Target} />
        <StatCard label="Follow-ups due" value={dueToday} icon={CalendarClock} tone="amber" />
        <StatCard label="Conversion rate" value={`${conversion}%`} icon={UserPlus} tone="teal" />
        <div className="card card-pad flex items-center"><SearchInput value={q} onChange={setQ} placeholder="Search leads" className="w-full" /></div>
      </div>
      {isLoading ? <Spinner /> : (
        <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {STAGES.map((st) => {
            const col = items.filter((l) => l.status === st.key);
            return (
              <div key={st.key} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag && drag.status !== st.key) { if (st.key === 'converted') setConv({ ...drag, mode: 'upi', gender: 'male' }); else move.mutate({ id: drag._id, status: st.key }); } setDrag(null); }}
                className="w-72 shrink-0 rounded-2xl bg-ink-100/70 p-3 dark:bg-white/[.03]">
                <div className="mb-3 flex items-center gap-2 px-1"><span className={`h-2 w-2 rounded-full ${st.dot}`} /><p className="text-sm font-semibold">{st.label}</p><span className="ml-auto text-xs muted">{col.length}</span></div>
                <div className="space-y-2.5">
                  {col.map((l) => (
                    <div key={l._id} draggable onDragStart={() => setDrag(l)} onClick={() => setOpen(l)} className="card cursor-pointer p-3.5 transition hover:border-brand-400/50">
                      <div className="flex items-start justify-between gap-2"><p className="font-medium">{l.name}</p><Badge tone="gray" className="text-[10px]">{title(l.source)}</Badge></div>
                      {l.interest && <p className="mt-1 text-xs muted">{l.interest}</p>}
                      <div className="mt-3 flex items-center gap-2 text-xs">
                        {l.followUpDate && !['converted', 'lost'].includes(l.status) && <span className={`inline-flex items-center gap-1 ${daysLeft(l.followUpDate) <= 0 ? 'font-semibold text-amber-600' : 'muted'}`}><CalendarClock className="h-3.5 w-3.5" />{date(l.followUpDate, 'D MMM')}</span>}
                        <span className="ml-auto muted">{ago(l.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name}>
        {open && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${open.phone}`} className="btn-secondary btn-sm"><Phone className="h-4 w-4" />{open.phone}</a>
              <a href={whatsappLink(open.phone, `Hi ${open.name.split(' ')[0]}, thanks for your interest in our gym! Would you like to come in for a free trial session this week?`)} target="_blank" rel="noreferrer" className="btn-secondary btn-sm"><MessageCircle className="h-4 w-4 text-emerald-500" />WhatsApp</a>
              <Button size="sm" variant="secondary" onClick={() => setAdd(open)}>Edit</Button>
              {open.status !== 'converted' && <Button size="sm" icon={UserPlus} onClick={() => setConv({ ...open, mode: 'upi', gender: 'male' })}>Convert to member</Button>}
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info k="Stage" v={<Badge status={open.status} />} /><Info k="Source" v={title(open.source)} />
              <Info k="Interest" v={open.interest || '—'} /><Info k="Follow up" v={date(open.followUpDate)} />
              <Info k="Assigned" v={open.assignedTo?.name || '—'} /><Info k="Added" v={date(open.createdAt)} />
            </div>
            <div>
              <p className="label">Stage</p>
              <div className="flex flex-wrap gap-1.5">{STAGES.filter((s) => s.key !== 'converted').map((s) => <button key={s.key} className={`chip ${open.status === s.key ? 'on' : ''}`} onClick={() => move.mutate({ id: open._id, status: s.key }, { onSuccess: (l) => setOpen(l) })}>{s.label}</button>)}</div>
            </div>
            <div>
              <p className="label">Activity</p>
              <div className="space-y-2">
                {[...(open.notes || [])].reverse().map((n, i) => <div key={i} className="rounded-xl bg-ink-50 p-3 text-sm dark:bg-white/5"><p>{n.text}</p><p className="mt-1 text-xs muted">{n.by} · {ago(n.at)}</p></div>)}
                {!open.notes?.length && <p className="text-sm muted">No notes yet.</p>}
              </div>
              <div className="mt-3 space-y-2">
                <Textarea placeholder="Called, interested in evening batch…" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
                <div className="flex gap-2"><Input type="date" value={note.followUpDate} onChange={(e) => setNote({ ...note, followUpDate: e.target.value })} className="flex-1" /><Button icon={Send} disabled={!note.text} loading={addNote.isPending} onClick={() => addNote.mutate()}>Add note</Button></div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
      <Modal open={!!add} onClose={() => setAdd(null)} title={add?._id ? 'Edit lead' : 'New lead'} size="lg" footer={<><Button variant="secondary" onClick={() => setAdd(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate({ ...add, assignedTo: add.assignedTo?._id || add.assignedTo || undefined, notes: undefined })}>Save</Button></>}>
        {add && <FormFields fields={fields} value={{ ...add, assignedTo: add.assignedTo?._id || add.assignedTo }} onChange={setAdd} />}
      </Modal>
      <Modal open={!!conv} onClose={() => setConv(null)} title={`Convert ${conv?.name || ''} to member`} footer={<><Button variant="secondary" onClick={() => setConv(null)}>Cancel</Button><Button loading={convert.isPending} onClick={() => convert.mutate()}>Create member</Button></>}>
        {conv && <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Gender" value={conv.gender} onChange={(e) => setConv({ ...conv, gender: e.target.value })} options={['male', 'female', 'other']} />
          <Select label="Plan (optional)" value={conv.planId || ''} onChange={(e) => setConv({ ...conv, planId: e.target.value })} placeholder="Add plan later" options={(plans?.items || []).map((p) => ({ value: p._id, label: `${p.name} · ${inr(p.price)}` }))} />
          {conv.planId && <><Input label="Paying now (₹)" type="number" value={conv.payAmount || ''} onChange={(e) => setConv({ ...conv, payAmount: e.target.value })} placeholder="Full amount if blank" /><Select label="Mode" value={conv.mode} onChange={(e) => setConv({ ...conv, mode: e.target.value })} options={['upi', 'cash', 'card', 'bank']} /></>}
        </div>}
      </Modal>
    </div>
  );
}
const Info = ({ k, v }) => <div className="rounded-xl bg-ink-50 p-2.5 dark:bg-white/5"><p className="text-[11px] uppercase muted">{k}</p><div className="mt-0.5 font-medium">{v}</div></div>;
