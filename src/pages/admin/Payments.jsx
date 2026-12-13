import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { downloadCsv, stamp, localDateTime } from '@/utils/csvExport'
import { StatCard } from '@/components/ui/stat-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { collectTargetFromDuesRow } from '@/lib/collectTarget'
import { ReceiptModal } from '@/components/admin/payments/ReceiptModal'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'
import { isAdminRole } from '@/lib/access'
import { fetchReceiptsPage, fetchPayments, fetchPendingDues } from '@/services/paymentService'
import { duesSummary, listReconciliationExceptions, resolveReconciliationException } from '@/services/financeService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { businessDate, addDays } from '@/lib/businessDate'
import { BUCKET_LABELS, HOLD_LABELS, EXCEPTION_LABELS, financeErrorMessage } from '@/lib/finance'
import { CreditCard, Plus, Search, AlertCircle, Receipt, FileText, Download, ShieldAlert, Clock } from 'lucide-react'

const BUCKET_BADGE = { overdue: 'rose', due_today: 'amber', future: 'sky', undated: 'muted' }
const STATUS_BADGE = { completed: 'emerald', partial: 'emerald', pending: 'amber', failed: 'rose', refunded: 'rose', partially_paid: 'amber' }
const STATUS_TEXT = {
  completed: 'Paid',
  partial: 'Part payment',
  pending: 'Pending (not counted)',
  failed: 'Failed (not counted)',
  refunded: 'Refunded (needs check)',
  partially_paid: 'Old status (needs check)'
}

function monthStart(day) {
  return `${day.slice(0, 7)}-01`
}

const PAYMENT_TABS = ['receipts', 'dues', 'exceptions']
const DUES_BUCKETS = ['actionable', 'overdue', 'due_today', 'future', 'undated', 'all']

