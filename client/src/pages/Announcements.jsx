import { Megaphone, Pin } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { Badge } from '../components/ui';
import { ago } from '../lib/format';

export default function Announcements() {
  return (
    <CrudPage endpoint="/announcements" title="Announcements" singular="Announcement" icon={Megaphone} subtitle="News for members (shown in their app) and notes for staff."
      defaults={{ audience: 'all', pinned: false }}
      columns={[
        { label: 'Announcement', render: (a) => <div className="max-w-xl"><p className="flex items-center gap-1.5 font-medium">{a.pinned && <Pin className="h-3.5 w-3.5 text-brand-500" />}{a.title}</p><p className="line-clamp-2 text-xs muted">{a.body}</p></div> },
        { label: 'Audience', render: (a) => <Badge tone={a.audience === 'staff' ? 'violet' : 'blue'}>{a.audience}</Badge> },
        { label: 'Posted', render: (a) => <span className="muted">{ago(a.createdAt)}{a.createdBy ? ` · ${a.createdBy.name}` : ''}</span> },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true, full: true },
        { name: 'body', label: 'Message', type: 'textarea' },
        { name: 'audience', label: 'Who sees it', type: 'select', options: ['all', 'members', 'staff'] },
        { name: 'pinned', label: 'Pin to top', type: 'toggle' },
      ]}
    />
  );
}
