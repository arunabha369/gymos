import { useState } from 'react';
import { Plus, Trash2, Pencil, Dumbbell, Salad, Copy, UserPlus, Search } from 'lucide-react';
import { useApi, useAction } from '../lib/hooks';
import api from '../lib/api';
import { PageHeader, Button, Modal, Spinner, Empty, Confirm, Input, Select, Textarea, Badge, Avatar, Drawer } from '../components/ui';
import { WorkoutView, DietView } from './MemberProfile';
import { title } from '../lib/format';

/* Shared shell for workout and diet template libraries */
function Library({ kind }) {
  const isW = kind === 'workout';
  const ep = isW ? '/workouts' : '/diets';
  const key = isW ? 'workouts' : 'diets';
  const { data, isLoading } = useApi(key, `${ep}?limit=200`);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const [del, setDel] = useState(null);
  const [assign, setAssign] = useState(null);
  const save = useAction((b) => (b._id ? api.put(`${ep}/${b._id}`, b) : api.post(ep, b)), { success: 'Plan saved', invalidate: [key], onSuccess: () => setEdit(null) });
  const remove = useAction((id) => api.delete(`${ep}/${id}`), { success: 'Plan deleted', invalidate: [key], onSuccess: () => setDel(null) });
  const blank = isW ? { name: '', goal: '', level: 'beginner', durationWeeks: 4, days: [{ title: 'Day 1', exercises: [{ name: '', sets: 3, reps: '10', rest: '60s' }] }] }
    : { name: '', goal: '', preference: 'veg', calories: 2000, meals: [{ time: '08:00', title: 'Breakfast', items: [{ food: '', quantity: '', calories: 0, protein: 0 }] }] };
  const Icon = isW ? Dumbbell : Salad;
  return (
    <div className="space-y-6">
      <PageHeader title={isW ? 'Workout plans' : 'Diet plans'} subtitle={isW ? 'Build reusable routines and assign them to members in one tap.' : 'Indian-friendly meal plans with calories and protein.'}
        actions={<Button icon={Plus} onClick={() => setEdit(blank)}>New {isW ? 'workout' : 'diet'}</Button>} />
      {isLoading ? <Spinner /> : data.items.length === 0 ? <Empty icon={Icon} title="No plans yet" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((p) => {
            const kcal = !isW && p.meals?.flatMap((m) => m.items).reduce((s, i) => s + (i.calories || 0), 0);
            return (
              <div key={p._id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <div className={`grid h-11 w-11 place-items-center rounded-xl ${isW ? 'bg-brand-400/20 text-brand-700 dark:text-brand-300' : 'bg-emerald-400/20 text-emerald-700 dark:text-emerald-300'}`}><Icon className="h-5 w-5" /></div>
                  <div className="flex-1"><p className="font-semibold">{p.name}</p><p className="text-xs muted">{p.goal}</p></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {isW ? <><Badge tone="lime">{title(p.level)}</Badge><Badge tone="gray">{p.days?.length} days/week</Badge><Badge tone="gray">{p.durationWeeks} weeks</Badge></>
                    : <><Badge tone="green">{title(p.preference)}</Badge><Badge tone="gray">{kcal} kcal</Badge><Badge tone="gray">{p.meals?.length} meals</Badge></>}
                </div>
                {p.description && <p className="mt-3 line-clamp-2 text-sm muted">{p.description}</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Button size="sm" variant="secondary" onClick={() => setView(p)}>View</Button>
                  <Button size="sm" icon={UserPlus} onClick={() => setAssign(p)}>Assign</Button>
                  <button className="btn-ghost btn-sm ml-auto" title="Edit" onClick={() => setEdit(p)}><Pencil className="h-4 w-4" /></button>
                  <button className="btn-ghost btn-sm" title="Duplicate" onClick={() => { const { _id, createdAt, updatedAt, createdBy, ...rest } = p; setEdit({ ...rest, name: `${p.name} (copy)` }); }}><Copy className="h-4 w-4" /></button>
                  <button className="btn-ghost btn-sm text-rose-500" title="Delete" onClick={() => setDel(p)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? 'Edit plan' : 'New plan'} size="xl" footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={save.isPending} disabled={!edit?.name} onClick={() => save.mutate(edit)}>Save plan</Button></>}>
        {edit && (isW ? <WorkoutBuilder v={edit} set={setEdit} /> : <DietBuilder v={edit} set={setEdit} />)}
      </Modal>
      <Drawer open={!!view} onClose={() => setView(null)} title={view?.name} width="max-w-lg">{view && (isW ? <WorkoutView plan={view} /> : <DietView plan={view} />)}</Drawer>
      <AssignModal plan={assign} kind={kind} onClose={() => setAssign(null)} />
      <Confirm open={!!del} onClose={() => setDel(null)} loading={remove.isPending} onConfirm={() => remove.mutate(del._id)} title={`Delete ${del?.name}?`} />
    </div>
  );
}

function AssignModal({ plan, kind, onClose }) {
  const [q, setQ] = useState(''); const [found, setFound] = useState([]); const [picked, setPicked] = useState([]);
  const find = async (v) => { setQ(v); setFound(v.length > 1 ? (await api.get('/dashboard/search', { params: { q: v } })).members : []); };
  const save = useAction(async () => { for (const m of picked) await api.post('/assignments', { member: m._id, kind, [kind === 'workout' ? 'workoutPlan' : 'dietPlan']: plan._id }); }, { success: `Assigned to ${picked.length} member${picked.length > 1 ? 's' : ''}`, invalidate: ['member', 'assignments'], onSuccess: () => { setPicked([]); onClose(); } });
  return (
    <Modal open={!!plan} onClose={onClose} title={`Assign "${plan?.name || ''}"`} footer={<Button disabled={!picked.length} loading={save.isPending} onClick={() => save.mutate()}>Assign to {picked.length || ''} member{picked.length === 1 ? '' : 's'}</Button>}>
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" /><input className="input pl-9" placeholder="Search members to add" value={q} onChange={(e) => find(e.target.value)} />
        {found.length > 0 && <div className="card absolute z-10 mt-1 w-full p-1 dark:bg-ink-900">{found.map((m) => <button key={m._id} onClick={() => { if (!picked.find((p) => p._id === m._id)) setPicked([...picked, m]); setFound([]); setQ(''); }} className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-ink-100 dark:hover:bg-white/5"><Avatar src={m.photo} name={m.name} size={26} />{m.name}</button>)}</div>}</div>
      <div className="mt-4 flex flex-wrap gap-2">{picked.map((m) => <span key={m._id} className="chip on">{m.name}<button onClick={() => setPicked(picked.filter((p) => p._id !== m._id))}>×</button></span>)}</div>
      <p className="mt-4 text-xs muted">This replaces any {kind} plan they currently have. Members see it in their app.</p>
    </Modal>
  );
}

const upd = (arr, i, patch) => arr.map((x, j) => (j === i ? { ...x, ...patch } : x));
function WorkoutBuilder({ v, set }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Input className="sm:col-span-2" label="Plan name" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />
        <Select label="Level" value={v.level} onChange={(e) => set({ ...v, level: e.target.value })} options={['beginner', 'intermediate', 'advanced']} />
        <Input label="Weeks" type="number" value={v.durationWeeks} onChange={(e) => set({ ...v, durationWeeks: Number(e.target.value) })} />
        <Input className="sm:col-span-2" label="Goal" value={v.goal || ''} onChange={(e) => set({ ...v, goal: e.target.value })} placeholder="Fat loss, muscle gain…" />
        <Input className="sm:col-span-2" label="Description" value={v.description || ''} onChange={(e) => set({ ...v, description: e.target.value })} />
      </div>
      {v.days.map((d, di) => (
        <div key={di} className="rounded-2xl border border-ink-200 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2">
            <input className="input h-9 flex-1 font-semibold" value={d.title} onChange={(e) => set({ ...v, days: upd(v.days, di, { title: e.target.value }) })} />
            <button className="btn-ghost btn-sm text-rose-500" onClick={() => set({ ...v, days: v.days.filter((_, j) => j !== di) })}><Trash2 className="h-4 w-4" /></button>
          </div>
          <div className="space-y-2">
            <div className="hidden grid-cols-12 gap-2 text-[11px] uppercase muted sm:grid"><span className="col-span-5">Exercise</span><span className="col-span-2">Sets</span><span className="col-span-2">Reps</span><span className="col-span-2">Rest</span></div>
            {d.exercises.map((ex, ei) => {
              const setEx = (patch) => set({ ...v, days: upd(v.days, di, { exercises: upd(d.exercises, ei, patch) }) });
              return (
                <div key={ei} className="grid grid-cols-12 gap-2">
                  <input className="input col-span-12 h-9 sm:col-span-5" placeholder="Bench press" value={ex.name} onChange={(e) => setEx({ name: e.target.value })} />
                  <input className="input col-span-3 h-9 sm:col-span-2" type="number" value={ex.sets} onChange={(e) => setEx({ sets: Number(e.target.value) })} />
                  <input className="input col-span-4 h-9 sm:col-span-2" value={ex.reps} onChange={(e) => setEx({ reps: e.target.value })} />
                  <input className="input col-span-4 h-9 sm:col-span-2" value={ex.rest} onChange={(e) => setEx({ rest: e.target.value })} />
                  <button className="col-span-1 text-ink-400 hover:text-rose-500" onClick={() => set({ ...v, days: upd(v.days, di, { exercises: d.exercises.filter((_, j) => j !== ei) }) })}>×</button>
                </div>
              );
            })}
          </div>
          <button className="mt-3 text-sm font-medium text-brand-700 dark:text-brand-400" onClick={() => set({ ...v, days: upd(v.days, di, { exercises: [...d.exercises, { name: '', sets: 3, reps: '10', rest: '60s' }] }) })}>+ Add exercise</button>
        </div>
      ))}
      <Button variant="secondary" icon={Plus} onClick={() => set({ ...v, days: [...v.days, { title: `Day ${v.days.length + 1}`, exercises: [{ name: '', sets: 3, reps: '10', rest: '60s' }] }] })}>Add day</Button>
    </div>
  );
}

function DietBuilder({ v, set }) {
  const tot = v.meals.flatMap((m) => m.items).reduce((s, i) => ({ c: s.c + (Number(i.calories) || 0), p: s.p + (Number(i.protein) || 0) }), { c: 0, p: 0 });
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Input className="sm:col-span-2" label="Plan name" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />
        <Select label="Preference" value={v.preference} onChange={(e) => set({ ...v, preference: e.target.value })} options={['veg', 'non_veg', 'eggetarian', 'vegan']} />
        <Input label="Goal" value={v.goal || ''} onChange={(e) => set({ ...v, goal: e.target.value })} />
        <Textarea className="sm:col-span-4" label="Notes for the member" value={v.description || ''} onChange={(e) => set({ ...v, description: e.target.value })} />
      </div>
      <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-medium">Total: {tot.c} kcal · {tot.p} g protein</p>
      {v.meals.map((m, mi) => (
        <div key={mi} className="rounded-2xl border border-ink-200 p-4 dark:border-white/10">
          <div className="mb-3 flex gap-2">
            <input type="time" className="input h-9 w-32" value={m.time} onChange={(e) => set({ ...v, meals: upd(v.meals, mi, { time: e.target.value }) })} />
            <input className="input h-9 flex-1 font-semibold" value={m.title} onChange={(e) => set({ ...v, meals: upd(v.meals, mi, { title: e.target.value }) })} />
            <button className="btn-ghost btn-sm text-rose-500" onClick={() => set({ ...v, meals: v.meals.filter((_, j) => j !== mi) })}><Trash2 className="h-4 w-4" /></button>
          </div>
          {m.items.map((it, ii) => {
            const setIt = (patch) => set({ ...v, meals: upd(v.meals, mi, { items: upd(m.items, ii, patch) }) });
            return (
              <div key={ii} className="mb-2 grid grid-cols-12 gap-2">
                <input className="input col-span-12 h-9 sm:col-span-5" placeholder="Food (e.g. Moong dal chilla)" value={it.food} onChange={(e) => setIt({ food: e.target.value })} />
                <input className="input col-span-4 h-9 sm:col-span-3" placeholder="Qty" value={it.quantity} onChange={(e) => setIt({ quantity: e.target.value })} />
                <input className="input col-span-3 h-9 sm:col-span-2" type="number" placeholder="kcal" value={it.calories} onChange={(e) => setIt({ calories: Number(e.target.value) })} />
                <input className="input col-span-4 h-9 sm:col-span-1 px-2" type="number" placeholder="P" value={it.protein} onChange={(e) => setIt({ protein: Number(e.target.value) })} />
                <button className="col-span-1 text-ink-400 hover:text-rose-500" onClick={() => set({ ...v, meals: upd(v.meals, mi, { items: m.items.filter((_, j) => j !== ii) }) })}>×</button>
              </div>
            );
          })}
          <button className="text-sm font-medium text-brand-700 dark:text-brand-400" onClick={() => set({ ...v, meals: upd(v.meals, mi, { items: [...m.items, { food: '', quantity: '', calories: 0, protein: 0 }] }) })}>+ Add food</button>
        </div>
      ))}
      <Button variant="secondary" icon={Plus} onClick={() => set({ ...v, meals: [...v.meals, { time: '13:00', title: 'Meal', items: [{ food: '', quantity: '', calories: 0, protein: 0 }] }] })}>Add meal</Button>
    </div>
  );
}

export const Workouts = () => <Library kind="workout" />;
export const Diets = () => <Library kind="diet" />;
