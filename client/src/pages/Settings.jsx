import { useEffect, useState } from 'react';
import { Building2, Receipt, MessageCircle, ShieldCheck, Users, Upload, Plus, Globe, BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useSettings, useApi, useAction } from '../lib/hooks';
import api, { upload, fileUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, PageHeader, Button, Input, Textarea, Toggle, Spinner, Tabs, Table, Badge, Modal, Select } from '../components/ui';
import { fillTemplate, ago } from '../lib/format';

export default function Settings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data } = useSettings();
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('gym');
  useEffect(() => { if (data) setS(data); }, [data]);
  const save = useAction(() => api.put('/settings', s), { success: 'Settings saved', invalidate: ['settings'] });
  const runNow = useAction(() => api.post('/notifications/run'), { success: 'Reminders checked', invalidate: ['notifications'] });
  if (!s) return <Spinner />;
  const admin = user.role === 'admin';
  const set = (k) => (e) => setS({ ...s, [k]: e?.target ? e.target.value : e });
  const logo = () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { try { await upload('/settings/logo', 'logo', i.files[0]); qc.invalidateQueries({ queryKey: ['settings'] }); toast.success('Logo updated'); } catch (e) { toast.error(e.message); } };
    i.click();
  };
  const sample = { name: 'Riya', plan: 'Quarterly', gym: s.gymName, date: '15 Jan 2027', amount: '1,200' };
  const footer = admin && tab !== 'users' && <div className="flex justify-end"><Button loading={save.isPending} onClick={() => save.mutate()}>Save changes</Button></div>;
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle={admin ? 'Your gym profile, billing, reminders and team access.' : 'Only the owner (admin) can change settings.'} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'gym', label: 'Gym profile' }, { value: 'billing', label: 'Billing & GST' }, { value: 'reminders', label: 'Reminders & WhatsApp' }, { value: 'access', label: 'Check-in rules' }, ...(admin ? [{ value: 'users', label: 'Team logins' }] : [])]} />
      <fieldset disabled={!admin} className="space-y-6">
        {tab === 'gym' && (
          <Card title="Gym profile" subtitle="Shown on invoices, the member app and your public website.">
            <div className="mb-5 flex items-center gap-4">
              {s.logo ? <img src={fileUrl(s.logo)} className="h-16 w-16 rounded-2xl object-cover" alt="" /> : <div className="grid h-16 w-16 place-items-center rounded-2xl bg-ink-900 font-display text-2xl font-bold text-brand-400">{s.gymName?.[0]}</div>}
              {admin && <Button variant="secondary" icon={Upload} onClick={logo}>Upload logo</Button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Gym name" value={s.gymName || ''} onChange={set('gymName')} /><Input label="Tagline" value={s.tagline || ''} onChange={set('tagline')} />
              <Input label="Phone" value={s.phone || ''} onChange={set('phone')} /><Input label="Email" value={s.email || ''} onChange={set('email')} />
              <Input label="Website" value={s.website || ''} onChange={set('website')} /><Input label="Opening hours" value={s.openingHours || ''} onChange={set('openingHours')} />
              <Textarea className="sm:col-span-2" label="Address" value={s.address || ''} onChange={set('address')} />
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm muted"><Globe className="h-4 w-4" />Your public website with plans, classes and an enquiry form is live at <a className="font-medium text-brand-700 dark:text-brand-400" href="/" target="_blank" rel="noreferrer">{location.origin}/</a></p>
          </Card>
        )}
        {tab === 'billing' && (
          <Card title="Billing & GST">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="GSTIN" value={s.gstin || ''} onChange={set('gstin')} placeholder="19ABCDE1234F1Z5" />
              <Input label="Default GST %" type="number" value={s.defaultTaxPct} onChange={(e) => setS({ ...s, defaultTaxPct: Number(e.target.value) })} />
              <Input label="Invoice number prefix" value={s.invoicePrefix || ''} onChange={set('invoicePrefix')} hint={`Next invoices look like ${s.invoicePrefix}-${new Date().getFullYear()}-00123`} />
              <Input label="Member ID prefix" value={s.memberPrefix || ''} onChange={set('memberPrefix')} hint={`New member IDs look like ${s.memberPrefix}0123`} />
              <Input label="UPI ID (prints a pay-by-UPI QR on invoices)" value={s.upiId || ''} onChange={set('upiId')} placeholder="pulsefitness@okhdfc" />
              <Textarea className="sm:col-span-2" label="Invoice footer / terms" value={s.invoiceFooter || ''} onChange={set('invoiceFooter')} />
            </div>
          </Card>
        )}
        {tab === 'reminders' && (
          <Card title="Reminders & WhatsApp templates" subtitle="Use {name}, {plan}, {gym}, {date} and {amount} — they're filled in for each member.">
            <div className="space-y-5">
              <Input label="Remind this many days before expiry" type="number" value={s.reminderDays} onChange={(e) => setS({ ...s, reminderDays: Number(e.target.value) })} />
              <div><Textarea label="Renewal message" value={s.whatsappTemplateRenewal || ''} onChange={set('whatsappTemplateRenewal')} /><Preview text={fillTemplate(s.whatsappTemplateRenewal, sample)} /></div>
              <div><Textarea label="Pending due message" value={s.whatsappTemplateDue || ''} onChange={set('whatsappTemplateDue')} /><Preview text={fillTemplate(s.whatsappTemplateDue, sample)} /></div>
              <div className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 text-sm dark:bg-white/5"><BellRing className="h-5 w-5 text-brand-500" /><span className="flex-1 muted">Alerts are checked every morning at 7 AM automatically.</span><Button size="sm" variant="secondary" type="button" loading={runNow.isPending} onClick={() => runNow.mutate()}>Run check now</Button></div>
            </div>
          </Card>
        )}
        {tab === 'access' && (
          <Card title="Check-in rules">
            <div className="space-y-4">
              <Toggle checked={!!s.blockExpiredCheckIn} onChange={(v) => setS({ ...s, blockExpiredCheckIn: v })} label="Block check-in when a membership is expired or frozen" />
              <p className="flex gap-2 text-sm muted"><ShieldCheck className="h-4 w-4 shrink-0" />When on, the kiosk and front desk show "Please see the front desk" for members without an active plan, so you never miss a renewal.</p>
            </div>
          </Card>
        )}
      </fieldset>
      {tab === 'users' && admin && <TeamLogins />}
      {footer}
    </div>
  );
}
const Preview = ({ text }) => <div className="mt-2 flex gap-2 rounded-2xl rounded-tl-sm bg-emerald-500/10 p-3 text-sm"><MessageCircle className="h-4 w-4 shrink-0 text-emerald-500" />{text}</div>;

