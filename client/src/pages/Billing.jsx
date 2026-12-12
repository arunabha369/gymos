import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Receipt, Download, Trash2, Wallet, IndianRupee, CreditCard, Search, X } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { useAuth, can } from '../lib/auth';
import { Card, PageHeader, Button, Avatar, Badge, Table, Empty, Spinner, StatCard, Input, Select, Tabs, Modal, Confirm, SearchInput } from '../components/ui';
import { Donut } from '../components/charts';
import { CollectDueModal } from '../components/BillingModals';
import { inr, date, dayjs, downloadCSV, title, whatsappLink, fillTemplate } from '../lib/format';

const MODES = ['upi', 'cash', 'card', 'bank', 'cheque', 'other'];

export default function Billing() {
  const [sp, setSp] = useSearchParams();
  const { user } = useAuth();
  const [tab, setTab] = useState(sp.get('tab') || 'payments');
  const [f, setF] = useState({ from: dayjs().startOf('month').format('YYYY-MM-DD'), to: dayjs().format('YYYY-MM-DD'), mode: '', category: '', q: '' });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, isLoading } = useApi(['payments', qs], `/payments?${qs}`);
  const { data: dues } = useApi('dues', '/payments/dues');
  const [sale, setSale] = useState(sp.get('new') === '1');
  const [collect, setCollect] = useState(null);
  const [del, setDel] = useState(null);
  const remove = useAction((id) => api.delete(`/payments/${id}`), { success: 'Invoice deleted', invalidate: ['payments', 'dues', 'dashboard'], onSuccess: () => setDel(null) });
  useEffect(() => { if (sp.get('new')) { sp.delete('new'); setSp(sp, { replace: true }); } }, []); // eslint-disable-line

  const byMode = useMemo(() => {
    const m = {}; (data?.items || []).forEach((p) => { m[p.mode] = (m[p.mode] || 0) + p.amount; });
    return Object.entries(m).map(([name, value]) => ({ name: title(name), value }));
  }, [data]);

  return (
    <div className="space-y-6">
      <PageHeader title="Billing & payments" subtitle="Invoices, pending dues and quick sales."
        actions={can(user, 'admin', 'staff') && <Button icon={Plus} onClick={() => setSale(true)}>New sale</Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Collected in range" value={inr(data?.total)} icon={IndianRupee} tone="lime" hint={`${data?.items?.length ?? 0} invoices`} />
        <StatCard label="Pending dues" value={inr(dues?.total)} icon={Wallet} tone="rose" hint={`${dues?.items?.length ?? 0} members`} onClick={() => setTab('dues')} />
        <StatCard label="UPI share" value={data?.total ? `${Math.round(((byMode.find((m) => m.name === 'Upi')?.value || 0) / data.total) * 100)}%` : '—'} icon={CreditCard} tone="blue" />
        <StatCard label="Avg invoice" value={data?.items?.length ? inr(data.total / data.items.length) : '—'} icon={Receipt} tone="violet" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'payments', label: 'Invoices' }, { value: 'dues', label: 'Pending dues', count: dues?.items?.length }]} />

      {tab === 'payments' ? (
        <div className="grid gap-4 xl:grid-cols-4">
          <Card pad={false} className="xl:col-span-3">
            <div className="flex flex-wrap items-end gap-3 border-b border-ink-100 p-4 dark:border-white/5">
              <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Invoice no, member, phone" className="min-w-[220px] flex-1" />
              <Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
              <Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
              <Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} options={MODES} placeholder="All modes" />
              <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={['membership', 'pt', 'product', 'admission', 'locker', 'other']} placeholder="All types" />
              <Button variant="secondary" icon={Download} onClick={() => downloadCSV(`payments-${f.from}-to-${f.to}.csv`, (data?.items || []).map((p) => ({ invoice: p.invoiceNo, date: date(p.date), member: p.member?.name || 'Walk-in', phone: p.member?.phone || '', category: p.category, mode: p.mode, subtotal: p.subtotal, discount: p.discount, gst: p.taxAmount, amount: p.amount, reference: p.reference || '' })))}>CSV</Button>
            </div>
            {isLoading ? <Spinner /> : (
              <Table rows={data.items} empty={<Empty icon={Receipt} title="No invoices in this range" />} columns={[
                { label: 'Invoice', render: (p) => <Link to={`/invoice/${p._id}`} className="font-medium text-brand-700 hover:underline dark:text-brand-400">{p.invoiceNo}</Link> },
                { label: 'Member', render: (p) => (p.member ? <Link to={`/members/${p.member._id}`} className="flex items-center gap-2"><Avatar src={p.member.photo} name={p.member.name} size={28} /><span>{p.member.name}</span></Link> : <span className="muted">Walk-in</span>) },
                { label: 'Date', render: (p) => date(p.date) },
                { label: 'Type', render: (p) => <Badge tone="gray">{title(p.category)}</Badge> },
                { label: 'Mode', render: (p) => <span className="uppercase text-xs font-semibold muted">{p.mode}</span> },
                { label: 'Amount', className: 'text-right', render: (p) => <span className="font-semibold">{inr(p.amount, 2)}</span> },
                { key: 'act', label: '', render: (p) => user.role === 'admin' && <button onClick={() => setDel(p)} className="btn-ghost btn-sm text-rose-500"><Trash2 className="h-4 w-4" /></button> },
              ]} />
            )}
          </Card>
          <Card title="By payment mode">{byMode.length ? <Donut data={byMode} money /> : <Empty title="No data" />}</Card>
        </div>
      ) : (
        <Card pad={false}>
          {!dues ? <Spinner /> : (
            <Table rows={dues.items} empty={<Empty icon={Wallet} title="No pending dues 🎉" />} columns={[
              { label: 'Member', render: (m) => <Link to={`/members/${m.member._id}`} className="flex items-center gap-3"><Avatar src={m.member.photo} name={m.member.name} size={32} /><div><p className="font-medium">{m.member.name}</p><p className="text-xs muted">{m.member.memberCode} · {m.member.phone}</p></div></Link> },
              { label: 'Plan', render: (m) => <div><p>{m.planName}</p><p className="text-xs muted">{date(m.startDate)} – {date(m.endDate)}</p></div> },
              { label: 'Paid', render: (m) => `${inr(m.paid)} / ${inr(m.total)}` },
              { label: 'Due', className: 'text-right', render: (m) => <span className="font-semibold text-rose-600 dark:text-rose-400">{inr(m.due, 2)}</span> },
              { key: 'act', label: '', render: (m) => (
                <div className="flex justify-end gap-2">
                  <a className="btn-secondary btn-sm" target="_blank" rel="noreferrer" href={whatsappLink(m.member.phone, `Hi ${m.member.name.split(' ')[0]}, a balance of ₹${m.due} is pending for your ${m.planName} membership. You can pay at the front desk or by UPI. Thank you!`)}>WhatsApp</a>
                  {can(user, 'admin', 'staff') && <Button size="sm" onClick={() => setCollect(m)}>Collect</Button>}
                </div>
              ) },
            ]} />
          )}
        </Card>
      )}
      <SaleModal open={sale} onClose={() => setSale(false)} />
      <CollectDueModal open={!!collect} onClose={() => setCollect(null)} membership={collect} memberName={collect?.member?.name} />
      <Confirm open={!!del} onClose={() => setDel(null)} loading={remove.isPending} onConfirm={() => remove.mutate(del._id)} title={`Delete invoice ${del?.invoiceNo}?`} message="If it was a membership payment, the amount goes back to pending dues." />
    </div>
  );
}

