import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Users, Clock, MapPin, Search, Check, X, CalendarDays, Pencil, Trash2 } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { useAuth, can } from '../lib/auth';
import { PageHeader, Button, Modal, Spinner, Avatar, Badge, Tabs, Table, Confirm, Drawer, Empty } from '../components/ui';
import { FormFields } from '../components/CrudPage';
import { dayjs, t12, title } from '../lib/format';

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Classes() {
  const { user } = useAuth();
  const mgr = can(user, 'admin', 'staff');
  const [tab, setTab] = useState('schedule');
  const [start, setStart] = useState(dayjs().format('YYYY-MM-DD'));
  const { data, isLoading } = useApi(['schedule', start], `/classes/schedule?start=${start}&days=7`);
  const [sess, setSess] = useState(null);
  const days = Array.from({ length: 7 }, (_, i) => dayjs(start).add(i, 'day'));
  return (
    <div className="space-y-6">
      <PageHeader title="Classes & schedule" subtitle="Group classes, bookings, waitlists and attendance." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'schedule', label: 'This week' }, { value: 'manage', label: 'Manage classes' }]} />
      {tab === 'schedule' ? (
        <>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={ChevronLeft} onClick={() => setStart(dayjs(start).subtract(7, 'day').format('YYYY-MM-DD'))} />
            <Button variant="secondary" size="sm" onClick={() => setStart(dayjs().format('YYYY-MM-DD'))}>Today</Button>
            <Button variant="secondary" size="sm" icon={ChevronRight} onClick={() => setStart(dayjs(start).add(7, 'day').format('YYYY-MM-DD'))} />
            <p className="ml-2 text-sm font-medium">{days[0].format('D MMM')} – {days[6].format('D MMM YYYY')}</p>
          </div>
          {isLoading ? <Spinner /> : (
            <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
              {days.map((d) => {
                const key = d.format('YYYY-MM-DD');
                const list = data.sessions.filter((s) => s.date === key);
                const isToday = key === dayjs().format('YYYY-MM-DD');
                return (
                  <div key={key} className={`rounded-2xl p-2.5 ${isToday ? 'bg-brand-400/10 ring-1 ring-brand-400/40' : 'bg-ink-100/60 dark:bg-white/[.03]'}`}>
                    <p className="px-1 text-xs font-semibold uppercase muted">{d.format('ddd')}</p>
                    <p className="mb-2 px-1 font-display text-lg font-bold">{d.format('D')}</p>
                    <div className="space-y-2">
                      {list.length === 0 && <p className="px-1 py-4 text-xs muted">No classes</p>}
                      {list.map((s) => (
                        <button key={s._id + s.date} onClick={() => setSess(s)} className="card w-full overflow-hidden p-0 text-left transition hover:-translate-y-0.5">
                          <div className="h-1" style={{ background: s.color }} />
                          <div className="p-2.5">
                            <p className="text-xs muted">{t12(s.startTime)}</p>
                            <p className="text-sm font-semibold leading-tight">{s.name}</p>
                            <p className="mt-1 truncate text-[11px] muted">{s.trainer?.name}</p>
                            <div className="mt-2 flex items-center justify-between text-[11px]">
                              <span className={s.spotsLeft === 0 ? 'font-semibold text-rose-500' : 'muted'}>{s.booked}/{s.capacity}</span>
                              {s.waitlist > 0 && <span className="text-amber-600">+{s.waitlist} wait</span>}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : <ManageClasses mgr={mgr} />}
      <Roster sess={sess} onClose={() => setSess(null)} />
    </div>
  );
}

function Roster({ sess, onClose }) {
  const { data, isLoading } = useApi(['roster', sess?._id, sess?.date], `/classes/${sess?._id}/roster?date=${sess?.date}`, { enabled: !!sess });
  const [q, setQ] = useState(''); const [found, setFound] = useState([]);
  const inv = ['roster', 'schedule'];
  const book = useAction((member) => api.post(`/classes/${sess._id}/book`, { member, date: sess.date }), { success: (b) => (b.status === 'waitlist' ? 'Added to waitlist' : 'Booked'), invalidate: inv, onSuccess: () => { setQ(''); setFound([]); } });
  const mark = useAction(({ id, status }) => api.post(`/classes/bookings/${id}/status`, { status }), { invalidate: inv });
  const cancel = useAction((id) => api.post(`/classes/bookings/${id}/cancel`), { success: 'Booking cancelled', invalidate: inv });
  const find = async (v) => { setQ(v); setFound(v.length > 1 ? (await api.get('/dashboard/search', { params: { q: v } })).members : []); };
  return (
    <Drawer open={!!sess} onClose={onClose} title={sess?.name} width="max-w-lg">
      {sess && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 muted" />{dayjs(sess.date).format('ddd, D MMM')}</p>
            <p className="flex items-center gap-2"><Clock className="h-4 w-4 muted" />{t12(sess.startTime)} · {sess.durationMin} min</p>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 muted" />{sess.room || '—'}</p>
            <p className="flex items-center gap-2"><Users className="h-4 w-4 muted" />{sess.booked}/{sess.capacity} booked</p>
          </div>
          {sess.trainer && <div className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 dark:bg-white/5"><Avatar src={sess.trainer.photo} name={sess.trainer.name} size={36} /><div><p className="text-sm font-medium">{sess.trainer.name}</p><p className="text-xs muted">Coach · {title(sess.level)}</p></div></div>}
          {sess.date >= dayjs().format('YYYY-MM-DD') && (
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" /><input className="input pl-9" placeholder="Book a member into this class" value={q} onChange={(e) => find(e.target.value)} />
              {found.length > 0 && <div className="card absolute z-10 mt-1 w-full p-1 dark:bg-ink-900">{found.map((m) => <button key={m._id} onClick={() => book.mutate(m._id)} className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-ink-100 dark:hover:bg-white/5"><Avatar src={m.photo} name={m.name} size={26} />{m.name}<Badge status={m.status} className="ml-auto" /></button>)}</div>}</div>
          )}
          {isLoading ? <Spinner /> : data.items.length === 0 ? <Empty icon={Users} title="No bookings yet" /> : (
            <div className="space-y-2">
              {data.items.map((b) => (
                <div key={b._id} className="flex items-center gap-3 rounded-xl border border-ink-100 p-2.5 dark:border-white/5">
                  <Avatar src={b.member?.photo} name={b.member?.name} size={34} />
                  <div className="flex-1"><p className="text-sm font-medium">{b.member?.name}</p><Badge status={b.status} /></div>
                  {b.status !== 'waitlist' && <>
                    <button title="Attended" onClick={() => mark.mutate({ id: b._id, status: 'attended' })} className={`grid h-8 w-8 place-items-center rounded-lg ${b.status === 'attended' ? 'bg-emerald-500 text-white' : 'bg-ink-100 dark:bg-white/5'}`}><Check className="h-4 w-4" /></button>
                    <button title="No-show" onClick={() => mark.mutate({ id: b._id, status: 'no_show' })} className={`grid h-8 w-8 place-items-center rounded-lg ${b.status === 'no_show' ? 'bg-rose-500 text-white' : 'bg-ink-100 dark:bg-white/5'}`}><X className="h-4 w-4" /></button>
                  </>}
                  <button onClick={() => cancel.mutate(b._id)} className="text-xs text-rose-500 hover:underline">Cancel</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}

function ManageClasses({ mgr }) {
  const { data, isLoading } = useApi(['classes'], '/classes?limit=200');
  const { data: staff } = useApi(['staff', 'list'], '/staff?limit=100');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const save = useAction((b) => { const body = { ...b, trainer: b.trainer?._id || b.trainer || undefined, dayOfWeek: Number(b.dayOfWeek) }; return b._id ? api.put(`/classes/${b._id}`, body) : api.post('/classes', body); }, { success: 'Class saved', invalidate: ['classes', 'schedule'], onSuccess: () => setEdit(null) });
  const remove = useAction((id) => api.delete(`/classes/${id}`), { success: 'Class deleted', invalidate: ['classes', 'schedule'], onSuccess: () => setDel(null) });
  const fields = [
    { name: 'name', label: 'Class name', required: true }, { name: 'category', label: 'Category', placeholder: 'Yoga, HIIT, Dance…' },
    { name: 'dayOfWeek', label: 'Day', type: 'select', options: DOW.map((d, i) => ({ value: i, label: d })) }, { name: 'startTime', label: 'Start time', type: 'time' },
    { name: 'durationMin', label: 'Duration (min)', type: 'number' }, { name: 'capacity', label: 'Capacity', type: 'number' },
    { name: 'trainer', label: 'Coach', type: 'select', options: (staff?.items || []).filter((s) => s.role === 'trainer').map((s) => ({ value: s._id, label: s.name })), placeholder: 'Choose coach' },
    { name: 'room', label: 'Room / studio' }, { name: 'level', label: 'Level', type: 'select', options: ['all', 'beginner', 'intermediate', 'advanced'] },
    { name: 'color', label: 'Colour', type: 'color' }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'active', label: 'Active', type: 'toggle' },
  ];
  return (
    <div className="card overflow-hidden">
      <div className="flex justify-end p-4">{mgr && <Button icon={Plus} onClick={() => setEdit({ dayOfWeek: 1, startTime: '07:00', durationMin: 60, capacity: 20, level: 'all', color: '#38bdf8', active: true })}>New class</Button>}</div>
      {isLoading ? <Spinner /> : (
        <Table rows={data.items} columns={[
          { label: 'Class', render: (c) => <div className="flex items-center gap-3"><span className="h-8 w-1.5 rounded-full" style={{ background: c.color }} /><div><p className="font-medium">{c.name}</p><p className="text-xs muted">{c.category} · {title(c.level)}</p></div></div> },
          { label: 'When', render: (c) => `${DOW[c.dayOfWeek].slice(0, 3)} ${t12(c.startTime)}` },
          { label: 'Coach', render: (c) => c.trainer?.name || '—' }, { label: 'Room', render: (c) => c.room || '—' }, { label: 'Capacity', key: 'capacity' },
          { label: 'Status', render: (c) => <Badge tone={c.active ? 'green' : 'gray'}>{c.active ? 'Active' : 'Paused'}</Badge> },
          { key: 'a', label: '', render: (c) => mgr && <div className="flex justify-end gap-1"><button className="btn-ghost btn-sm" onClick={() => setEdit({ ...c, trainer: c.trainer?._id })}><Pencil className="h-4 w-4" /></button><button className="btn-ghost btn-sm text-rose-500" onClick={() => setDel(c)}><Trash2 className="h-4 w-4" /></button></div> },
        ]} />
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? 'Edit class' : 'New class'} size="lg" footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate(edit)}>Save</Button></>}>
        {edit && <FormFields fields={fields} value={edit} onChange={setEdit} />}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} loading={remove.isPending} onConfirm={() => remove.mutate(del._id)} title={`Delete ${del?.name}?`} message="All bookings for this class will be removed too." />
    </div>
  );
}
