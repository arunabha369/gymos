import { paymentLimit } from '@/lib/collectTarget'
import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { fetchMembers } from '@/services/memberService'
import { fetchMemberships } from '@/services/membershipService'
import { recordPayment, fetchMembershipFinancialSummary } from '@/services/paymentService'
import { businessDate } from '@/lib/businessDate'
import { newRequestKey } from '@/lib/finance'
import { toPaise } from '@/lib/money'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ReceiptModal } from '@/components/admin/payments/ReceiptModal'
import { pickMembership, pickInstalment, checkCollectRequest, collectPayloadTarget, choiceClearsError, COLLECT_TARGET_ERRORS } from '@/lib/collectTarget'
import { IndianRupee, Receipt, CreditCard, ShieldCheck, CheckCircle2, AlertCircle, Eye } from 'lucide-react'

export function RecordPaymentModal({
  isOpen,
  onClose,
  member = null,
  membership = null,
  membershipId = null,
  instalmentId = null,
  onSuccess
}) {
  const { toast } = useToast()
  // What the screen asked for. When set, exactly these are used; nothing else is picked silently.
  const requestedMembershipId = membershipId || membership?.id || null
  const requestedInstalmentId = instalmentId || null
  const [targetError, setTargetError] = useState(null)
  const [membershipLocked, setMembershipLocked] = useState(false)
  const [instalmentLocked, setInstalmentLocked] = useState(false)

  const [loading, setLoading] = useState(false)
  const [membersList, setMembersList] = useState([])
  const [selectedMemberId, setSelectedMemberId] = useState(member?.id || '')
  
  const [contractsList, setContractsList] = useState([])
  const [selectedMembershipId, setSelectedMembershipId] = useState('')

  const [amountPaidNow, setAmountPaidNow] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [transactionRef, setTransactionRef] = useState('')
  const [paymentDate, setPaymentDate] = useState(businessDate())
  const [notes, setNotes] = useState('')

  // Post-payment success step state
  const [createdPayment, setCreatedPayment] = useState(null)
  const [isReceiptOpen, setIsReceiptOpen] = useState(false)
  const [isSuccessStep, setIsSuccessStep] = useState(false)

  // 1. Load members list if not pre-selected
  useEffect(() => {
    async function loadMembers() {
      if (!isOpen) return
      setIsSuccessStep(false)
      setCreatedPayment(null)
      setTargetError(checkCollectRequest({ membershipId: requestedMembershipId, instalmentId: requestedInstalmentId }))
      // Start clean on every open, so a previous member or membership never carries over
      setSelectedMembershipId('')
      setContractsList([])
      setMembershipLocked(false)
      setInstalmentLocked(false)
      if (!member) setSelectedMemberId('')

      if (member) {
        setSelectedMemberId(member.id)
      } else {
        try {
          const res = await fetchMembers({ limit: 100 })
          const list = Array.isArray(res) ? res : res?.members || []
          setMembersList(list)
          // No member is chosen for the user; they pick one from the list
        } catch (err) {
          console.error('[RecordPaymentModal] Error loading members list:', err)
          setMembersList([])
        }
      }
    }
    loadMembers()
  }, [isOpen, member])

  // 2. Load membership contracts for selected member
  useEffect(() => {
    let current = true
    async function loadContracts() {
      if (!isOpen || !selectedMemberId) return
      try {
        const res = await fetchMemberships({ memberId: selectedMemberId, status: 'all' })
        const list = Array.isArray(res) ? res : res?.memberships || []
        if (!current) return
        setContractsList(list)

        const pick = pickMembership(requestedMembershipId, list)
        setMembershipLocked(pick.locked)
        setSelectedMembershipId(pick.id)
        if (pick.error) setTargetError(pick.error)
      } catch (err) {
        if (!current) return
        console.error('[RecordPaymentModal] Error loading contracts list:', err)
        setContractsList([])
      }
    }

    loadContracts()
    return () => { current = false }
  }, [isOpen, selectedMemberId, requestedMembershipId])

  // 3. Balance of the selected membership, as the database sees it
  const safeMembersList = Array.isArray(membersList) ? membersList : (membersList?.members || [])
  const safeContractsList = Array.isArray(contractsList) ? contractsList : (contractsList?.memberships || [])

  const selectedContract = safeContractsList.find((c) => c.id === selectedMembershipId) || null
  const selectedMemberObj = member || safeMembersList.find((m) => m.id === selectedMemberId) || null

  const [summary, setSummary] = useState(null)
  const [paymentError, setPaymentError] = useState(null)
  const [summaryError, setSummaryError] = useState('')
  const [selectedInstalmentId, setSelectedInstalmentId] = useState('')
  const [requestKey, setRequestKey] = useState(() => newRequestKey('pay'))

  useEffect(() => {
    let current = true
    async function loadSummary() {
      setPaymentError(null)
      setSummary(null)
      setSummaryError('')
      setAmountPaidNow('')
      setSelectedInstalmentId('')
      if (!isOpen || !selectedMembershipId) return
      setRequestKey(newRequestKey('pay'))
      try {
        const s = await fetchMembershipFinancialSummary(selectedMembershipId)
        if (!current) return
        setSummary(s)
        // A requested instalment only applies to the membership it was requested with
        const wanted = selectedMembershipId === requestedMembershipId ? requestedInstalmentId : null
        const pick = pickInstalment(wanted, s.instalments || [])
        setInstalmentLocked(pick.locked)
        setSelectedInstalmentId(pick.id)
        setAmountPaidNow(pick.amount)
        if (pick.error) setTargetError(pick.error)
      } catch (err) {
        if (current) setSummaryError(err.message || 'Could not load the balance.')
      }
    }
    loadSummary()
    return () => { current = false }
  }, [isOpen, selectedMembershipId, requestedMembershipId, requestedInstalmentId])

  const priceAfterDiscount = Number(summary?.contractAmount || 0)
  const planActualPrice = Number(summary?.planPrice || priceAfterDiscount)
  const previouslyPaid = Number(summary?.totalPaid || 0)
  const contractBalance = Number(summary?.outstandingDue || 0)
  const openInstalments = (summary?.instalments || []).filter((i) => Number(i.remaining) > 0)
  const selectedInstalment = openInstalments.find((i) => i.id === selectedInstalmentId) || null

  const maxAllowedPayment = paymentLimit(contractBalance, selectedInstalment)
  let amountPaise = 0
  let amountValid = true
  try { amountPaise = toPaise(amountPaidNow) } catch { amountValid = false }
  const numericAmountPaidNow = Math.max(0, amountPaise) / 100
  const totalPaidAfter = (toPaise(previouslyPaid) + Math.max(0, amountPaise)) / 100
  const remainingDue = Math.max(0, toPaise(contractBalance) - Math.max(0, amountPaise)) / 100
  const instalmentAfter = Math.max(0, toPaise(maxAllowedPayment) - Math.max(0, amountPaise)) / 100
  const invalidSelection = !summary || summary.membershipId !== selectedMembershipId ||
    !selectedContract || selectedContract.member_id !== selectedMemberId ||
    (!!selectedInstalmentId && !selectedInstalment)
  const isComplimentary = summary?.financialState === 'complimentary'
  const isAlreadyFullyPaid = !!summary && contractBalance <= 0
  const isOverpaid = !invalidSelection && amountPaise > toPaise(maxAllowedPayment)
  const needsReview = !!summary && (!summary.hasSchedule || summary.confirmationState !== 'confirmed')

  const derivedStatus = remainingDue === 0 ? 'completed' : 'partial'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (loading || invalidSelection) return

    if (isAlreadyFullyPaid) {
      onClose()
      return
    }

    if (targetError) {
      toast.error('Nothing recorded', COLLECT_TARGET_ERRORS[targetError] || 'Close this and try again.')
      return
    }

    if (!selectedMemberId || !selectedMembershipId) {
      toast.error('Check the form', 'Choose a member and a membership.')
      return
    }

    if (!amountValid || amountPaise <= 0) {
      toast.error('Check the amount', 'Enter an amount above ₹0 with at most two decimals.')
      return
    }

    if (isOverpaid) {
      toast.error('Check the amount', `${formatCurrency(numericAmountPaidNow)} is more than the ${formatCurrency(maxAllowedPayment)} still owed.`)
      return
    }

    if (['upi', 'card', 'bank_transfer'].includes(paymentMethod) && !transactionRef.trim()) {
      toast.error('Reference needed', 'UPI, card and bank transfer payments need a reference number.')
      return
    }

    setPaymentError(null)
    setLoading(true)
    try {
      // The same request key is reused if this is pressed again after a network error,
      // so the database returns the first receipt instead of saving a second one.
      const newPayment = await recordPayment({
        request_key: requestKey,
        ...collectPayloadTarget({ membershipId: selectedMembershipId, instalmentId: selectedInstalmentId }),
        amount: amountPaidNow,
        payment_method: paymentMethod,
        transaction_ref: transactionRef.trim() || null,
        expected_revision: summary?.balanceRevision ?? null,
        notes,
        paid_on: paymentDate
      })

      if (onSuccess) onSuccess()

      setCreatedPayment(newPayment)
      setIsSuccessStep(true)
    } catch (err) {
      console.error('[RecordPaymentModal] Submit error:', err)
      setPaymentError(err.message || 'Could not confirm this payment. Check receipts before retrying.')
      if (err.code === 'STALE_BALANCE' || err.code === 'AMOUNT_EXCEEDS_BALANCE' || err.code === 'NOTHING_DUE') {
        try { setSummary(await fetchMembershipFinancialSummary(selectedMembershipId)) } catch { /* shown above */ }
        setRequestKey(newRequestKey('pay'))
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCloseAll = () => {
    if (loading) return
    setIsSuccessStep(false)
    setCreatedPayment(null)
    setTargetError(null)
    onClose()
  }

  return (
    <>
      <Dialog
        isOpen={isOpen}
        onClose={isReceiptOpen ? () => {} : handleCloseAll}
        title={isSuccessStep ? 'Payment receipt ready' : 'Collect payment'}
        description={isSuccessStep ? 'The payment is saved in your ledger.' : 'Check the member and amount before saving.'}
        maxWidth="max-w-xl"
      >
        {isSuccessStep && createdPayment ? (
          /* POST-PAYMENT SUCCESS VIEW */
          <div className="space-y-5 pt-2">
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 role="status" className="text-base font-bold text-foreground">{createdPayment.replayed ? 'Already recorded' : 'Payment recorded'}</h3>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{selectedMemberObj?.full_name}</strong> ({selectedMemberObj?.member_code}).
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 text-xs">
              <div className="flex flex-wrap gap-x-2 items-center justify-between border-b border-border/40 pb-2 font-mono">
                <span className="text-muted-foreground">Receipt Number</span>
                <span className="font-bold text-primary">{createdPayment.receipt_number}</span>
              </div>

              <div className="balance-summary grid grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Paid now</span>
                  <span className="font-extrabold text-emerald-400 text-sm">{formatCurrency(createdPayment.amount)}</span>
                </div>
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Total Paid</span>
                  <span className="font-bold text-foreground text-sm">{formatCurrency(createdPayment.balance?.received ?? totalPaidAfter)}</span>
                </div>
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Remaining Due</span>
                  <span className={`font-bold text-sm ${Number(createdPayment.balance?.outstanding) > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {formatCurrency(createdPayment.balance?.outstanding ?? remainingDue)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border/40">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReceiptOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Eye className="w-4 h-4" />
                <span>View Receipt</span>
              </Button>

              <Button size="sm" onClick={handleCloseAll} className="gap-1.5 text-xs">
                <span>Done</span>
              </Button>
            </div>
          </div>
        ) : (
          /* PAYMENT ENTRY FORM */
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Member & Contract Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Select Member *</label>
                {member ? (
                  <div className="p-2 rounded-lg border border-border bg-muted/20 font-semibold text-xs text-foreground">
                    {member.full_name} ({member.member_code})
                  </div>
                ) : (
                  <Select wrapValue aria-label="Member" value={selectedMemberId} onChange={(e) => { setSelectedMemberId(e.target.value); setSelectedMembershipId('') }} required>
                    <option value="" disabled>Choose a member</option>
                    {safeMembersList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} — {m.member_code} ({m.phone})
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Membership *</label>
                {membershipLocked && selectedContract ? (
                  <div className="p-2 rounded-lg border border-border bg-muted/20 text-xs">
                    <strong>{selectedContract.membership_plans?.name}</strong>
                    <p className="mt-1 text-muted-foreground">{formatDate(selectedContract.start_date)} – {formatDate(selectedContract.end_date)}</p>
                  </div>
                ) : (
                <Select
                  wrapValue aria-label="Membership"
                  value={selectedMembershipId}
                  onChange={(e) => {
                    if (choiceClearsError(targetError, 'membership')) setTargetError(null)
                    setSelectedMembershipId(e.target.value)
                  }}
                  disabled={membershipLocked}
                  required
                >
                  <option value="" disabled>{safeContractsList.length ? 'Choose a membership' : 'No memberships'}</option>
                  {safeContractsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.membership_plans?.name || 'Contract'} ({formatDate(c.start_date)} → {formatDate(c.end_date)}){c.status !== 'active' ? ` · ${c.status}` : ''}
                    </option>
                  ))}
                </Select>
                )}
              </div>
            </div>

            {targetError && (
              <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{COLLECT_TARGET_ERRORS[targetError] || 'This payment target could not be found.'} Nothing is recorded until you do.</span>
              </div>
            )}

            {summaryError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{summaryError} Nothing can be recorded until the balance loads.</span>
              </div>
            )}

            {needsReview && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <span>This membership came from the old system and its schedule needs an owner or admin to review it. You can still record money received.</span>
              </div>
            )}

            {/* Financial Summary Card Header */}
            {selectedContract && summary && (
              <div className="p-3.5 rounded-xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/5 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-border/40 pb-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-primary" />
                    Membership balance
                  </span>
                  <Badge variant={isAlreadyFullyPaid ? 'emerald' : 'amber'} className="text-[10px] uppercase font-bold">
                    {isComplimentary ? 'Complimentary' : isAlreadyFullyPaid ? 'Fully Paid' : previouslyPaid > 0 ? 'Partly Paid' : 'Unpaid'}
                  </Badge>
                </div>

                <div className="balance-summary grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Agreed</span>
                    <span className="font-bold text-foreground text-sm">{formatCurrency(priceAfterDiscount)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Already Paid</span>
                    <span className="font-bold text-emerald-400 text-sm">{formatCurrency(previouslyPaid)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Balance</span>
                    <span className={`font-bold text-sm ${contractBalance > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {formatCurrency(contractBalance)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* FULLY PAID COMPACT NOTICE VS PAYMENT INPUTS */}
            {invalidSelection && !summary ? (
              selectedMembershipId && !summaryError
                ? <p role="status" className="text-sm py-3 text-muted-foreground">Checking the membership balance…</p>
                : null
            ) : isAlreadyFullyPaid ? (
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="space-y-0.5 text-xs">
                  <span className="font-bold text-emerald-300 block">{isComplimentary ? 'Complimentary membership' : 'Nothing owed on this membership'}</span>
                  <p className="text-[11px] opacity-90">
                    {isComplimentary
                      ? 'The agreed price is ₹0, so there is nothing to collect.'
                      : `The agreed price of ${formatCurrency(priceAfterDiscount)} has been paid.`}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* OVERPAYMENT ALERT BANNER */}
                {isOverpaid && (
                  <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2.5">
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    <div>
                      <span className="font-bold block">Payment exceeds the {selectedInstalment ? 'selected instalment' : 'contract balance'}.</span>
                      <span>Maximum payment <strong>{formatCurrency(maxAllowedPayment)}</strong></span>
                    </div>
                  </div>
                )}

                {instalmentLocked && selectedInstalment && (
                  <div className="p-2.5 rounded-lg border border-primary/30 bg-primary/5 text-xs">
                    <span className="text-muted-foreground">Applying to </span>
                    <strong className="text-foreground">
                      Instalment {selectedInstalment.ordinal}{selectedInstalment.due_date ? `, due ${formatDate(selectedInstalment.due_date)}` : ', no due date'}
                    </strong>
                    <span className="text-muted-foreground">: up to {formatCurrency(selectedInstalment.remaining)} can go on it.</span>
                  </div>
                )}

                {!instalmentLocked && (openInstalments.length > 1 || (choiceClearsError(targetError, 'instalment') && openInstalments.length > 0)) && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Apply to</label>
                    <Select
                      wrapValue aria-label="Instalment"
                      value={choiceClearsError(targetError, 'instalment') ? '__choose' : selectedInstalmentId}
                      onChange={(e) => {
                        if (e.target.value === '__choose') return
                        if (choiceClearsError(targetError, 'instalment')) setTargetError(null)
                        setSelectedInstalmentId(e.target.value)
                        const inst = openInstalments.find((i) => i.id === e.target.value)
                        setAmountPaidNow(String(Number(inst ? inst.remaining : openInstalments[0].remaining)))
                      }}
                    >
                      {choiceClearsError(targetError, 'instalment') && <option value="__choose" disabled>Choose an instalment</option>}
                      <option value="">Oldest first, then the next instalment</option>
                      {openInstalments.map((i) => (
                        <option key={i.id} value={i.id}>
                          Instalment {i.ordinal}{i.due_date ? `, due ${formatDate(i.due_date)}` : ', no due date'}: {formatCurrency(i.remaining)} left
                        </option>
                      ))}
                    </Select>
                    {selectedInstalment && (
                      <p className="text-[11px] text-muted-foreground">Up to {formatCurrency(selectedInstalment.remaining)} can go on this instalment.</p>
                    )}
                  </div>
                )}

                {/* Payment Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">Amount Paying (₹) *</label>
                    <Input
                      type="number"
                      min="0.01"
                      max={maxAllowedPayment}
                      step="0.01"
                      inputMode="decimal"
                      disabled={invalidSelection || loading}
                      aria-label="Amount paying in rupees"
                      placeholder="Amount paying"
                      value={amountPaidNow}
                      onChange={(e) => setAmountPaidNow(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">Payment Method *</label>
                    <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Credit / Debit Card</option>
                      <option value="bank_transfer">Bank Transfer / NEFT</option>
                      <option value="other">Other Method</option>
                    </Select>
                  </div>
                </div>

                {selectedInstalment && !isOverpaid && amountValid && (
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold" aria-live="polite">
                    <span>Instalment {selectedInstalment.ordinal} left</span>
                    <span className="text-primary">{formatCurrency(instalmentAfter)}</span>
                  </div>
                )}
                <div className="p-2.5 rounded-lg border border-border bg-muted/20 flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Membership balance after payment</span>
                  <span className={`font-mono text-sm font-bold ${remainingDue === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {formatCurrency(remainingDue)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">
                      Transaction / Reference ID {['upi', 'card', 'bank_transfer'].includes(paymentMethod) ? '*' : '(Optional)'}
                    </label>
                    <Input
                      placeholder={['upi', 'card', 'bank_transfer'].includes(paymentMethod) ? 'e.g. UPI-98723412' : 'Optional for Cash'}
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      required={['upi', 'card', 'bank_transfer'].includes(paymentMethod)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Payment Date *</label>
                    <Input
                      type="date"
                      value={paymentDate}
                      max={businessDate()}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Payment Notes / Remarks (Optional)</label>
                  <Textarea
                    placeholder="Optional payment remarks..."
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="text-xs resize-none"
                  />
                </div>
              </>
            )}

            {paymentError && <p role="alert" className="text-xs text-rose-500">{paymentError}</p>}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40 mt-4">
              <Button variant="outline" size="sm" type="button" onClick={handleCloseAll} disabled={loading}>
                Cancel
              </Button>
              {invalidSelection && !summary ? (
              selectedMembershipId && !summaryError
                ? <p role="status" className="text-sm py-3 text-muted-foreground">Checking the membership balance…</p>
                : null
            ) : isAlreadyFullyPaid ? (
                <Button variant="outline" size="sm" type="button" onClick={handleCloseAll} className="gap-1.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Fully Paid (Close)</span>
                </Button>
              ) : (
                <Button size="sm" type="submit" isLoading={loading} disabled={loading || !amountValid || amountPaise <= 0 || isOverpaid || invalidSelection || !!targetError} className="gap-1.5">
                  <IndianRupee className="w-4 h-4" />
                  <span>{loading ? 'Recording Payment...' : 'Record Payment'}</span>
                </Button>
              )}
            </div>
          </form>
        )}
      </Dialog>

      {/* Generated Receipt Modal */}
      {createdPayment && (
        <ReceiptModal
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          payment={createdPayment}
        />
      )}
    </>
  )
}