function TeamLogins() {
  const { user } = useAuth();
  const { data } = useApi('users', '/users');
  const [add, setAdd] = useState(null);
  const create = useAction(() => api.post('/users', add), { success: 'Login created', invalidate: ['users'], onSuccess: () => setAdd(null) });
  const toggle = useAction((u) => api.put(`/users/${u._id}`, { active: !u.active }), { success: 'Updated', invalidate: ['users'] });
  return (
    <Card pad={false} title="Team logins" subtitle="Admins see everything. Staff run the front desk. Trainers see their own members and classes." action={<Button size="sm" icon={Plus} onClick={() => setAdd({ role: 'staff' })}>Add login</Button>}>
      <div className="pt-3">{!data ? <Spinner /> : <Table rows={data.items} columns={[
        { label: 'Name', render: (u) => <div><p className="font-medium">{u.name}</p><p className="text-xs muted">{u.email}</p></div> },
        { label: 'Role', render: (u) => <Badge tone={u.role === 'admin' ? 'violet' : u.role === 'trainer' ? 'lime' : 'blue'}>{u.role}</Badge> },
        { label: 'Last login', render: (u) => <span className="muted">{ago(u.lastLogin)}</span> },
        { label: 'Status', render: (u) => <Badge tone={u.active === false ? 'gray' : 'green'}>{u.active === false ? 'Disabled' : 'Active'}</Badge> },
        { key: 'a', label: '', render: (u) => String(u._id) !== String(user._id) && <Button size="sm" variant="secondary" onClick={() => toggle.mutate(u)}>{u.active === false ? 'Enable' : 'Disable'}</Button> },
      ]} />}</div>
      <Modal open={!!add} onClose={() => setAdd(null)} title="New team login" size="sm" footer={<Button loading={create.isPending} onClick={() => create.mutate()}>Create</Button>}>
        {add && <div className="space-y-4">
          <Input label="Name" value={add.name || ''} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
          <Input label="Email" value={add.email || ''} onChange={(e) => setAdd({ ...add, email: e.target.value })} />
          <Select label="Role" value={add.role} onChange={(e) => setAdd({ ...add, role: e.target.value })} options={['admin', 'staff', 'trainer']} />
          <Input label="Password (min 6)" value={add.password || ''} onChange={(e) => setAdd({ ...add, password: e.target.value })} />
        </div>}
      </Modal>
    </Card>
  );
}
