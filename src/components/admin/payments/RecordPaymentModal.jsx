import React, { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { fetchMembers } from '@/services/memberService'
import { fetchMemberships } from '@/services/membershipService'
import { recordPayment, generateUniqueReceiptNumber, fetchMembershipFinancialSummary } from '@/services/paymentService'
import { fetchGymSettings, getCurrentStaffName } from '@/services/settingsService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ReceiptModal } from '@/components/admin/payments/ReceiptModal'
import { DollarSign, Receipt, CreditCard, ShieldCheck, CheckCircle2, AlertCircle, Printer, Eye } from 'lucide-react'

export function RecordPaymentModal({ isOpen, onClose, member = null, membership = null, onSuccess }) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [membersList, setMembersList] = useState([])
  const [selectedMemberId, setSelectedMemberId] = useState(member?.id || '')
  
  const [contractsList, setContractsList] = useState([])
  const [selectedMembershipId, setSelectedMembershipId] = useState(membership?.id || '')

  const [amountPaidNow, setAmountPaidNow] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [transactionRef, setTransactionRef] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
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

      if (member) {
        setSelectedMemberId(member.id)
      } else {
        try {
          const res = await fetchMembers({ limit: 100 })
          const list = Array.isArray(res) ? res : res?.members || []
          setMembersList(list)
          if (list.length > 0 && !selectedMemberId) {
            setSelectedMemberId(list[0].id)
          }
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
    async function loadContracts() {
      if (!isOpen || !selectedMemberId) return
      try {
        const res = await fetchMemberships({ memberId: selectedMemberId, status: 'all' })
        const list = Array.isArray(res) ? res : res?.memberships || []
        setContractsList(list)

        if (list.length > 0) {
          const target = membership ? list.find((m) => m.id === membership.id) || list[0] : list[0]
          setSelectedMembershipId(target.id)
        } else {
          setSelectedMembershipId('')
        }
      } catch (err) {
        console.error('[RecordPaymentModal] Error loading contracts list:', err)
        setContractsList([])
      }
    }

    loadContracts()
  }, [isOpen, selectedMemberId, membership])

  // 3. Compute Financial Breakdown for selected contract safely
  const safeMembersList = Array.isArray(membersList) ? membersList : (membersList?.members || [])
  const safeContractsList = Array.isArray(contractsList) ? contractsList : (contractsList?.memberships || [])

  const selectedContract = safeContractsList.find((c) => c.id === selectedMembershipId) || null
  const selectedMemberObj = member || safeMembersList.find((m) => m.id === selectedMemberId) || null

  const planActualPrice = Number(selectedContract?.membership_plans?.price || selectedContract?.price_paid || 0)
  const priceAfterDiscount = Number(selectedContract?.price_paid || planActualPrice)
  const discountApplied = Math.max(0, planActualPrice - priceAfterDiscount)

  // Calculate previously paid amount for this contract directly from Supabase
  const [previouslyPaid, setPreviouslyPaid] = useState(0)

  useEffect(() => {
    async function calcPrevPaid() {
      if (!selectedMembershipId || !selectedMemberId) {
        setPreviouslyPaid(0)
        return
      }
      try {
        const summary = await fetchMembershipFinancialSummary(selectedMembershipId)
        if (summary) {
          setPreviouslyPaid(summary.totalPaid)
          const remaining = Math.max(0, summary.outstandingDue)
          setAmountPaidNow(String(remaining))
        } else {
          setPreviouslyPaid(0)
        }
      } catch (err) {
        console.error('[RecordPaymentModal] Error calculating previously paid:', err)
        setPreviouslyPaid(0)
      }
    }

    calcPrevPaid()
  }, [selectedMembershipId, selectedMemberId, priceAfterDiscount])

  const numericAmountPaidNow = Math.max(0, Number(amountPaidNow) || 0)
  const totalPaidAfter = previouslyPaid + numericAmountPaidNow
  const remainingDue = Math.max(0, priceAfterDiscount - totalPaidAfter)
  const maxAllowedPayment = Math.max(0, priceAfterDiscount - previouslyPaid)
  const isAlreadyFullyPaid = selectedContract && priceAfterDiscount > 0 && maxAllowedPayment <= 0
  const isFullyPaidAfter = remainingDue === 0 && priceAfterDiscount > 0
  const isOverpaid = numericAmountPaidNow > maxAllowedPayment && maxAllowedPayment > 0

  const derivedStatus = isFullyPaidAfter ? 'completed' : 'partial'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (loading) return

    if (isAlreadyFullyPaid) {
      onClose()
      return
    }

    if (!selectedMemberId) {
      toast.error('Validation Error', 'Please select a member.')
      return
    }

    if (numericAmountPaidNow <= 0) {
      toast.error('Validation Error', 'Payment amount must be greater than ₹0.')
      return
    }

    if (isOverpaid) {
      toast.error('Validation Error', `Payment amount (₹${numericAmountPaidNow}) cannot exceed remaining contract balance due (₹${maxAllowedPayment}).`)
      return
    }

    if (['upi', 'card', 'bank_transfer'].includes(paymentMethod) && !transactionRef.trim()) {
      toast.error('Validation Error', `Transaction / Reference ID is required for ${paymentMethod.toUpperCase()} payments.`)
      return
    }

    setLoading(true)

    try {
      let gymInfo = {
        name: 'Gym Organization',
        phone: '—',
        email: '—',
        address: '—'
      }
      try {
        const settings = await fetchGymSettings()
        if (settings) {
          gymInfo = {
            name: settings.name || 'Gym Organization',
            phone: settings.phone || '—',
            email: settings.email || '—',
            address: settings.address || '—',
            logo_url: settings.logo_path || settings.branding_config?.logoUrl || null
          }
        }
      } catch (gymErr) {
        console.warn('[RecordPaymentModal] Gym settings fetch fallback:', gymErr)
      }

      const [staffName, receiptNumber] = await Promise.all([
        getCurrentStaffName(),
        generateUniqueReceiptNumber()
      ])

      const receiptSnapshot = {
        receipt_number: receiptNumber,
        payment_date: new Date(paymentDate).toISOString(),
        gym_info: gymInfo,
        member_info: {
          id: selectedMemberObj?.id,
          full_name: selectedMemberObj?.full_name || 'Member',
          member_code: selectedMemberObj?.member_code || 'GYM-MEMBER',
          phone: selectedMemberObj?.phone || '—',
          email: selectedMemberObj?.email || '—'
        },
        membership_info: {
          id: selectedContract?.id,
          plan_name: selectedContract?.membership_plans?.name || 'Subscription Contract',
          start_date: selectedContract?.start_date,
          end_date: selectedContract?.end_date,
          plan_actual_price: planActualPrice,
          discount_amount: discountApplied,
          final_contract_price: priceAfterDiscount
        },
        payment_breakdown: {
          plan_actual_price: planActualPrice,
          discount_amount: discountApplied,
          final_contract_price: priceAfterDiscount,
          previously_paid: previouslyPaid,
          amount_paid_now: numericAmountPaidNow,
          total_paid_after: totalPaidAfter,
          remaining_due: remainingDue,
          payment_method: paymentMethod,
          transaction_ref: transactionRef.trim() || '—',
          status: derivedStatus
        },
        recorded_by: staffName || 'Authorized Staff'
      }

      const newPayment = await recordPayment({
        member_id: selectedMemberId,
        membership_id: selectedMembershipId || null,
        amount: numericAmountPaidNow,
        payment_method: paymentMethod,
        transaction_ref: transactionRef.trim() || null,
        receipt_number: receiptNumber,
        receipt_snapshot: receiptSnapshot,
        notes,
        status: derivedStatus,
        paid_at: new Date(paymentDate).toISOString()
      })

      toast.success(
        'Payment Successful',
        `Receipt ${receiptNumber} generated for ${selectedMemberObj?.full_name || 'Member'}.`
      )

      if (onSuccess) onSuccess()

      setCreatedPayment(newPayment)
      setIsSuccessStep(true)
    } catch (err) {
      console.error('[RecordPaymentModal] Submit error:', err)
      toast.error('Payment Recording Failed', err.message || 'Could not save payment to database.')
    } finally {
      setLoading(false)
    }
  }

  const handleCloseAll = () => {
    setIsSuccessStep(false)
    setCreatedPayment(null)
    onClose()
  }

  return (
    <>
      <Dialog
        isOpen={isOpen}
        onClose={handleCloseAll}
        title={isSuccessStep ? 'Payment Successful' : 'Collect & Record Payment'}
        description={isSuccessStep ? 'Official payment transaction recorded in ledger' : 'Receive installment payment & update contract balance'}
        maxWidth="max-w-xl"
      >
        {isSuccessStep && createdPayment ? (
          /* POST-PAYMENT SUCCESS VIEW */
          <div className="space-y-5 pt-2">
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-foreground">Payment Successful!</h3>
              <p className="text-xs text-muted-foreground">
                Payment recorded for <strong className="text-foreground">{selectedMemberObj?.full_name}</strong> ({selectedMemberObj?.member_code}).
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-border/40 pb-2 font-mono">
                <span className="text-muted-foreground">Receipt Number</span>
                <span className="font-bold text-primary">{createdPayment.receipt_number}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Paid Today</span>
                  <span className="font-extrabold text-emerald-400 text-sm">{formatCurrency(createdPayment.amount)}</span>
                </div>
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Total Paid</span>
                  <span className="font-bold text-foreground text-sm">{formatCurrency(totalPaidAfter)}</span>
                </div>
                <div className="p-2 rounded-lg bg-muted/20 border border-border/40">
                  <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Remaining Due</span>
                  <span className={`font-bold text-sm ${remainingDue > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {formatCurrency(remainingDue)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReceiptOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Eye className="w-4 h-4" />
                <span>View Receipt</span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsReceiptOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </Button>

              <Button size="sm" onClick={handleCloseAll} className="gap-1.5 text-xs">
                <span>Done</span>
              </Button>
            </div>
          </div>
        ) : (
          /* PAYMENT ENTRY FORM */
          <form onSubmit={handleSubmit} className="space-y-4 pt-1 max-h-[82vh] overflow-y-auto pr-1">
            {/* Member & Contract Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Select Member *</label>
                {member ? (
                  <div className="p-2 rounded-lg border border-border bg-muted/20 font-semibold text-xs text-foreground">
                    {member.full_name} ({member.member_code})
                  </div>
                ) : (
                  <Select value={selectedMemberId} onChange={(e) => setSelectedMemberId(e.target.value)} required>
                    {safeMembersList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} — {m.member_code} ({m.phone})
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Target Subscription Contract *</label>
                <Select value={selectedMembershipId} onChange={(e) => setSelectedMembershipId(e.target.value)} required>
                  {safeContractsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.membership_plans?.name || 'Contract'} ({formatDate(c.start_date)} → {formatDate(c.end_date)})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Financial Summary Card Header */}
            {selectedContract && (
              <div className="p-3.5 rounded-xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/5 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-border/40 pb-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-primary" />
                    Membership Contract Ledger
                  </span>
                  <Badge variant={derivedStatus === 'completed' ? 'emerald' : 'amber'} className="text-[10px] uppercase font-bold">
                    {derivedStatus === 'completed' ? 'Fully Paid' : 'Partially Paid'}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Contract Amount</span>
                    <span className="font-bold text-foreground text-sm">{formatCurrency(priceAfterDiscount)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Already Paid</span>
                    <span className="font-bold text-emerald-400 text-sm">{formatCurrency(previouslyPaid)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Outstanding</span>
                    <span className={`font-bold text-sm ${maxAllowedPayment > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {formatCurrency(maxAllowedPayment)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* FULLY PAID COMPACT NOTICE VS PAYMENT INPUTS */}
            {isAlreadyFullyPaid ? (
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="space-y-0.5 text-xs">
                  <span className="font-bold text-emerald-300 block">Subscription Fully Paid in Full</span>
                  <p className="text-[11px] opacity-90">
                    Total contract price of {formatCurrency(priceAfterDiscount)} has been completely settled. No remaining balance due.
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
                      <span className="font-bold block">Payment cannot exceed the outstanding balance.</span>
                      <span>Outstanding Balance: <strong>{formatCurrency(maxAllowedPayment)}</strong></span>
                    </div>
                  </div>
                )}

                {/* Payment Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">Amount Paying (₹) *</label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="Amount Paying"
                      value={amountPaidNow}
                      onChange={(e) => setAmountPaidNow(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">Payment Method *</label>
                    <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
                      <option value="cash">Cash</option>
                      <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="card">Credit / Debit Card</option>
                      <option value="bank_transfer">Bank Transfer / NEFT</option>
                      <option value="other">Other Method</option>
                    </Select>
                  </div>
                </div>

                {/* Live Remaining Balance Calculation Footer Bar */}
                <div className="p-2.5 rounded-lg border border-border bg-muted/20 flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Remaining After Pay:</span>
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

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40 mt-4">
              <Button variant="outline" size="sm" type="button" onClick={handleCloseAll} disabled={loading}>
                Cancel
              </Button>
              {isAlreadyFullyPaid ? (
                <Button variant="outline" size="sm" type="button" onClick={handleCloseAll} className="gap-1.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Fully Paid (Close)</span>
                </Button>
              ) : (
                <Button size="sm" type="submit" isLoading={loading} disabled={isOverpaid} className="gap-1.5">
                  <DollarSign className="w-4 h-4" />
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