export function Payments() {
  const { toast } = useToast()
  const { profile } = useAuth()
  const isAdmin = isAdminRole(profile?.role)
  const today = businessDate()

  // Tab and dues bucket live in the URL, e.g. /payments?tab=dues&bucket=overdue, so links open the exact list
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = PAYMENT_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'receipts'
  const bucket = DUES_BUCKETS.includes(searchParams.get('bucket')) ? searchParams.get('bucket') : 'actionable'
  const setActiveTab = (tab) => setSearchParams((prev) => {
    const next = new URLSearchParams(prev)
    next.set('tab', tab)
    if (tab !== 'dues') next.delete('bucket')
    return next
  }, { replace: true })
  const setBucket = (b) => setSearchParams((prev) => {
    const next = new URLSearchParams(prev)
    next.set('tab', 'dues')
    next.set('bucket', b)
    return next
  }, { replace: true })

  // Receipts
  const [from, setFrom] = useState(monthStart(today))
  const [to, setTo] = useState(today)
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [receipts, setReceipts] = useState([])
  const [receiptTotals, setReceiptTotals] = useState(null)
  const [receiptScope, setReceiptScope] = useState('all')
  const [nextCursor, setNextCursor] = useState(null)
  const [receiptsLoading, setReceiptsLoading] = useState(true)
  const [receiptsError, setReceiptsError] = useState(null)
  const [todayTotals, setTodayTotals] = useState(null)

  // Dues
  const [dues, setDues] = useState([])
  const [dueSearch, setDueSearch] = useState('')
  const dueMatches = dues.filter(r => [r.member_name, r.member_code, r.phone, r.plan_name]
    .some(v => String(v || '').toLowerCase().includes(dueSearch.trim().toLowerCase())))
  const [duesLoading, setDuesLoading] = useState(true)
  const [duesError, setDuesError] = useState(null)
  const [summary, setSummary] = useState(null)

  // Exceptions (owner/admin)
  const [exceptions, setExceptions] = useState([])
  const [exceptionsLoading, setExceptionsLoading] = useState(false)
  const [exceptionsError, setExceptionsError] = useState(null)

  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false)
  const [targetMemberForPayment, setTargetMemberForPayment] = useState(null)
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null)

  const receiptFilters = { from, to, search: search.trim() || null, method: methodFilter, status: statusFilter === 'all' ? null : statusFilter }

  // Ignore late responses after a filter change or a saved payment.
  const receiptsRequest = useRef(0)
  const duesRequest = useRef(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const loadReceipts = useCallback(async () => {
    const request = ++receiptsRequest.current
    setNextCursor(null)
    setLoadingMore(false)
    setReceiptTotals(null)
    setReceiptsLoading(true)
    setReceiptsError(null)
    try {
      const [page, todayPage] = await Promise.all([
        fetchReceiptsPage({ ...receiptFilters, limit: 50 }),
        fetchReceiptsPage({ from: today, to: today, limit: 1 })
      ])
      if (receiptsRequest.current !== request) return
      setReceipts(page.rows)
      setReceiptTotals(page.totals)
      setReceiptScope(page.scope)
      setNextCursor(page.next_cursor || null)
      setTodayTotals(todayPage.totals)
    } catch (err) {
      if (receiptsRequest.current !== request) return
      setTodayTotals(null)
      console.error('[Payments] receipts:', err)
      setReceipts([])
      setReceiptTotals(null)
      setReceiptsError(financeErrorMessage(err))
    } finally {
      if (receiptsRequest.current === request) setReceiptsLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, search, methodFilter, statusFilter, today])

  const loadMoreReceipts = async () => {
    if (!nextCursor || loadingMore) return
    const request = receiptsRequest.current
    setLoadingMore(true)
    try {
      const page = await fetchReceiptsPage({ ...receiptFilters, limit: 50, cursor: nextCursor })
      if (receiptsRequest.current !== request) return
      setReceipts((prev) => [...prev, ...page.rows])
      setNextCursor(page.next_cursor || null)
    } catch (err) {
      if (receiptsRequest.current === request) toast.error('Could not load more receipts', financeErrorMessage(err))
    } finally {
      if (receiptsRequest.current === request) setLoadingMore(false)
    }
  }

  const loadDues = useCallback(async () => {
    const request = ++duesRequest.current
    setDuesLoading(true)
    setDuesError(null)
    try {
      const [rows, sum] = await Promise.all([fetchPendingDues({ bucket }), duesSummary()])
      if (duesRequest.current !== request) return
      setDues(rows)
      setSummary(sum)
    } catch (err) {
      if (duesRequest.current !== request) return
      setSummary(null)
      console.error('[Payments] dues:', err)
      setDues([])
      setDuesError(financeErrorMessage(err))
    } finally {
      if (duesRequest.current === request) setDuesLoading(false)
    }
  }, [bucket])

  const loadExceptions = useCallback(async () => {
    if (!isAdmin) return
    setExceptionsLoading(true)
    setExceptionsError(null)
    try {
      setExceptions((await listReconciliationExceptions('open', 200)) || [])
    } catch (err) {
      setExceptions([])
      setExceptionsError(financeErrorMessage(err))
    } finally {
      setExceptionsLoading(false)
    }
  }, [isAdmin])

  useEffect(() => { loadReceipts() }, [loadReceipts])
  useEffect(() => { loadDues() }, [loadDues])
  useEffect(() => { loadExceptions() }, [loadExceptions])

  const reloadAll = () => {
    loadReceipts()
    loadDues()
    loadExceptions()
  }

  const handleResolve = async (row) => {
    const reason = window.prompt(`What did you check or fix for "${EXCEPTION_LABELS[row.kind] || row.kind}"?`)
    if (!reason || !reason.trim()) return
    try {
      await resolveReconciliationException(row.id, reason.trim())
      toast.success('Marked as checked', 'The note is kept in the audit log.')
      loadExceptions()
    } catch (err) {
      toast.error('Could not update', financeErrorMessage(err))
    }
  }

  const handleExport = async () => {
    try {
      if (activeTab === 'dues') {
        if (!dueMatches.length) return toast.error('Nothing to export', 'No dues match the current filters.')
        downloadCsv(`dues-${bucket}-${stamp()}`, dueMatches, [
          { label: 'Member code', value: r => r.member_code },
          { label: 'Member', value: r => r.member_name },
          { label: 'Plan', value: r => r.plan_name },
          { label: 'Instalment', value: r => r.ordinal },
          { label: 'Due date', value: r => r.due_date },
          { label: 'Amount (INR)', value: r => r.amount },
          { label: 'Still owed (INR)', value: r => r.remaining },
          { label: 'Status', value: r => BUCKET_LABELS[r.bucket] || r.bucket },
          { label: 'Hold', value: r => HOLD_LABELS[r.hold_reason] || r.hold_reason }
        ])
        toast.success('Export ready', `${dueMatches.length} instalments saved to a CSV file.`)
        return
      }
      const all = await fetchPayments(receiptFilters)
      if (all.length === 0) {
        toast.error('Nothing to export', 'No receipts match the current filters.')
        return
      }
      downloadCsv(`receipts-${from}-to-${to}-${stamp()}`, all, [
        { label: 'Paid on', value: (p) => localDateTime(p.paid_at) },
        { label: 'Business date', value: (p) => p.business_date },
        { label: 'Receipt no.', value: (p) => p.receipt_number },
        { label: 'Member code', value: (p) => p.member_code },
        { label: 'Member', value: (p) => p.member_name },
        { label: 'Plan', value: (p) => p.plan_name },
        { label: 'Amount (INR)', value: (p) => p.amount },
        { label: 'Counted as collected', value: (p) => (p.is_cash_in ? 'yes' : 'no') },
        { label: 'Method', value: (p) => p.payment_method },
        { label: 'Transaction ref', value: (p) => p.transaction_ref },
        { label: 'Status', value: (p) => p.status },
        { label: 'Recorded by', value: (p) => p.collector_name }
      ])
      toast.success('Export ready', `${all.length} receipts saved to a CSV file.`)
    } catch (err) {
      toast.error('Export failed', financeErrorMessage(err))
    }
  }

  const handleOpenRecordModal = (target = null) => {
    setTargetMemberForPayment(target) // { member, membershipId, instalmentId } or null
    setIsRecordModalOpen(true)
  }

  const excluded = receiptTotals?.excluded || {}
  const excludedCount = Number(excluded.pending || 0) + Number(excluded.failed || 0) +
    Number(excluded.refunded_needs_reconciliation || 0) + Number(excluded.partially_paid_needs_reconciliation || 0)

  const mainTabs = [
    { id: 'receipts', label: 'Receipts', count: receiptTotals ? Number(receiptTotals.filtered_rows) : undefined },
    { id: 'dues', label: 'Dues', count: dues.length },
    ...(isAdmin ? [{ id: 'exceptions', label: 'Review', count: exceptions.length }] : [])
  ]

  const receiptColumns = [
    {
      header: 'Receipt No.',
      accessorKey: 'receipt_number',
      render: (row) => (
        <span className="font-mono text-xs text-primary font-bold">{row.receipt_number || '—'}</span>
      )
    },
    {
      header: 'Member',
      accessorKey: 'member_name',
      render: (row) => (
        <div className="flex flex-col min-w-0">
          <span className="font-semibold text-foreground text-xs truncate">{row.member_name || 'Unknown member'}</span>
          <span className="text-[11px] text-muted-foreground">{row.member_code}</span>
        </div>
      )
    },
    {
      header: 'Plan',
      accessorKey: 'plan_name',
      render: (row) => <span className="text-xs text-foreground font-medium">{row.plan_name || 'Not linked'}</span>
    },
    {
      header: 'Amount',
      accessorKey: 'amount',
      render: (row) => (
        <span className={`text-xs font-bold font-mono ${row.is_cash_in ? 'text-emerald-400' : 'text-muted-foreground line-through'}`}>
          {formatCurrency(row.amount)}
        </span>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <Badge variant={STATUS_BADGE[row.status] || 'muted'} className="text-[10px] w-fit">{STATUS_TEXT[row.status] || row.status}</Badge>
          {row.exception && (
            <span className="text-[10px] text-amber-400">{EXCEPTION_LABELS[row.exception] || row.exception}</span>
          )}
        </div>
      )
    },
    {
      header: 'Method',
      accessorKey: 'payment_method',
      render: (row) => (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/50">
          {row.payment_method}
        </span>
      )
    },
    {
      header: 'Ref',
      accessorKey: 'transaction_ref',
      render: (row) => <span className="text-xs font-mono text-muted-foreground">{row.transaction_ref || '—'}</span>
    },
    {
      header: 'Recorded By',
      accessorKey: 'collector_name',
      render: (row) => (
        <span className="text-xs text-muted-foreground font-medium">
          {row.collector_name || row.receipt_snapshot?.recorded_by || '—'}
        </span>
      )
    },
    {
      header: 'Date',
      accessorKey: 'business_date',
      render: (row) => <span className="text-xs text-muted-foreground">{formatDate(row.business_date || row.paid_at)}</span>
    },
    {
      header: '',
      accessorKey: 'action',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSelectedReceiptPayment(row)}
          className="text-xs gap-1 h-7 border-primary/40 text-primary hover:bg-primary/10"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Receipt</span>
        </Button>
      )
    }
  ]

  const duesColumns = [
    {
      header: 'Member',
      accessorKey: 'member_name',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground text-xs">{row.member_name}</span>
          <span className="font-mono text-[11px] text-primary">{row.member_code}</span>
        </div>
      )
    },
    {
      header: 'Plan',
      accessorKey: 'plan_name',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-foreground">{row.plan_name}</span>
          <span className="text-[11px] text-muted-foreground">Instalment {row.ordinal}</span>
        </div>
      )
    },
    {
      header: 'Due',
      accessorKey: 'due_date',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-foreground">{row.due_date ? formatDate(row.due_date) : 'No date set'}</span>
          <Badge variant={BUCKET_BADGE[row.bucket] || 'muted'} className="text-[10px] w-fit">
            {BUCKET_LABELS[row.bucket] || row.bucket}
            {row.bucket === 'overdue' && row.age_days ? ` · ${row.age_days}d` : ''}
          </Badge>
        </div>
      )
    },
    {
      header: 'Still owed',
      accessorKey: 'remaining',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-xs font-extrabold text-amber-400 font-mono">{formatCurrency(row.remaining)}</span>
          {Number(row.remaining) !== Number(row.amount) && (
            <span className="text-[11px] text-muted-foreground">of {formatCurrency(row.amount)}</span>
          )}
        </div>
      )
    },
    {
      header: 'Follow-up',
      accessorKey: 'task_state',
      render: (row) => (
        <div className="flex flex-col text-[11px] text-muted-foreground">
          {row.hold_reason && <span className="text-sky-400">{HOLD_LABELS[row.hold_reason] || row.hold_reason}</span>}
          {row.last_outcome && <span>Last: {row.last_outcome.replace(/_/g, ' ')}</span>}
          {!row.hold_reason && !row.last_outcome && <span>Not contacted yet</span>}
        </div>
      )
    },
    {
      header: '',
      accessorKey: 'action',
      render: (row) => (
        <Button
          size="sm"
          onClick={() => handleOpenRecordModal(collectTargetFromDuesRow(row))}
          className="h-7 text-[11px] px-2.5 bg-primary hover:bg-primary/90"
        >
          Collect
        </Button>
      )
    }
  ]

  const exceptionColumns = [
    {
      header: 'What to check',
      accessorKey: 'kind',
      render: (row) => <span className="text-xs font-semibold text-foreground">{EXCEPTION_LABELS[row.kind] || row.kind}</span>
    },
    {
      header: 'Member',
      accessorKey: 'member_name',
      render: (row) => (
        <span className="text-xs text-foreground">
          {row.member_name || '—'} <span className="font-mono text-muted-foreground">{row.member_code}</span>
        </span>
      )
    },
    {
      header: 'Amount',
      accessorKey: 'amount',
      render: (row) => <span className="text-xs font-mono">{row.amount == null ? '—' : formatCurrency(row.amount)}</span>
    },
    {
      header: 'Found',
      accessorKey: 'created_at',
      render: (row) => <span className="text-xs text-muted-foreground">{formatDate(row.created_at)}</span>
    },
    {
      header: '',
      accessorKey: 'action',
      render: (row) => (
        <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => handleResolve(row)}>
          Mark checked
        </Button>
      )
    }
  ]

  const errorBanner = (msg, retry) => (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
      <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4" />{msg}</span>
      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={retry}>Try again</Button>
    </div>
  )

  return (
    <div className="space-y-3 sm:space-y-6 money-desk">
      <PageHeader
        title="Payments & Dues"
        description="Record collections, check balances and issue receipts."
        actions={
          <div className="flex items-center gap-2">
            {activeTab !== 'exceptions' && <Button size="sm" variant="outline" onClick={handleExport}
              disabled={activeTab === 'dues' ? duesLoading || !!duesError : receiptsLoading || !!receiptsError} className="gap-1.5">
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>}
            <Button size="sm" onClick={() => handleOpenRecordModal(null)} className="gap-1.5 shadow-sm">
              <Plus className="w-4 h-4" />
              <span>Record Payment</span>
            </Button>
          </div>
        }
      />

      <div className="desk-stats grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-4">
        <StatCard
          title={receiptScope === 'own_today' ? 'You Collected Today' : "Today's Collections"}
          value={todayTotals ? formatCurrency(todayTotals.gross_in_range) : '—'}
          subtext={todayTotals ? `${todayTotals.receipts_in_range} ${Number(todayTotals.receipts_in_range) === 1 ? 'receipt' : 'receipts'} · ${formatDate(today)}` : (receiptsLoading || duesLoading ? 'Loading…' : 'Unavailable')}
          icon={CreditCard}
        />
        <StatCard
          title="Collected In Range"
          value={receiptTotals ? formatCurrency(receiptTotals.gross_in_range) : '—'}
          subtext={receiptScope === 'own_today' ? 'Your receipts today only' : `${formatDate(from)} to ${formatDate(to)}`}
          icon={Receipt}
        />
        <StatCard
          title="Due Now"
          value={summary ? formatCurrency(summary.actionable?.amount) : '—'}
          subtext={summary ? `${summary.actionable?.people || 0} ${Number(summary.actionable?.people) === 1 ? 'person' : 'people'} · overdue or due today` : (receiptsLoading || duesLoading ? 'Loading…' : 'Unavailable')}
          icon={Clock}
          onClick={() => setBucket('actionable')}
        />
        <StatCard
          title="Owed In Total"
          value={summary ? formatCurrency(summary.outstanding?.amount) : '—'}
          subtext={summary ? `${summary.outstanding?.instalments || 0} ${Number(summary.outstanding?.instalments) === 1 ? 'instalment' : 'instalments'}, incl. not yet due` : (receiptsLoading || duesLoading ? 'Loading…' : 'Unavailable')}
          icon={AlertCircle}
          onClick={() => setBucket('all')}
        />
      </div>

      <div className="space-y-4">
        <Tabs tabs={mainTabs} activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'receipts' && (
          <div className="space-y-3">
            <div className="receipt-filters flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card shadow-sm">
              <div className="relative w-full xl:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  aria-label="Search receipts by member, code or reference" placeholder="Search receipts"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 text-xs"
                />
              </div>
              <div className="receipt-range">
                <label>From<Input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="text-xs w-full" disabled={receiptScope === 'own_today'} /></label>
                <label>To<Input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} className="text-xs w-full" disabled={receiptScope === 'own_today'} /></label>
                <Button size="sm" variant="ghost" className="h-8 text-[11px]" onClick={() => { setFrom(addDays(today, -6)); setTo(today) }} disabled={receiptScope === 'own_today'}>Last 7 days</Button>
                <Select aria-label="Payment method" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="text-xs">
                  <option value="all">All methods</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank transfer</option>
                </Select>
                <Select aria-label="Receipt status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
                  <option value="all">All statuses</option>
                  <option value="completed">Paid</option>
                  <option value="partial">Part payment</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </Select>
              </div>
            </div>

            {receiptScope === 'own_today' && (
              <p className="text-xs text-muted-foreground">Desk staff see the receipts they recorded today. The owner sees every receipt.</p>
            )}
            {receiptsError && errorBanner(receiptsError, loadReceipts)}
            {receiptTotals && !receiptsError && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground px-1">
                <span>Matching receipts: <b className="text-foreground">{receiptTotals.filtered_rows}</b></span>
                <span>Collected (paid + part payments): <b className="text-emerald-400">{formatCurrency(receiptTotals.filtered_subtotal)}</b></span>
                {excludedCount > 0 && (
                  <span className="text-amber-400">
                    {excludedCount} not counted (pending, failed or old refunded/part-paid rows)
                  </span>
                )}
              </div>
            )}

            <DataTable mobileCards
              columns={receiptColumns}
              data={receipts}
              isLoading={receiptsLoading}
              emptyTitle={receiptsError ? 'Receipts could not be loaded' : 'No receipts in this range'}
              emptyDescription="Receipts are created when a payment is recorded."
            />
            {nextCursor && (
              <div className="flex justify-center">
                <Button size="sm" variant="outline" isLoading={loadingMore} onClick={loadMoreReceipts}>Load more receipts</Button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'dues' && (
          <div className="space-y-3">
            <div className="grid gap-3">
              <Input placeholder="Find a member or plan" value={dueSearch} onChange={e => setDueSearch(e.target.value)} aria-label="Search dues" />
              <Select className="sm:hidden w-full" value={bucket} onChange={e => setBucket(e.target.value)} aria-label="Dues filter">
                {DUES_BUCKETS.map(b => (
                  <option key={b} value={b}>
                    {b === 'actionable' ? 'Due now' : b === 'all' ? 'All owed' : (BUCKET_LABELS[b] || b)}
                    {summary && ` · ${formatCurrency(summary[b === 'all' ? 'outstanding' : b]?.amount)}`}
                  </option>
                ))}
              </Select>
            </div>
            <div className="hidden sm:flex flex-wrap items-center gap-2">
              {DUES_BUCKETS.map((b) => (
                <Button
                  key={b}
                  size="sm"
                  variant={bucket === b ? 'default' : 'outline'}
                  className="h-7 text-[11px]"
                  onClick={() => setBucket(b)}
                >
                  {b === 'actionable' ? 'Due now' : b === 'all' ? 'All owed' : (BUCKET_LABELS[b] || b)}
                  {summary?.[b === 'all' ? 'outstanding' : b] && (
                    <span className="ml-1 opacity-70">· {formatCurrency(summary[b === 'all' ? 'outstanding' : b].amount)}</span>
                  )}
                </Button>
              ))}
            </div>
            {bucket === 'actionable' && summary?.on_hold?.instalments > 0 && (
              <p className="text-xs text-muted-foreground">
                {summary.on_hold.instalments} more due instalments are on hold (snoozed, promised date, opted out or suspended) and are left out here.
              </p>
            )}
            {duesError && errorBanner(duesError, loadDues)}
            <DataTable mobileCards
              columns={duesColumns}
              data={dueMatches}
              isLoading={duesLoading}
              emptyTitle={duesError ? 'Dues could not be loaded' : dueSearch ? 'No matching dues' : 'Nothing owed in this list'}
              emptyDescription="Instalments appear here once a membership has a balance."
            />
          </div>
        )}

        {activeTab === 'exceptions' && isAdmin && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Old or unusual records the system did not guess about. Each one stays out of the totals until you check it.
            </p>
            {exceptionsError && errorBanner(exceptionsError, loadExceptions)}
            <DataTable mobileCards
              columns={exceptionColumns}
              data={exceptions}
              isLoading={exceptionsLoading}
              emptyTitle="Nothing to check"
              emptyDescription="Records that need a human decision will appear here."
            />
          </div>
        )}
      </div>

      {isRecordModalOpen && (
        <RecordPaymentModal
          isOpen={isRecordModalOpen}
          onClose={() => {
            setIsRecordModalOpen(false)
            setTargetMemberForPayment(null)
          }}
          member={targetMemberForPayment?.member || null}
          membershipId={targetMemberForPayment?.membershipId || null}
          instalmentId={targetMemberForPayment?.instalmentId || null}
          onSuccess={reloadAll}
        />
      )}

      {selectedReceiptPayment && (
        <ReceiptModal
          isOpen={!!selectedReceiptPayment}
          onClose={() => setSelectedReceiptPayment(null)}
          payment={selectedReceiptPayment}
        />
      )}
    </div>
  )
}
