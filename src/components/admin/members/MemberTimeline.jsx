import React, { useMemo, useState } from 'react'
import { History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'
import { buildMemberTimeline } from '@/lib/memberTimeline'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'money', label: 'Money', kinds: ['payment', 'due'] },
  { id: 'contact', label: 'Calls and notes', kinds: ['contact'] },
  { id: 'membership', label: 'Memberships', kinds: ['join', 'membership', 'renewal', 'freeze'] },
  { id: 'visit', label: 'Visits', kinds: ['visit'] }
]

const TONE_DOT = {
  positive: 'bg-emerald-400',
  negative: 'bg-rose-400',
  attention: 'bg-amber-400',
  muted: 'bg-muted-foreground/40'
}

/** One ordered history for a member. Money, dues and contacts only for roles that may see them. */
export function MemberTimeline({ member, contracts = [], contacts = [], contactsError = null, includeMoney, today }) {
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(15)
  const all = useMemo(() => buildMemberTimeline({
    member,
    memberships: member?.memberships || [],
    payments: member?.payments || [],
    attendance: member?.attendance_logs || [],
    contracts,
    contacts,
    includeMoney,
    today
  }), [member, contracts, contacts, includeMoney, today])

  const kinds = FILTERS.find((f) => f.id === filter)?.kinds
  const rows = kinds ? all.filter((e) => kinds.includes(e.kind)) : all
  const filters = includeMoney ? FILTERS : FILTERS.filter((f) => !['money', 'contact'].includes(f.id))

  return (
    <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
      <div className="flex items-center justify-between border-b border-border/40 pb-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
          <History className="w-4 h-4 text-primary" />
          Member Timeline
        </h3>
        <span className="text-xs text-muted-foreground font-medium">{rows.length} {rows.length === 1 ? 'event' : 'events'}</span>
      </div>

      {member?.attendanceUnavailable && <p role="alert" className="text-sm">Visit history could not be loaded.</p>}
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Button key={f.id} size="sm" variant={filter === f.id ? 'default' : 'outline'} className="h-7 text-[11px]"
            onClick={() => { setFilter(f.id); setLimit(15) }}>
            {f.label}
          </Button>
        ))}
      </div>

      {contactsError && (
        <p className="text-[11px] text-amber-400">Calls and notes could not be loaded, so they are missing below.</p>
      )}

      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground italic py-2">Nothing recorded yet.</p>
      ) : (
        <ol className="relative border-l border-border/60 ml-1.5 space-y-3">
          {rows.slice(0, limit).map((e) => (
            <li key={e.id} className="ml-4">
              <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${TONE_DOT[e.tone] || 'bg-primary'}`} />
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-xs font-semibold text-foreground">{e.title}</p>
                <time className="text-[11px] text-muted-foreground">{formatDate(e.date)}</time>
              </div>
              {e.detail && <p className="text-[11px] text-muted-foreground">{e.detail}</p>}
            </li>
          ))}
        </ol>
      )}

      {rows.length > limit && (
        <Button size="sm" variant="outline" className="h-7 text-[11px] w-full" onClick={() => setLimit((n) => n + 30)}>
          Show older ({rows.length - limit} more)
        </Button>
      )}
    </div>
  )
}
