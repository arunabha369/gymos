import { useState } from 'react';
import { UserCog, Camera, KeyRound, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import CrudPage from '../components/CrudPage';
import { Avatar, Badge, Button, Modal, Input } from '../components/ui';
import api, { upload } from '../lib/api';
import { useAction } from '../lib/hooks';
import { inr, date } from '../lib/format';

const ROLES = ['trainer', 'manager', 'receptionist', 'cleaner', 'other'];
export default function Staff() {
  const qc = useQueryClient();
  const [login, setLogin] = useState(null);
  const [pwd, setPwd] = useState('');
  const mkLogin = useAction(() => api.post(`/staff/${login._id}/login`, { password: pwd }), { success: (r) => `Login ready: ${r.email} (${r.role})`, invalidate: ['staff'], onSuccess: () => { setLogin(null); setPwd(''); } });
  const photo = (s) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { try { await upload(`/staff/${s._id}/photo`, 'photo', inp.files[0]); toast.success('Photo updated'); qc.invalidateQueries({ queryKey: ['staff'] }); } catch (e) { toast.error(e.message); } };
    inp.click();
  };
  return (
    <>
      <CrudPage endpoint="/staff" title="Staff & trainers" singular="Staff member" icon={UserCog} writeRoles={['admin']} subtitle="Your team, their roles, pay and app logins."
        defaults={{ role: 'trainer', active: true, commissionPct: 0, joinDate: new Date().toISOString().slice(0, 10) }}
        filters={[{ name: 'role', options: ROLES, placeholder: 'All roles' }]}
        columns={[
          { label: 'Name', render: (s) => <div className="flex items-center gap-3"><Avatar src={s.photo} name={s.name} size={38} /><div><p className="font-medium">{s.name}</p><p className="text-xs muted">{s.phone}{s.email ? ` · ${s.email}` : ''}</p></div></div> },
          { label: 'Role', render: (s) => <Badge tone={s.role === 'trainer' ? 'lime' : 'blue'}>{s.role}</Badge> },
          { label: 'Speciality', render: (s) => <span className="text-xs">{(s.specializations || []).slice(0, 3).join(', ') || '—'}</span> },
          { label: 'Shift', render: (s) => s.shift || '—' },
          { label: 'Salary', render: (s) => <div>{inr(s.salary)}{s.commissionPct > 0 && <p className="text-xs muted">+{s.commissionPct}% PT</p>}</div> },
          { label: 'Rating', render: (s) => <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{s.rating}</span> },
          { label: 'App login', render: (s) => (s.user ? <Badge tone="green">Yes</Badge> : <Badge tone="gray">No</Badge>) },
        ]}
        extraActions={(s) => <>
          <button className="btn-ghost btn-sm" title="Photo" onClick={() => photo(s)}><Camera className="h-4 w-4" /></button>
          <button className="btn-ghost btn-sm" title="Set app login" onClick={() => setLogin(s)}><KeyRound className="h-4 w-4" /></button>
        </>}
        fields={[
          { name: 'name', label: 'Full name', required: true }, { name: 'role', label: 'Role', type: 'select', options: ROLES },
          { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email (used for login)' },
          { name: 'salary', label: 'Monthly salary (₹)', type: 'number' }, { name: 'commissionPct', label: 'PT commission %', type: 'number' },
          { name: 'shift', label: 'Shift', placeholder: 'Morning 6–2' }, { name: 'joinDate', label: 'Joined', type: 'date' },
          { name: 'specializations', label: 'Specialisations', type: 'tags' },
          { name: 'bio', label: 'Short bio (shown on website)', type: 'textarea' },
          { name: 'active', label: 'Active', type: 'toggle' },
        ]}
        csv={(s) => ({ name: s.name, role: s.role, phone: s.phone, email: s.email, salary: s.salary, joined: date(s.joinDate) })}
      />
      <Modal open={!!login} onClose={() => setLogin(null)} title={`App login for ${login?.name || ''}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setLogin(null)}>Cancel</Button><Button loading={mkLogin.isPending} onClick={() => mkLogin.mutate()}>Save login</Button></>}>
        <p className="mb-4 text-sm muted">{login?.email ? <>They'll sign in with <b>{login.email}</b> as a {login.role === 'trainer' ? 'trainer' : 'front-desk staff'} user.</> : 'Add an email to this staff member first.'}</p>
        <Input label="Password (min 6 characters)" type="text" value={pwd} onChange={(e) => setPwd(e.target.value)} />
      </Modal>
    </>
  );
}
