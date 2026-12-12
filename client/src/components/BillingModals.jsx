import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button, Input, Select, Toggle } from './ui';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { inr, date, dayjs } from '../lib/format';

/** Assign or renew a plan for a member */
export function AssignPlanModal({ open, onClose, member, renew }) {
  const nav = useNavigate();
  const { data: plans } = useApi(['plans', 'active'], '/plans?active=true');
  const [f, setF] = useState({});
  useEffect(() => {
    if (!open) return;
    const start = renew && member?.expiryDate && new Date(member.expiryDate) > new Date() ? dayjs(member.expiryDate).add(1, 'day').format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    setF({ plan: '', startDate: start, discount: 0, payAmount: '', mode: 'upi', reference: '', includeAdmission: !renew && member?.status === 'inactive' });
  }, [open, member, renew]);
  const sel = plans?.items?.find((p) => p._id === f.plan);
  const base = sel ? Math.max(0, sel.price + (f.includeAdmission ? sel.admissionFee : 0) - Number(f.discount || 0)) : 0;
  const total = sel ? Math.round(base * (1 + sel.taxPct / 100) * 100) / 100 : 0;
  const end = sel ? dayjs(f.startDate).add(sel.durationValue, sel.durationUnit === 'months' ? 'month' : 'day').subtract(1, 'day') : null;
  const save = useAction((b) => api.post('/memberships', b), {
    success: renew ? 'Membership renewed' : 'Plan assigned', invalidate: ['member', 'members', 'dashboard', 'payments', 'dues'],
    onSuccess: (d) => { onClose(); if (d.payment) nav(`/invoice/${d.payment._id}`); },
  });
  return (
    <Modal open={open} onClose={onClose} title={`${renew ? 'Renew' : 'Assign plan'} · ${member?.name || ''}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!sel} loading={save.isPending} onClick={() => save.mutate({ ...f, member: member._id, payAmount: f.payAmount === '' ? total : Number(f.payAmount) })}>Confirm {sel ? `· ${inr(total)}` : ''}</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {(plans?.items || []).map((p) => (
          <button key={p._id} onClick={() => setF({ ...f, plan: p._id, payAmount: '' })} className={`rounded-2xl border p-3 text-left transition ${f.plan === p._id ? 'border-brand-500 bg-brand-400/10 ring-4 ring-brand-400/15' : 'border-ink-200 hover:border-ink-300 dark:border-white/10'}`}>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} /><span className="text-sm font-semibold">{p.name}</span></div>
            <p className="mt-1 font-display text-lg font-bold">{inr(p.price)}</p>
            <p className="text-xs muted">{p.durationValue} {p.durationUnit}{p.sessions ? ` · ${p.sessions} sessions` : ''}</p>
          </button>
        ))}
      </div>
      {sel && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Input label="Start date" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} hint={`Ends ${end?.format('DD MMM YYYY')}`} />
          <Input label="Discount (₹)" type="number" min="0" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} />
          <Input label="Paying now (₹)" type="number" min="0" value={f.payAmount} placeholder={`${total} (full)`} onChange={(e) => setF({ ...f, payAmount: e.target.value })} hint="Leave empty for full payment, 0 to pay later" />
          <Select label="Mode" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} options={['upi', 'cash', 'card', 'bank', 'cheque']} />
          <Input label="Reference / UTR" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="Optional" />
          <div className="flex items-end">{sel.admissionFee > 0 && <Toggle checked={f.includeAdmission} onChange={(v) => setF({ ...f, includeAdmission: v })} label={`Admission ${inr(sel.admissionFee)}`} />}</div>
          <div className="rounded-xl bg-ink-50 p-3 text-sm dark:bg-white/[.03] sm:col-span-2">
            <div className="flex justify-between"><span className="muted">Plan</span><span>{inr(sel.price)}</span></div>
            {f.includeAdmission && sel.admissionFee > 0 && <div className="flex justify-between"><span className="muted">Admission</span><span>{inr(sel.admissionFee)}</span></div>}
            {Number(f.discount) > 0 && <div className="flex justify-between"><span className="muted">Discount</span><span>−{inr(f.discount)}</span></div>}
            <div className="flex justify-between"><span className="muted">GST {sel.taxPct}%</span><span>{inr(total - base, 2)}</span></div>
            <div className="mt-1 flex justify-between border-t border-ink-200 pt-1 font-semibold dark:border-white/10"><span>Total</span><span>{inr(total, 2)}</span></div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Collect a pending due on a membership */
export function CollectDueModal({ open, onClose, membership, memberName }) {
  const nav = useNavigate();
  const [f, setF] = useState({ amount: '', mode: 'upi', reference: '' });
  useEffect(() => { if (open && membership) setF({ amount: membership.due, mode: 'upi', reference: '' }); }, [open, membership]);
  const save = useAction((b) => api.post('/payments/due', b), {
    success: 'Payment recorded', invalidate: ['member', 'members', 'dashboard', 'payments', 'dues'],
    onSuccess: (p) => { onClose(); nav(`/invoice/${p._id}`); },
  });
  if (!membership) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Collect payment · ${memberName || ''}`} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate({ membershipId: membership._id, ...f })}>Record payment</Button></>}>
      <div className="mb-4 rounded-xl bg-rose-500/10 p-3 text-sm"><p className="font-semibold">{membership.planName}</p><p className="muted">Pending {inr(membership.due, 2)} of {inr(membership.total, 2)} · {date(membership.startDate)}</p></div>
      <div className="space-y-4">
        <Input label="Amount (₹)" type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        <Select label="Mode" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} options={['upi', 'cash', 'card', 'bank', 'cheque']} />
        <Input label="Reference / UTR" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      </div>
    </Modal>
  );
}