export function SaleModal({ open, onClose, presetMember }) {
  const nav = useNavigate();
  const { data: products } = useApi('products', '/products?limit=200', { enabled: open });
  const empty = { member: presetMember || null, items: [], discount: 0, mode: 'upi', reference: '', category: 'product', taxPct: '' };
  const [f, setF] = useState(empty);
  const [q, setQ] = useState(''); const [found, setFound] = useState([]);
  const [line, setLine] = useState({ description: '', qty: 1, rate: '' });
  useEffect(() => { if (open) { setF({ ...empty, member: presetMember || null }); setQ(''); } }, [open]); // eslint-disable-line
  const findMember = async (v) => { setQ(v); setFound(v.length > 1 ? (await api.get('/dashboard/search', { params: { q: v } })).members : []); };
  const addProduct = (p) => setF((s) => {
    const ex = s.items.find((i) => i.product === p._id);
    return { ...s, items: ex ? s.items.map((i) => (i.product === p._id ? { ...i, qty: i.qty + 1 } : i)) : [...s.items, { product: p._id, description: p.name, qty: 1, rate: p.price, stock: p.stock }] };
  });
  const subtotal = f.items.reduce((s, i) => s + i.qty * i.rate, 0);
  const save = useAction((b) => api.post('/payments', b), { success: 'Sale recorded', invalidate: ['payments', 'products', 'dashboard'], onSuccess: (p) => { onClose(); nav(`/invoice/${p._id}`); } });
  const submit = () => save.mutate({ ...f, member: f.member?._id, items: f.items.map(({ stock, ...i }) => i), taxPct: f.taxPct === '' ? undefined : Number(f.taxPct) });
  return (
    <Modal open={open} onClose={onClose} title="New sale" size="lg" footer={<><span className="mr-auto text-sm muted">Subtotal <b className="text-ink-900 dark:text-white">{inr(subtotal, 2)}</b> + GST</span><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={save.isPending} disabled={!f.items.length} onClick={submit}>Record & print</Button></>}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="label">Member (optional)</p>
            {f.member ? (
              <div className="flex items-center gap-3 rounded-xl border border-ink-200 p-2 dark:border-white/10"><Avatar src={f.member.photo} name={f.member.name} size={32} /><span className="flex-1 text-sm font-medium">{f.member.name}</span><button onClick={() => setF({ ...f, member: null })} className="btn-ghost btn-sm"><X className="h-4 w-4" /></button></div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input className="input pl-9" placeholder="Search member or leave blank for walk-in" value={q} onChange={(e) => findMember(e.target.value)} />
                {found.length > 0 && <div className="card absolute z-10 mt-1 w-full p-1 dark:bg-ink-900">{found.map((m) => <button key={m._id} onClick={() => { setF({ ...f, member: m }); setFound([]); }} className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm hover:bg-ink-100 dark:hover:bg-white/5"><Avatar src={m.photo} name={m.name} size={26} />{m.name}<span className="ml-auto text-xs muted">{m.memberCode}</span></button>)}</div>}
              </div>
            )}
          </div>
          <div>
            <p className="label">Store products</p>
            <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {(products?.items || []).map((p) => (
                <button key={p._id} disabled={p.stock < 1} onClick={() => addProduct(p)} className="rounded-xl border border-ink-200 p-2.5 text-left text-sm transition hover:border-brand-400 disabled:opacity-40 dark:border-white/10">
                  <p className="truncate font-medium">{p.name}</p><p className="text-xs muted">{inr(p.price)} · {p.stock} left</p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Custom item (PT session, locker, merchandise…)</p>
            <div className="flex gap-2">
              <input className="input flex-1" placeholder="Description" value={line.description} onChange={(e) => setLine({ ...line, description: e.target.value })} />
              <input className="input w-16" type="number" min="1" value={line.qty} onChange={(e) => setLine({ ...line, qty: Number(e.target.value) })} />
              <input className="input w-24" type="number" placeholder="₹ rate" value={line.rate} onChange={(e) => setLine({ ...line, rate: e.target.value })} />
              <Button variant="secondary" icon={Plus} disabled={!line.description || !line.rate} onClick={() => { setF({ ...f, items: [...f.items, { ...line, rate: Number(line.rate) }] }); setLine({ description: '', qty: 1, rate: '' }); }} />
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl bg-ink-50 p-3 dark:bg-white/5">
            {f.items.length === 0 ? <p className="py-8 text-center text-sm muted">Add products or a custom item</p> : f.items.map((i, idx) => (
              <div key={idx} className="flex items-center gap-2 border-b border-ink-200/60 py-2 text-sm last:border-0 dark:border-white/5">
                <span className="flex-1 truncate">{i.description}</span>
                <input type="number" min="1" max={i.stock || 999} className="input h-8 w-14 px-2" value={i.qty} onChange={(e) => setF({ ...f, items: f.items.map((x, j) => (j === idx ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)) })} />
                <span className="w-20 text-right font-medium">{inr(i.qty * i.rate)}</span>
                <button onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== idx) })} className="text-ink-400 hover:text-rose-500"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Discount (₹)" type="number" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} />
            <Input label="GST % (blank = default)" type="number" value={f.taxPct} onChange={(e) => setF({ ...f, taxPct: e.target.value })} />
            <Select label="Type" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={['product', 'pt', 'locker', 'admission', 'other']} />
            <Select label="Mode" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} options={MODES} />
          </div>
          <Input label="Reference / UTR" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}
