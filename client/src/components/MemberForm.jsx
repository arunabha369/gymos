import { useEffect, useState } from 'react';
import { Modal, Button, Input, Select, Textarea, Toggle } from './ui';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { inr } from '../lib/format';

const empty = { name: '', phone: '', email: '', gender: 'male', dob: '', address: '', bloodGroup: '', goal: 'fitness', source: 'walk_in', trainer: '', medicalNotes: '', emergencyContact: { name: '', phone: '', relation: '' } };

export default function MemberForm({ open, onClose, member, onSaved }) {
  const editing = !!member;
  const [f, setF] = useState(empty);
  const [plan, setPlan] = useState({ planId: '', startDate: new Date().toISOString().slice(0, 10), discount: 0, payAmount: '', mode: 'upi', includeAdmission: true });
  const [login, setLogin] = useState({ createLogin: false, password: '' });
  const { data: plans } = useApi(['plans', 'active'], '/plans?active=true');
  const { data: staff } = useApi(['staff', 'trainers'], '/staff?role=trainer&active=true');
  useEffect(() => {
    if (!open) return;
    if (member) setF({ ...empty, ...member, dob: member.dob?.slice(0, 10) || '', trainer: member.trainer?._id || member.trainer || '', emergencyContact: { ...empty.emergencyContact, ...member.emergencyContact } });
    else { setF(empty); setPlan((p) => ({ ...p, planId: '', discount: 0, payAmount: '' })); setLogin({ createLogin: false, password: '' }); }
  }, [open, member]);
  const sel = plans?.items?.find((p) => p._id === plan.planId);
  const base = sel ? Math.max(0, sel.price + (plan.includeAdmission ? sel.admissionFee : 0) - Number(plan.discount || 0)) : 0;
  const total = sel ? Math.round((base * (1 + sel.taxPct / 100)) * 100) / 100 : 0;
  const save = useAction(
    (body) => (editing ? api.put(`/members/${member._id}`, body) : api.post('/members', body)),
    { success: editing ? 'Member updated' : 'Member added', invalidate: ['members', 'member', 'dashboard'], onSuccess: (d) => { onSaved?.(d); onClose(); } },
  );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const body = { ...f };
    if (!editing && plan.planId) Object.assign(body, plan, { payAmount: plan.payAmount === '' ? total : Number(plan.payAmount) });
    if (!editing) Object.assign(body, login);
    save.mutate(body);
  };
  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${member.name}` : 'Add new member'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button form="member-form" loading={save.isPending}>{editing ? 'Save changes' : 'Add member'}</Button></>}>
      <form id="member-form" onSubmit={submit} className="space-y-6">
        <section>
          <p className="mb-3 text-sm font-semibold">Personal details</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name *" required value={f.name} onChange={set('name')} />
            <Input label="Phone *" required value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" />
            <Input label="Email" type="email" value={f.email || ''} onChange={set('email')} />
            <Select label="Gender" value={f.gender} onChange={set('gender')} options={['male', 'female', 'other']} />
            <Input label="Date of birth" type="date" value={f.dob} onChange={set('dob')} />
            <Select label="Blood group" value={f.bloodGroup || ''} onChange={set('bloodGroup')} placeholder="—" options={['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']} />
            <Select label="Fitness goal" value={f.goal} onChange={set('goal')} options={['weight_loss', 'muscle_gain', 'fitness', 'strength', 'endurance', 'flexibility', 'other']} />
            <Select label="How did they hear about us?" value={f.source || ''} onChange={set('source')} options={['walk_in', 'instagram', 'facebook', 'google', 'referral', 'website', 'other']} />
            <Select label="Assigned trainer" value={f.trainer || ''} onChange={set('trainer')} placeholder="No trainer" options={(staff?.items || []).map((s) => ({ value: s._id, label: s.name }))} />
            <Input label="Address" value={f.address || ''} onChange={set('address')} />
          </div>
        </section>
        <section>
          <p className="mb-3 text-sm font-semibold">Emergency & health</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Contact name" value={f.emergencyContact.name || ''} onChange={(e) => setF({ ...f, emergencyContact: { ...f.emergencyContact, name: e.target.value } })} />
            <Input label="Contact phone" value={f.emergencyContact.phone || ''} onChange={(e) => setF({ ...f, emergencyContact: { ...f.emergencyContact, phone: e.target.value } })} />
            <Input label="Relation" value={f.emergencyContact.relation || ''} onChange={(e) => setF({ ...f, emergencyContact: { ...f.emergencyContact, relation: e.target.value } })} />
          </div>
          <Textarea className="mt-4" label="Medical notes / injuries" value={f.medicalNotes || ''} onChange={set('medicalNotes')} placeholder="e.g. lower back pain, asthma" />
        </section>
        {!editing && (
          <>
            <section className="rounded-2xl border border-dashed border-ink-200 p-4 dark:border-white/10">
              <p className="mb-3 text-sm font-semibold">Membership & first payment <span className="font-normal muted">(optional)</span></p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Select className="sm:col-span-2" label="Plan" value={plan.planId} onChange={(e) => setPlan({ ...plan, planId: e.target.value, payAmount: '' })} placeholder="Choose later" options={(plans?.items || []).map((p) => ({ value: p._id, label: `${p.name} — ${inr(p.price)}` }))} />
                <Input label="Start date" type="date" value={plan.startDate} onChange={(e) => setPlan({ ...plan, startDate: e.target.value })} />
                {sel && <>
                  <Input label="Discount (₹)" type="number" min="0" value={plan.discount} onChange={(e) => setPlan({ ...plan, discount: e.target.value })} />
                  <Input label="Amount paid now (₹)" type="number" min="0" value={plan.payAmount} placeholder={String(total)} onChange={(e) => setPlan({ ...plan, payAmount: e.target.value })} />
                  <Select label="Payment mode" value={plan.mode} onChange={(e) => setPlan({ ...plan, mode: e.target.value })} options={['upi', 'cash', 'card', 'bank', 'cheque']} />
                </>}
              </div>
              {sel && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 p-3 text-sm dark:bg-white/[.03]">
                  {sel.admissionFee > 0 ? <Toggle checked={plan.includeAdmission} onChange={(v) => setPlan({ ...plan, includeAdmission: v })} label={`Admission fee ${inr(sel.admissionFee)}`} /> : <span className="muted">No admission fee</span>}
                  <span>Total incl. {sel.taxPct}% GST: <b className="text-base">{inr(total, 2)}</b></span>
                </div>
              )}
            </section>
            <section>
              <Toggle checked={login.createLogin} onChange={(v) => setLogin({ ...login, createLogin: v })} label="Create member app login (needs email)" />
              {login.createLogin && <Input className="mt-3 sm:w-1/2" label="Password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} placeholder="Defaults to their phone number" />}
            </section>
          </>
        )}
      </form>
    </Modal>
  );
}
