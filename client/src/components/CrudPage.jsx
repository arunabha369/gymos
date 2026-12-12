import { useState } from 'react';
import { Plus, Pencil, Trash2, Download } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, PageHeader, Button, Table, Empty, Spinner, Modal, Confirm, SearchInput, Select, Input, Textarea, Toggle } from './ui';
import { dayjs, downloadCSV } from '../lib/format';

/** Form field renderer used by CrudPage and elsewhere */
export function FormFields({ fields, value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const v = value[f.name] ?? '';
        const span = f.full || f.type === 'textarea' || f.type === 'tags' ? 'sm:col-span-2' : '';
        if (f.type === 'select') return <Select key={f.name} className={span} label={f.label} value={v} onChange={(e) => set(f.name, e.target.value)} options={f.options} placeholder={f.placeholder} />;
        if (f.type === 'textarea') return <Textarea key={f.name} className={span} label={f.label} value={v} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} />;
        if (f.type === 'toggle') return <div key={f.name} className="flex items-end pb-2"><Toggle checked={!!value[f.name]} onChange={(c) => set(f.name, c)} label={f.label} /></div>;
        if (f.type === 'tags') return <Input key={f.name} className={span} label={`${f.label} (comma separated)`} value={Array.isArray(v) ? v.join(', ') : v} onChange={(e) => set(f.name, e.target.value.split(',').map((s) => s.trimStart()))} />;
        if (f.type === 'date') return <Input key={f.name} className={span} type="date" label={f.label} value={v ? dayjs(v).format('YYYY-MM-DD') : ''} onChange={(e) => set(f.name, e.target.value)} />;
        return <Input key={f.name} className={span} type={f.type || 'text'} label={f.label} required={f.required} value={v} placeholder={f.placeholder} onChange={(e) => set(f.name, f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />;
      })}
    </div>
  );
}

export default function CrudPage({ endpoint, title, subtitle, singular, icon, columns, fields, defaults = {}, filters = [], writeRoles = ['admin', 'staff'], top, extraActions, csv, sort, clean = (b) => b, empty }) {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [flt, setFlt] = useState({});
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const params = new URLSearchParams({ limit: 500, ...(q && { q }), ...(sort && { sort }), ...Object.fromEntries(Object.entries(flt).filter(([, v]) => v)) }).toString();
  const key = endpoint.replace(/^\//, '');
  const { data, isLoading } = useApi([key, params], `${endpoint}?${params}`);
  const canWrite = writeRoles.includes(user?.role);
  const tidy = (b) => { const o = { ...b }; fields.forEach((f) => { if (f.type === 'tags' && Array.isArray(o[f.name])) o[f.name] = o[f.name].map((s) => s.trim()).filter(Boolean); }); return clean(o); };
  const save = useAction((b) => (b._id ? api.put(`${endpoint}/${b._id}`, tidy(b)) : api.post(endpoint, tidy(b))), { success: (_, b) => `${singular} ${b._id ? 'updated' : 'added'}`, invalidate: [key, 'dashboard', 'notifications'], onSuccess: () => setEdit(null) });
  const remove = useAction((id) => api.delete(`${endpoint}/${id}`), { success: `${singular} deleted`, invalidate: [key, 'dashboard'], onSuccess: () => setDel(null) });
  const cols = [...columns];
  if (canWrite) cols.push({ key: '_act', label: '', className: 'text-right', render: (r) => (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {extraActions?.(r)}
      <button className="btn-ghost btn-sm" title="Edit" onClick={() => setEdit(r)}><Pencil className="h-4 w-4" /></button>
      {user.role === 'admin' && <button className="btn-ghost btn-sm text-rose-500" title="Delete" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></button>}
    </div>
  ) });
  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} actions={<>
        {csv && <Button variant="secondary" icon={Download} onClick={() => downloadCSV(`${key}.csv`, (data?.items || []).map(csv))}>CSV</Button>}
        {canWrite && <Button icon={Plus} onClick={() => setEdit({ ...defaults })}>Add {singular.toLowerCase()}</Button>}
      </>} />
      {top?.(data?.items || [])}
      <Card pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-ink-100 p-4 dark:border-white/5">
          <SearchInput value={q} onChange={setQ} className="min-w-[200px] flex-1" placeholder={`Search ${title.toLowerCase()}…`} />
          {filters.map((f) => <Select key={f.name} value={flt[f.name] || ''} onChange={(e) => setFlt({ ...flt, [f.name]: e.target.value })} options={f.options} placeholder={f.placeholder || `All`} />)}
        </div>
        {isLoading ? <Spinner /> : <Table rows={data.items} columns={cols} onRowClick={canWrite ? setEdit : undefined} empty={<Empty icon={icon} title={empty || `No ${title.toLowerCase()} yet`} action={canWrite && <Button size="sm" icon={Plus} onClick={() => setEdit({ ...defaults })}>Add {singular.toLowerCase()}</Button>} />} />}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? `Edit ${singular.toLowerCase()}` : `New ${singular.toLowerCase()}`} size="lg"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate(edit)}>Save</Button></>}>
        {edit && <FormFields fields={fields} value={edit} onChange={setEdit} />}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} loading={remove.isPending} onConfirm={() => remove.mutate(del._id)} title={`Delete this ${singular.toLowerCase()}?`} message="This can't be undone." />
    </div>
  );
}
