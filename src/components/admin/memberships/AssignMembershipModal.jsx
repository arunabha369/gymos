import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { fetchPlans } from '@/services/planService'
import { assignMembership, fetchMemberships } from '@/services/membershipService'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  CreditCard,
  Calendar,
  DollarSign,
  Tag,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  FileText,
  ShieldCheck,
  UserCheck,
  Info
} from 'lucide-react'

function getEffectiveDurationDays(plan) {
  if (!plan) return 30
  const days = Number(plan.duration_days)
  const nameLower = (plan.name || '').toLowerCase()

  if (days && days !== 30) return days

  if (nameLower.includes('year') || nameLower.includes('annual') || nameLower.includes('12 month')) {
    return 365
  }
  if (nameLower.includes('half') || nameLower.includes('6 month') || nameLower.includes('semi')) {
    return 180
  }
  if (nameLower.includes('quarter') || nameLower.includes('3 month')) {
    return 90
  }
  return days || 30
}

export function AssignMembershipModal({ isOpen, onClose, member = null, onSuccess }) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [plans, setPlans] = useState([])
  const [existingActiveMembership, setExistingActiveMembership] = useState(null)

  // Form Fields
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0])
  const [endDate, setEndDate] = useState('')
  const [discountAmount, setDiscountAmount] = useState('0')
  const [amountPaid, setAmountPaid] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [transactionRef, setTransactionRef] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [contractStatus, setContractStatus] = useState('active')
  const [internalNotes, setInternalNotes] = useState('')

  // Date calculation helper
  const calculateEndDate = (startStr, durationDays) => {
    if (!startStr) return
    const parts = startStr.split('-')
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10)
      const month = parseInt(parts[1], 10) - 1
      const day = parseInt(parts[2], 10)
      const d = new Date(year, month, day)
      d.setDate(d.getDate() + Number(durationDays || 30))

      const yyyy = d.getFullYear()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      setEndDate(`${yyyy}-${mm}-${dd}`)
    }
  }

  // Load Active Plans & Check Existing Active Membership
  useEffect(() => {
    async function loadData() {
      if (!isOpen || !member?.id) return
      setLoading(true)

      try {
        // 1. Fetch Active Plans
        const activePlans = await fetchPlans({ status: 'active' })
        setPlans(activePlans)

        // 2. Fetch existing member contracts to check for overlapping active plan
        const memberContracts = await fetchMemberships({ memberId: member.id })
        const todayStr = new Date().toISOString().split('T')[0]
        const activeOne = memberContracts.find(
          (m) => m.status === 'active' && m.end_date >= todayStr
        )
        setExistingActiveMembership(activeOne || null)

        // 3. Initialize default plan selection
        if (activePlans.length > 0) {
          const firstPlan = activePlans[0]
          setSelectedPlanId(firstPlan.id)
          const duration = getEffectiveDurationDays(firstPlan)
          const planPrice = Number(firstPlan.price || 0)
          
          setDiscountAmount('0')
          setAmountPaid(String(planPrice))
          
          let defaultStart = new Date().toISOString().split('T')[0]
          if (activeOne?.end_date) {
            const expDate = new Date(activeOne.end_date)
            expDate.setDate(expDate.getDate() + 1)
            defaultStart = expDate.toISOString().split('T')[0]
          }
          setStartDate(defaultStart)
          calculateEndDate(defaultStart, duration)
        }
      } catch (err) {
        console.error('[AssignMembershipModal] Init data load error:', err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [isOpen, member?.id])

  // Selected Plan Object
  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || null
  const standardPrice = selectedPlan ? Number(selectedPlan.price || 0) : 0
  const numericDiscount = Math.max(0, Number(discountAmount) || 0)
  const finalAmount = Math.max(0, standardPrice - numericDiscount)
  const numericAmountPaid = Math.max(0, Number(amountPaid) || 0)
  const remainingDue = Math.max(0, finalAmount - numericAmountPaid)

  // Derived Payment Status
  const derivedPaymentStatus =
    numericAmountPaid === 0
      ? 'unpaid'
      : numericAmountPaid < finalAmount
      ? 'partially_paid'
      : 'paid'

  // Handlers
  const handlePlanChange = (e) => {
    const planId = e.target.value
    setSelectedPlanId(planId)
    const targetPlan = plans.find((p) => p.id === planId)
    if (targetPlan) {
      const duration = getEffectiveDurationDays(targetPlan)
      const planPrice = Number(targetPlan.price || 0)
      const currentDisc = Math.max(0, Number(discountAmount) || 0)
      const newFinal = Math.max(0, planPrice - currentDisc)
      
      setAmountPaid(String(newFinal))
      calculateEndDate(startDate, duration)
    }
  }

  const handleStartDateChange = (e) => {
    const newStart = e.target.value
    setStartDate(newStart)
    const duration = getEffectiveDurationDays(selectedPlan)
    calculateEndDate(newStart, duration)
  }

  const handleDiscountChange = (e) => {
    const val = e.target.value
    setDiscountAmount(val)
    const disc = Math.max(0, Number(val) || 0)
    const newFinal = Math.max(0, standardPrice - disc)
    setAmountPaid(String(newFinal))
  }

  // Derived Contract Duration in Days
  let calculatedDurationDays = 0
  if (startDate && endDate) {
    const d1 = new Date(startDate)
    const d2 = new Date(endDate)
    const diffTime = d2 - d1
    calculatedDurationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!member?.id) {
      toast.error('Validation Error', 'Target member is required.')
      return
    }

    if (!selectedPlanId) {
      toast.error('Validation Error', 'Please select a membership plan.')
      return
    }

    if (!startDate || !endDate) {
      toast.error('Validation Error', 'Contract start and end dates are required.')
      return
    }

    if (new Date(endDate) < new Date(startDate)) {
      toast.error('Validation Error', 'Contract End Date cannot be earlier than Start Date.')
      return
    }

    if (numericAmountPaid > 0 && !paymentMethod) {
      toast.error('Validation Error', 'Payment method is required when receiving payment.')
      return
    }

    setLoading(true)

    try {
      await assignMembership({
        memberId: member.id,
        planId: selectedPlanId,
        startDate,
        endDate,
        finalAmount,
        amountPaid: numericAmountPaid,
        paymentMethod,
        transactionRef,
        paymentDate,
        status: contractStatus,
        notes: internalNotes
      })

      toast.success(
        'Membership Contract Created',
        `Subscription successfully assigned to ${member.full_name}. Payment recorded in financial ledger.`
      )

      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      console.error('[AssignMembershipModal] Submit error:', err)
      toast.error('Assignment Failed', err.message || 'Could not assign membership contract.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Assign Membership Contract"
      description="Create a new membership agreement & record initial financial transaction"
      maxWidth="max-w-4xl"
    >
      {!loading && plans.length === 0 ? (
        <div className="p-8 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-center space-y-4 my-2">
          <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-foreground">No Active Membership Plans Configured</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              There are currently no active membership plans in your database. Please create at least one membership plan (e.g. Monthly, Quarterly, Annual) before assigning contract subscriptions to members.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-3">
            <Button variant="outline" size="sm" type="button" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              type="button"
              onClick={() => {
                onClose()
                window.location.href = '/membership-plans'
              }}
              className="gap-1.5"
            >
              <CreditCard className="w-4 h-4" />
              <span>Create Membership Plan</span>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 pt-1 max-h-[82vh] overflow-y-auto pr-1">
        {/* ── 1. READ-ONLY MEMBER HEADER ────────────────────────────────────── */}
        <div className="p-3.5 rounded-xl border border-border/70 bg-card/80 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-primary font-extrabold text-sm shrink-0 border border-primary/30">
              {member?.full_name?.charAt(0) || 'M'}
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-foreground truncate">{member?.full_name}</span>
                <Badge variant="outline" className="text-[10px] uppercase font-mono">
                  {member?.member_code || 'GYM-MEMBER'}
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                {member?.phone} {member?.email ? `• ${member.email}` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground font-medium hidden sm:inline-block">Member Status:</span>
            <Badge variant={member?.status === 'active' ? 'emerald' : 'muted'} className="text-[10px] capitalize">
              {member?.status || 'active'}
            </Badge>
          </div>
        </div>

        {/* ── 2. EXISTING ACTIVE MEMBERSHIP WARNING BANNER ──────────────────── */}
        {existingActiveMembership && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs space-y-1.5 shadow-xs">
            <div className="flex items-center gap-2 font-bold text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Active Membership Notice</span>
            </div>
            <p className="text-[11px] text-amber-300/90 leading-relaxed">
              This member currently has an active contract (<strong>{existingActiveMembership.membership_plans?.name || 'Active Plan'}</strong>) expiring on <strong>{formatDate(existingActiveMembership.end_date)}</strong>.
              The start date below has been defaulted to start after current expiration to prevent unintended overlaps.
            </p>
          </div>
        )}

        {/* ── 3. TWO-COLUMN FORM LAYOUT ────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* ── LEFT COLUMN: PLAN & CONTRACT DATES ───────────────────────── */}
          <div className="space-y-4">
            {/* Membership Plan Selection */}
            <div className="p-4 rounded-xl border border-border bg-card/40 space-y-3">
              <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                <CreditCard className="w-4 h-4 text-primary" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">1. Membership Plan Selection</h4>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Select Membership Plan *</label>
                <Select value={selectedPlanId} onChange={handlePlanChange} required>
                  {plans.map((p) => {
                    const duration = getEffectiveDurationDays(p)
                    return (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatCurrency(p.price)} ({duration} Days)
                      </option>
                    )
                  })}
                </Select>
              </div>

              {/* Selected Plan Details Card */}
              {selectedPlan && (
                <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-foreground">{selectedPlan.name}</span>
                    <span className="text-xs font-extrabold text-primary">{formatCurrency(selectedPlan.price)}</span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>Duration: <strong className="text-foreground">{getEffectiveDurationDays(selectedPlan)} Days</strong></span>
                    <span>•</span>
                    <span>Status: <strong className="text-emerald-400 capitalize">{selectedPlan.status}</strong></span>
                  </div>

                  {Array.isArray(selectedPlan.features) && selectedPlan.features.length > 0 && (
                    <div className="pt-1.5 border-t border-border/30">
                      <span className="text-[10px] font-semibold text-muted-foreground block mb-1">Included Features:</span>
                      <div className="flex flex-wrap gap-1">
                        {selectedPlan.features.map((feat, idx) => (
                          <Badge key={idx} variant="outline" className="text-[9px] bg-background/50">
                            ✓ {feat}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Contract Dates Section */}
            <div className="p-4 rounded-xl border border-border bg-card/40 space-y-3">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-sky-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">2. Contract Validity Period</h4>
                </div>
                {calculatedDurationDays > 0 && (
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {calculatedDurationDays} Days Contract
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Start Date *</label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={handleStartDateChange}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Calculated End Date * (Editable)</label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground flex items-center gap-1 italic">
                <Info className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>End date is automatically set using plan duration, but remains editable for custom terms.</span>
              </p>
            </div>
          </div>

          {/* ── RIGHT COLUMN: PRICING, DISCOUNTS & FINANCIALS ────────────── */}
          <div className="space-y-4">
            {/* Financial Contract Terms */}
            <div className="p-4 rounded-xl border border-border bg-card/40 space-y-3">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">3. Contract Financials</h4>
                </div>

                <Badge
                  variant={
                    derivedPaymentStatus === 'paid'
                      ? 'emerald'
                      : derivedPaymentStatus === 'partially_paid'
                      ? 'amber'
                      : 'rose'
                  }
                  className="text-[10px] capitalize"
                >
                  {derivedPaymentStatus === 'partially_paid' ? 'Partially Paid' : derivedPaymentStatus}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Standard Plan Price</label>
                  <div className="p-2 rounded-lg border border-border/50 bg-muted/20 text-xs font-bold text-foreground">
                    {formatCurrency(standardPrice)}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Discount Amount (₹)</label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={discountAmount}
                    onChange={handleDiscountChange}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground">Final Contract Amount (₹) *</label>
                  <div className="p-2 rounded-lg border border-primary/40 bg-primary/10 text-xs font-extrabold text-primary">
                    {formatCurrency(finalAmount)}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground">Amount Paid Today (₹) *</label>
                  <Input
                    type="number"
                    min="0"
                    max={finalAmount}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Remaining Balance Indicator */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-muted/20 flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">Remaining Balance Due:</span>
                <span className={`font-mono font-extrabold ${remainingDue > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {formatCurrency(remainingDue)}
                </span>
              </div>
            </div>

            {/* Payment Details (Only when Amount Paid > 0) */}
            {numericAmountPaid > 0 && (
              <div className="p-4 rounded-xl border border-border bg-card/40 space-y-3">
                <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                  <Receipt className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">4. Payment Transaction Ledger</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Payment Method *</label>
                    <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
                      <option value="cash">Cash</option>
                      <option value="upi">UPI (GPay/PhonePe/Paytm)</option>
                      <option value="card">Credit / Debit Card</option>
                      <option value="bank_transfer">Bank Transfer / NEFT</option>
                      <option value="other">Other Method</option>
                    </Select>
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
                  <label className="text-xs font-medium text-foreground">Transaction Reference / UTR No. (Optional)</label>
                  <Input
                    placeholder="e.g. UPI-98723412 or Cheque No."
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Internal Admin Notes */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Internal Notes (Private GymOS Info)</label>
              <Textarea
                placeholder="Optional private notes e.g. 'Student discount approved by Manager'."
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="text-xs resize-none"
              />
            </div>
          </div>
        </div>

        {/* ── 4. CONTRACT SUMMARY BOX (FINAL VERIFICATION STEP) ─────────────── */}
        <div className="p-4 rounded-xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/5 space-y-2.5">
          <div className="flex items-center justify-between border-b border-border/40 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Contract Verification Summary
            </span>
            <Badge
              variant={
                derivedPaymentStatus === 'paid'
                  ? 'emerald'
                  : derivedPaymentStatus === 'partially_paid'
                  ? 'amber'
                  : 'rose'
              }
              className="text-[10px] capitalize font-semibold"
            >
              {derivedPaymentStatus === 'partially_paid' ? 'Partially Paid' : derivedPaymentStatus}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] text-muted-foreground block font-semibold uppercase">Plan & Duration</span>
              <span className="font-bold text-foreground block truncate">
                {selectedPlan?.name || '—'} ({calculatedDurationDays} Days)
              </span>
            </div>

            <div>
              <span className="text-[10px] text-muted-foreground block font-semibold uppercase">Contract Validity</span>
              <span className="font-medium text-foreground block text-[11px]">
                {startDate ? formatDate(startDate) : '—'} → {endDate ? formatDate(endDate) : '—'}
              </span>
            </div>

            <div>
              <span className="text-[10px] text-muted-foreground block font-semibold uppercase">Final Amount</span>
              <span className="font-extrabold text-primary block">{formatCurrency(finalAmount)}</span>
            </div>

            <div>
              <span className="text-[10px] text-muted-foreground block font-semibold uppercase">Paid / Due</span>
              <span className="font-bold text-foreground block">
                {formatCurrency(numericAmountPaid)} / <span className="text-amber-400">{formatCurrency(remainingDue)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* ── 5. MODAL ACTION BUTTONS ──────────────────────────────────────── */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" type="submit" isLoading={loading} className="gap-1.5">
            <UserCheck className="w-4 h-4" />
            <span>{loading ? 'Assigning...' : 'Assign Membership'}</span>
          </Button>
        </div>
      </form>
      )}
    </Dialog>
  )
}
