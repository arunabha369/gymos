import { useState } from 'react';
import { UserCircle, KeyRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useAction } from '../lib/hooks';
import api from '../lib/api';
import { Card, PageHeader, Button, Input, Avatar, Badge } from '../components/ui';

export function AccountForms() {
  const { user, setUser } = useAuth();
  const [p, setP] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const save = useAction(() => api.put('/auth/me', p), { success: 'Profile updated', onSuccess: (u) => setUser?.(u) });
  const change = useAction(() => {
    if (pw.next !== pw.confirm) throw new Error('New passwords do not match');
    return api.put('/auth/password', { currentPassword: pw.current, newPassword: pw.next });
  }, { success: 'Password changed', onSuccess: () => setPw({ current: '', next: '', confirm: '' }) });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Profile">
        <div className="mb-5 flex items-center gap-3"><Avatar name={user.name} size={52} /><div><p className="font-semibold">{user.name}</p><p className="text-sm muted">{user.email}</p><Badge tone="lime" className="mt-1">{user.role}</Badge></div></div>
        <div className="space-y-4"><Input label="Name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /><Input label="Phone" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
          <Button icon={UserCircle} loading={save.isPending} onClick={() => save.mutate()}>Save profile</Button></div>
      </Card>
      <Card title="Change password">
        <div className="space-y-4">
          <Input label="Current password" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <Input label="New password (min 6)" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <Input label="Confirm new password" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <Button icon={KeyRound} loading={change.isPending} disabled={!pw.current || pw.next.length < 6} onClick={() => change.mutate()}>Change password</Button>
        </div>
      </Card>
    </div>
  );
}
export default function Account() {
  return <div className="space-y-6"><PageHeader title="My account" subtitle="Your profile and password." /><AccountForms /></div>;
}
