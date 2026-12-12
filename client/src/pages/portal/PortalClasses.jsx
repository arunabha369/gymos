import { useState } from 'react';
import { Clock, Users, MapPin } from 'lucide-react';
import { useApi, useAction } from '../../lib/hooks';
import api from '../../lib/api';
import { Spinner, Button, Badge, Empty } from '../../components/ui';
import { dayjs, t12, title } from '../../lib/format';

export default function PortalClasses() {
  const [day, setDay] = useState(dayjs().format('YYYY-MM-DD'));
  const { data, isLoading } = useApi(['schedule', 'portal'], `/classes/schedule?start=${dayjs().format('YYYY-MM-DD')}&days=7`);
  const inv = ['schedule', 'portal'];
  const book = useAction((s) => api.post(`/classes/${s._id}/book`, { date: s.date }), { success: (b) => (b.status === 'waitlist' ? "Class is full, you're on the waitlist" : 'Booked! See you there 💪'), invalidate: inv });
  const cancel = useAction((id) => api.post(`/classes/bookings/${id}/cancel`), { success: 'Booking cancelled', invalidate: inv });
  const days = Array.from({ length: 7 }, (_, i) => dayjs().add(i, 'day'));
  const list = (data?.sessions || []).filter((s) => s.date === day);
  const now = dayjs();
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Book a class</h1>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">{days.map((d) => { const k = d.format('YYYY-MM-DD'); return <button key={k} onClick={() => setDay(k)} className={`flex w-14 shrink-0 flex-col items-center rounded-2xl py-2.5 transition ${day === k ? 'bg-ink-900 text-white dark:bg-brand-400 dark:text-ink-950' : 'bg-ink-100 dark:bg-white/5'}`}><span className="text-[11px] uppercase opacity-70">{d.format('ddd')}</span><span className="font-display text-lg font-bold">{d.format('D')}</span></button>; })}</div>
      {isLoading ? <Spinner /> : list.length === 0 ? <Empty title="No classes on this day" /> : (
        <div className="space-y-3">
          {list.map((s) => {
            const past = dayjs(`${s.date}T${s.startTime}`).isBefore(now);
            return (
              <div key={s._id} className="card flex items-center gap-4 p-4">
                <div className="w-16 text-center"><p className="font-display text-lg font-bold">{t12(s.startTime).split(' ')[0]}</p><p className="text-xs muted">{t12(s.startTime).split(' ')[1]}</p></div>
                <span className="h-12 w-1 rounded-full" style={{ background: s.color }} />
                <div className="flex-1">
                  <p className="font-semibold">{s.name}</p>
                  <p className="flex flex-wrap gap-x-3 text-xs muted"><span>{s.trainer?.name}</span><span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{s.durationMin} min</span>{s.room && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{s.room}</span>}<span>{title(s.level)}</span></p>
                  <p className={`mt-1 inline-flex items-center gap-1 text-xs ${s.spotsLeft === 0 ? 'text-rose-500' : s.spotsLeft <= 3 ? 'text-amber-600' : 'muted'}`}><Users className="h-3 w-3" />{s.spotsLeft === 0 ? `Full${s.waitlist ? ` · ${s.waitlist} waiting` : ''}` : `${s.spotsLeft} spots left`}</p>
                </div>
                {s.myBooking ? <div className="flex flex-col items-end gap-1"><Badge status={s.myBooking.status} />{!past && <button className="text-xs text-rose-500" onClick={() => cancel.mutate(s.myBooking._id)}>Cancel</button>}</div>
                  : !past && <Button size="sm" variant={s.spotsLeft === 0 ? 'secondary' : 'primary'} loading={book.isPending && book.variables?._id === s._id} onClick={() => book.mutate(s)}>{s.spotsLeft === 0 ? 'Join waitlist' : 'Book'}</Button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
