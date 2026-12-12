import React, { useState, useEffect, useCallback } from 'react'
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
import { ReceiptModal } from '@/components/admin/payments/ReceiptModal'
import { useToast } from '@/hooks/useToast'
import { fetchPayments, fetchPendingDues } from '@/services/paymentService'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  CreditCard,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Receipt,
  FileText,
  Download
} from 'lucide-react'

export function Payments() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState([])
  const [pendingDuesList, setPendingDuesList] = useState([])
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [activeTab, setActiveTab] = useState('ledger')

  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false)
  const [targetMemberForPayment, setTargetMemberForPayment] = useState(null)

  // Receipt Modal State
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null)

  const loadPayments = useCallback(async () => {
    setLoading(true)
    try {
      const [list, dues] = await Promise.all([
        fetchPayments({
          search,
          method: methodFilter,
          status: statusFilter
        }),
        fetchPendingDues()
      ])

      setPayments(list || [])
      setPendingDuesList(dues || [])
    } catch (err) {
      console.error('[Payments] Load error:', err)
      toast.error('Error', 'Could not load payment ledger from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [search, methodFilter, statusFilter])

  useEffect(() => {
    loadPayments()
  }, [loadPayments])

  const handleExport = () => {
    if (payments.length === 0) {
      toast.error('Nothing to export', 'No payments match the current filters.')
      return
    }
    downloadCsv(`payments-${stamp()}`, payments, [
      { label: 'Paid on', value: (p) => localDateTime(p.paid_at) },
      { label: 'Receipt no.', value: (p) => p.receipt_number },
      { label: 'Member code', value: (p) => p.members?.member_code },
      { label: 'Member', value: (p) => p.members?.full_name },
      { label: 'Phone', value: (p) => p.members?.phone },
      { label: 'Plan', value: (p) => p.memberships?.membership_plans?.name },
      { label: 'Amount (INR)', value: (p) => p.amount },
      { label: 'Method', value: (p) => p.payment_method },
      { label: 'Transaction ref', value: (p) => p.transaction_ref },
      { label: 'Status', value: (p) => p.status },
      { label: 'Notes', value: (p) => p.notes }
    ])
    toast.success('Export ready', `${payments.length} payments saved to a CSV file.`)
  }

  const handleOpenRecordModal = (member = null) => {
    setTargetMemberForPayment(member)
    setIsRecordModalOpen(true)
  }

  // 1. Operational Reconciliation Metrics derived directly from payment ledger
  const todayStr = new Date().toISOString().split('T')[0]
  const currentMonthStr = new Date().toISOString().slice(0, 7) // YYYY-MM

  const todaysCollections = payments.reduce((sum, p) => {
    const paidDateStr = (p.paid_at || p.created_at || '').split('T')[0]
    return paidDateStr === todayStr ? sum + (Number(p.amount) || 0) : sum
  }, 0)

  const thisMonthCollections = payments.reduce((sum, p) => {
    const paidMonthStr = (p.paid_at || p.created_at || '').slice(0, 7)
    return paidMonthStr === currentMonthStr ? sum + (Number(p.amount) || 0) : sum
  }, 0)

  const totalCollections = payments.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)

  const pendingDuesTotal = pendingDuesList.reduce(
    (acc, curr) => acc + (Number(curr.dueAmount) || 0),
    0
  )

  const mainTabs = [
    { id: 'contracts', label: 'Membership Subscriptions' },
    { id: 'ledger', label: 'Transaction Ledger' },
    { id: 'dues', label: 'Pending Dues', count: pendingDuesList.length }
  ]

  // Group payments by membership contract for the Contracts view
  const contractLedgerGroups = (() => {
    const map = new Map()

    payments.forEach((p) => {
      const msId = p.membership_id || p.memberships?.id
      const memberObj = p.members
      const msObj = p.memberships
      const key = msId || `unlinked-${p.member_id}-${p.id}`

      if (!map.has(key)) {
        const contractAmount = Number(msObj?.price_paid || msObj?.membership_plans?.price || p.amount || 0)
        map.set(key, {
          contractId: msId,
          member: memberObj,
          membership: msObj,
          planName: msObj?.membership_plans?.name || 'Subscription Contract',
          contractAmount,
          payments: []
        })
      }

      map.get(key).payments.push(p)
    })

    // Also ensure contracts from pendingDuesList are present if no payments recorded yet
    pendingDuesList.forEach((due) => {
      const key = due.membershipId
      if (key && !map.has(key)) {
        map.set(key, {
          contractId: due.membershipId,
          member: due.member,
          membership: due.membership,
          planName: due.planName,
          contractAmount: due.totalPrice,
          payments: []
        })
      }
    })

    return Array.from(map.values()).map((group) => {
      const totalPaid = group.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
      const outstanding = Math.max(0, group.contractAmount - totalPaid)
      const isPaidInFull = outstanding === 0 && group.contractAmount > 0

      // Find last payment timestamp
      const sortedPayments = [...group.payments].sort((a, b) => new Date(b.paid_at || b.created_at) - new Date(a.paid_at || a.created_at))
      const lastPaymentDate = sortedPayments.length > 0 ? (sortedPayments[0].paid_at || sortedPayments[0].created_at) : null

      return {
        ...group,
        totalPaid,
        outstanding,
        isPaidInFull,
        lastPaymentDate,
        financialStatus: isPaidInFull ? 'paid' : (totalPaid > 0 ? 'partially_paid' : 'unpaid')
      }
    })
  })()

  const paidInFullCount = contractLedgerGroups.filter((g) => g.isPaidInFull).length
  const partialPaymentsCount = contractLedgerGroups.filter((g) => !g.isPaidInFull && g.totalPaid > 0 && g.outstanding > 0).length

  const ledgerColumns = [
    {
      header: 'Receipt No.',
      accessorKey: 'receipt_number',
      render: (row) => (
        <span className="font-mono text-xs text-primary font-bold">
          {row.receipt_number || `GYM-RCP-${row.id?.substring(0, 8).toUpperCase()}`}
        </span>
      )
    },
    {
      header: 'Member',
      accessorKey: 'members',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-xs shrink-0 border border-primary/30">
            {row.members?.full_name?.charAt(0) || 'M'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-foreground text-xs truncate">{row.members?.full_name}</span>
            <span className="text-[11px] text-muted-foreground">{row.members?.member_code}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Membership Plan',
      accessorKey: 'memberships',
      render: (row) => (
        <span className="text-xs text-foreground font-medium">
          {row.memberships?.membership_plans?.name || 'Subscription Contract'}
        </span>
      )
    },
    {
      header: 'Amount Paid',
      accessorKey: 'amount',
      render: (row) => (
        <span className="text-xs font-bold text-emerald-400 font-mono">
          {formatCurrency(row.amount)}
        </span>
      )
    },
    {
      header: 'Payment Method',
      accessorKey: 'payment_method',
      render: (row) => (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/50">
          {row.payment_method}
        </span>
      )
    },
    {
      header: 'Transaction Ref',
      accessorKey: 'transaction_ref',
      render: (row) => (
        <span className="text-xs font-mono text-muted-foreground">
          {row.transaction_ref || '—'}
        </span>
      )
    },
    {
      header: 'Recorded By',
      accessorKey: 'recorded_by',
      render: (row) => (
        <span className="text-xs text-muted-foreground font-medium">
          {row.receipt_snapshot?.recorded_by || row.recorded_by || 'Staff Admin'}
        </span>
      )
    },
    {
      header: 'Paid Date',
      accessorKey: 'paid_at',
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.paid_at)}
        </span>
      )
    },
    {
      header: 'Receipt Action',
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
      header: 'Member Code',
      accessorKey: 'member_code',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-primary">
          {row.member?.member_code}
        </span>
      )
    },
    {
      header: 'Name',
      accessorKey: 'full_name',
      render: (row) => (
        <span className="font-semibold text-foreground text-xs">{row.member?.full_name}</span>
      )
    },
    {
      header: 'Plan',
      accessorKey: 'planName',
      render: (row) => (
        <span className="text-xs font-medium text-foreground">{row.planName}</span>
      )
    },
    {
      header: 'Contract Total',
      accessorKey: 'totalPrice',
      render: (row) => (
        <span className="text-xs font-semibold text-foreground">{formatCurrency(row.totalPrice)}</span>
      )
    },
    {
      header: 'Paid Amount',
      accessorKey: 'paidAmount',
      render: (row) => (
        <span className="text-xs font-semibold text-emerald-400">{formatCurrency(row.paidAmount)}</span>
      )
    },
    {
      header: 'Outstanding Balance',
      accessorKey: 'dueAmount',
      render: (row) => (
        <span className="text-xs font-extrabold text-amber-400 font-mono">{formatCurrency(row.dueAmount)}</span>
      )
    },
    {
      header: 'Action',
      accessorKey: 'action',
      render: (row) => (
        <Button
          size="sm"
          onClick={() => handleOpenRecordModal(row.member)}
          className="h-7 text-[11px] px-2.5 bg-primary hover:bg-primary/90"
        >
          Collect Payment
        </Button>
      )
    }
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Financial Ledger"
        description="Contract subscription balances, payment receipts & financial timeline."
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleExport} className="gap-1.5">
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>
            <Button size="sm" onClick={() => handleOpenRecordModal(null)} className="gap-1.5 shadow-sm">
              <Plus className="w-4 h-4" />
              <span>Record Payment</span>
            </Button>
          </div>
        }
      />

      {/* OPERATIONAL RECONCILIATION KPI HEADER */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Today's Collections"
          value={formatCurrency(todaysCollections)}
          subtext="Money collected today"
          icon={CreditCard}
        />
        <StatCard
          title="This Month"
          value={formatCurrency(thisMonthCollections)}
          subtext="Revenue collected this month"
          icon={Receipt}
        />
        <StatCard
          title="Total Outstanding"
          value={formatCurrency(pendingDuesTotal)}
          subtext={`${pendingDuesList.length} contracts with pending balance`}
          icon={AlertCircle}
        />
        <StatCard
          title="Partial Payments"
          value={partialPaymentsCount}
          subtext="Contracts with balance due"
          icon={AlertCircle}
        />
        <StatCard
          title="Paid-in-Full"
          value={paidInFullCount}
          subtext="Fully settled contracts"
          icon={CheckCircle2}
        />
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search member, code, receipt #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="text-xs">
            <option value="all">All Methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank Transfer</option>
          </Select>

          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
            <option value="all">All Statuses</option>
            <option value="completed">Fully Paid</option>
            <option value="partial">Partially Paid</option>
          </Select>
        </div>
      </div>

      <div className="space-y-4">
        <Tabs tabs={mainTabs} activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'contracts' && (
          <div className="space-y-4">
            {contractLedgerGroups.length > 0 ? (
              contractLedgerGroups.map((group) => (
                <div key={group.contractId || group.member?.id} className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border/40 pb-3 gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-foreground text-sm">
                          {group.member?.full_name || 'Member'}
                        </span>
                        <span className="font-mono text-xs text-primary font-semibold">
                          ({group.member?.member_code})
                        </span>
                        <Badge variant="outline" className="text-[10px] uppercase font-semibold">
                          {group.planName}
                        </Badge>
                      </div>
                      {group.membership && (
                        <p className="text-xs text-muted-foreground">
                          Contract Period: {formatDate(group.membership.start_date)} → {formatDate(group.membership.end_date)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      {/* Membership Lifecycle Status Badge */}
                      {group.membership?.status === 'scheduled' ? (
                        <Badge variant="sky" className="text-xs font-bold px-2.5 py-1 border border-sky-400/30">
                          SCHEDULED
                        </Badge>
                      ) : group.membership?.status === 'active' ? (
                        <Badge variant="emerald" className="text-xs font-bold px-2.5 py-1">
                          ACTIVE
                        </Badge>
                      ) : group.membership?.status === 'renewed' ? (
                        <Badge variant="muted" className="text-xs font-bold px-2.5 py-1">
                          RENEWED
                        </Badge>
                      ) : group.membership?.status === 'expired' ? (
                        <Badge variant="rose" className="text-xs font-bold px-2.5 py-1">
                          EXPIRED
                        </Badge>
                      ) : null}

                      {/* Financial Clearance Badge */}
                      {group.isPaidInFull ? (
                        <Badge variant="emerald" className="text-xs font-bold px-3 py-1 gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>PAID IN FULL</span>
                        </Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Badge variant={group.totalPaid > 0 ? 'amber' : 'rose'} className="text-xs font-bold px-2.5 py-1">
                            {group.totalPaid > 0 ? 'PARTIALLY PAID' : 'UNPAID'}
                          </Badge>
                          <Button
                            size="sm"
                            onClick={() => handleOpenRecordModal(group.member)}
                            className="text-xs gap-1 h-8 bg-primary hover:bg-primary/90 font-bold"
                          >
                            <span>Collect Payment</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-muted/20 border border-border/50 text-xs">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Contract Total</span>
                      <span className="font-bold text-foreground text-sm">{formatCurrency(group.contractAmount)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Total Paid</span>
                      <span className="font-bold text-emerald-400 text-sm">{formatCurrency(group.totalPaid)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Outstanding Due</span>
                      <span className={`font-extrabold text-sm ${group.outstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {formatCurrency(group.outstanding)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Transactions</span>
                      <span className="font-bold text-foreground text-sm">{group.payments.length} Payments</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                      Payment History Timeline
                    </span>
                    {group.payments.length > 0 ? (
                      <div className="space-y-1.5">
                        {group.payments.map((p) => (
                          <div key={p.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border/40 bg-card hover:bg-muted/10 transition-colors text-xs">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <span className="font-extrabold text-emerald-400 font-mono text-sm mr-2">
                                  {formatCurrency(p.amount)}
                                </span>
                                <span className="text-muted-foreground">
                                  {formatDate(p.paid_at)} · <span className="uppercase font-semibold">{p.payment_method}</span>
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedReceiptPayment(p)}
                              className="font-mono text-[11px] text-primary hover:underline bg-primary/10 px-2 py-0.5 rounded border border-primary/20"
                            >
                              Receipt #{p.receipt_number || p.transaction_ref || 'RCP'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">No payments recorded for this contract yet.</p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground text-xs">
                No subscription contract ledgers found matching criteria.
              </div>
            )}
          </div>
        )}

        {activeTab === 'ledger' && (
          <DataTable
            columns={ledgerColumns}
            data={payments}
            isLoading={loading}
            emptyTitle="No payment transactions found"
            emptyDescription="Recorded financial payment receipts will appear here."
          />
        )}

        {activeTab === 'dues' && (
          <DataTable
            columns={duesColumns}
            data={pendingDuesList}
            isLoading={loading}
            emptyTitle="No pending contract dues"
            emptyDescription="All member subscription contracts are fully paid!"
          />
        )}
      </div>

      {isRecordModalOpen && (
        <RecordPaymentModal
          isOpen={isRecordModalOpen}
          onClose={() => {
            setIsRecordModalOpen(false)
            setTargetMemberForPayment(null)
          }}
          member={targetMemberForPayment}
          onSuccess={loadPayments}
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
