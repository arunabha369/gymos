import React, { useCallback, useEffect, useRef, useState } from 'react'
import { renewalScope } from '@/lib/reporting'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { collectTargetFromDuesRow } from '@/lib/collectTarget'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { ReminderPreviewDialog } from '@/components/admin/followups/ReminderPreviewDialog'
import { fetchPendingDues } from '@/services/paymentService'
import { duesSummary, listRenewals } from '@/services/financeService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { BUCKET_LABELS, HOLD_LABELS, financeErrorMessage } from '@/lib/finance'
import { AlertCircle, Clock, PhoneCall, RefreshCw, Search, CalendarClock } from 'lucide-react'

const BUCKET_BADGE = { overdue: 'rose', due_today: 'amber', future: 'sky', undated: 'muted' }

/**
 * Today's work queue for the desk: instalments due now and memberships ending without a
 * renewal. Every number here comes from the database; nothing is sent automatically.
 */
export function FollowUps() {
  const [params, setParams] = useSearchParams()
  const tab = ['dues', 'followup', 'renewals'].includes(params.get('tab')) ? params.get('tab') : 'dues'
  const scope = ['expiring', 'lapsed'].includes(params.get('scope')) ? params.get('scope') : 'all'
  const [search, setSearch] = useState('')
  const request = useRef(0)
  const setTab = (id, filter = scope) => {
    const next = new URLSearchParams(params)
    next.set('tab', id)
    if (id === 'renewals') next.set('scope', filter)
    else next.delete('scope')
    setParams(next)
  }
  const [dueRows, setDueRows] = useState([])
  const [followupRows, setFollowupRows] = useState([])
  const [renewalRows, setRenewalRows] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [preview, setPreview] = useState(null) // { kind, subjectId, title }
  const [collectFor, setCollectFor] = useState(null)
  const [renewFor, setRenewFor] = useState(null)

  const load = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    setError(null)
    try {
      const term = search.trim() || null
      const [due, follow, ren, sum] = await Promise.all([
        fetchPendingDues({ bucket: 'actionable', search: term }),
        fetchPendingDues({ bucket: 'followup', search: term }),
        listRenewals({ days: 7, lapsedDays: 7 }),
        duesSummary()
      ])
      if (id !== request.current) return
      setDueRows(due)
      setFollowupRows(follow.filter((r) => r.hold_reason))
      const renewals = ren.rows || []
      setRenewalRows(term
        ? renewals.filter((r) => `${r.member_name} ${r.member_code} ${r.phone || ''}`.toLowerCase().includes(term.toLowerCase()))
        : renewals)
      setSummary(sum)
    } catch (err) {
      console.error('[FollowUps] load:', err)
      if (id === request.current) setError(financeErrorMessage(err))
    } finally {
      if (id === request.current) setLoading(false)
    }
  }, [search])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => { clearTimeout(t); request.current++ }
  }, [load])

  const lastContact = (row) => (
    row.last_contact_at
      ? <span>{(row.last_outcome || '').replace(/_/g, ' ')} · {formatDate(row.last_contact_at)}</span>
      : <span>Not contacted yet</span>
  )

  const duesColumns = [
    {
      header: 'Member',
      accessorKey: 'member_name',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-foreground">{r.member_name}</span>
          <span className="text-[11px] font-mono text-primary">{r.member_code}</span>
        </div>
      )
    },
    {
      header: 'Owes',
      accessorKey: 'remaining',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-xs font-extrabold font-mono text-amber-400">{formatCurrency(r.remaining)}</span>
          <span className="text-[11px] text-muted-foreground">{r.plan_name} · instalment {r.ordinal}</span>
        </div>
      )
    },
    {
      header: 'Due',
      accessorKey: 'due_date',
      render: (r) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs">{r.due_date ? formatDate(r.due_date) : 'No date'}</span>
          <Badge variant={BUCKET_BADGE[r.bucket] || 'muted'} className="text-[10px] w-fit">
            {BUCKET_LABELS[r.bucket] || r.bucket}{r.bucket === 'overdue' ? ` · ${r.age_days}d` : ''}
          </Badge>
        </div>
      )
    },
    {
      header: 'Last contact',
      accessorKey: 'last_contact_at',
      render: (r) => (
        <div className="flex flex-col text-[11px] text-muted-foreground">
          {lastContact(r)}
          {r.hold_reason && <span className="text-sky-400">{HOLD_LABELS[r.hold_reason] || r.hold_reason}{r.promise_date ? ` · ${formatDate(r.promise_date)}` : ''}</span>}
          {r.next_action && <span>Next: {r.next_action}</span>}
        </div>
      )
    },
    {
      header: '',
      accessorKey: 'action',
      render: (r) => (
        <div className="flex gap-1.5 justify-end">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => setPreview({ kind: 'dues', subjectId: r.instalment_id, title: `Remind ${r.member_name}` })}
          >
            Remind
          </Button>
          <Button
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => setCollectFor(collectTargetFromDuesRow(r))}
          >
            Collect
          </Button>
        </div>
      )
    }
  ]

  const renewalColumns = [
    {
      header: 'Member',
      accessorKey: 'member_name',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-foreground">{r.member_name}</span>
          <span className="text-[11px] font-mono text-primary">{r.member_code}</span>
        </div>
      )
    },
    {
      header: 'Plan ends',
      accessorKey: 'end_date',
      render: (r) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs">{r.plan_name} · {formatDate(r.end_date)}</span>
          <Badge variant={r.state === 'lapsed' ? 'rose' : r.days_left <= 1 ? 'amber' : 'sky'} className="text-[10px] w-fit">
            {r.state === 'lapsed' ? `Ended ${Math.abs(r.days_left)}d ago` : r.days_left === 0 ? 'Ends today' : r.days_left === 1 ? '1 day left' : `${r.days_left} days left`}
          </Badge>
        </div>
      )
    },
    {
      header: 'Still owed',
      accessorKey: 'outstanding',
      render: (r) => (
        <span className={`text-xs font-mono ${Number(r.outstanding) > 0 ? 'text-amber-400 font-bold' : 'text-muted-foreground'}`}>
          {Number(r.outstanding) > 0 ? formatCurrency(r.outstanding) : 'Nothing'}
        </span>
      )
    },
    {
      header: 'Last contact',
      accessorKey: 'last_contact_at',
      render: (r) => <div className="flex flex-col text-[11px] text-muted-foreground">{lastContact(r)}</div>
    },
    {
      header: '',
      accessorKey: 'action',
      render: (r) => (
        <div className="flex gap-1.5 justify-end">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => setPreview({ kind: 'renewal', subjectId: r.membership_id, title: `Renewal reminder for ${r.member_name}` })}
          >
            Remind
          </Button>
          <Button
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => setRenewFor({
              id: r.membership_id,
              member_id: r.member_id,
              plan_id: r.plan_id,
              start_date: r.start_date,
              end_date: r.end_date,
              status: 'active',
              members: { id: r.member_id, full_name: r.member_name, member_code: r.member_code, phone: r.phone },
              membership_plans: { id: r.plan_id, name: r.plan_name }
            })}
          >
            Renew
          </Button>
        </div>
      )
    }
  ]

  const renewals = renewalScope(renewalRows, scope)
  const tabs = [
    { id: 'dues', label: 'Due now', count: dueRows.length },
    { id: 'followup', label: 'On hold', count: followupRows.length },
    { id: 'renewals', label: 'Renewals', count: renewals.length }
  ]

  return (
    <div className="space-y-3 sm:space-y-6 money-desk">
      <PageHeader
        title="Follow-ups"
        description="Who to call or message today. Opening a chat never sends anything by itself."
        actions={
          <Button size="sm" variant="outline" onClick={load} className="gap-1.5">
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        }
      />

      <div className="desk-stats grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard
          title="Due Now"
          value={summary ? formatCurrency(summary.actionable?.amount) : '—'}
          subtext={summary ? `${summary.actionable?.people || 0} people, overdue or due today` : ' '}
          icon={AlertCircle}
          onClick={() => setTab('dues')}
        />
        <StatCard
          title="Overdue"
          value={summary ? formatCurrency(summary.overdue?.amount) : '—'}
          subtext={summary ? `${summary.overdue?.people || 0} people` : ' '}
          icon={Clock}
        />
        <StatCard
          title="Expiring in 7 days"
          value={renewalRows.filter((r) => r.state === 'expiring').length}
          subtext={`${renewalRows.filter((r) => r.state === 'lapsed').length} ended in the last 7 days`}
          icon={CalendarClock}
          onClick={() => setTab('renewals', 'expiring')}
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs tabs={tabs} activeTab={tab} onChange={setTab} />
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input aria-label="Search by name, code or phone" placeholder="Name, code or phone" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 text-xs" />
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</span>
          <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={load}>Try again</Button>
        </div>
      )}

      {tab === 'dues' && (
        <>
          {summary?.on_hold?.instalments > 0 && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <PhoneCall className="size-4 shrink-0" />
              {summary.on_hold.instalments} due instalments are on hold (promised, snoozed or waiting for a payment check) and are in the next tab.
            </p>
          )}
          <DataTable mobileCards columns={duesColumns} data={dueRows} isLoading={loading} emptyTitle="No one to follow up" emptyDescription="Nothing is overdue or due today." />
        </>
      )}
      {tab === 'followup' && (
        <DataTable mobileCards columns={duesColumns} data={followupRows} isLoading={loading} emptyTitle="Nothing on hold" emptyDescription="Promised dates, snoozes and instalments waiting for a payment check appear here." />
      )}
      {tab === 'renewals' && (
        <div className="space-y-3">
          <Tabs activeTab={scope} onChange={id => setTab('renewals', id)} tabs={[
            { id: 'expiring', label: 'Expiring' },
            { id: 'lapsed', label: 'Lapsed' },
            { id: 'all', label: 'All' }
          ]} />
          <DataTable mobileCards columns={renewalColumns} data={renewals} isLoading={loading} emptyTitle="No renewals to chase" emptyDescription="No results for this view. Try another filter." />
        </div>
      )}

      <ReminderPreviewDialog
        isOpen={!!preview}
        onClose={() => setPreview(null)}
        kind={preview?.kind}
        subjectId={preview?.subjectId}
        title={preview?.title}
        onLogged={load}
      />

      {collectFor && (
        <RecordPaymentModal
        isOpen={!!collectFor}
        onClose={() => setCollectFor(null)}
        member={collectFor?.member || null}
        membershipId={collectFor?.membershipId || null}
        instalmentId={collectFor?.instalmentId || null}
        onSuccess={load}
      />
      )}
      {renewFor && (
        <RenewMembershipModal
          isOpen={!!renewFor}
          onClose={() => setRenewFor(null)}
          member={renewFor.members}
          currentMembership={renewFor}
          onSuccess={load}
        />
      )}
    </div>
  )
}
