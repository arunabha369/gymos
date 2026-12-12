import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import { fetchPlans } from '@/services/planService'
import { renewMembership } from '@/services/membershipService'
import { fetchMembershipFinancialSummary } from '@/services/paymentService'
import { formatDate, formatCurrency } from '@/lib/utils'
import { RefreshCw, ShieldCheck, AlertTriangle, CreditCard, CheckCircle2 } from 'lucide-react'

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

export function RenewMembershipModal({ isOpen, onClose, member = null, currentMembership = null, membership = null, onSuccess }) {
  const { toast } = useToast()

  const activeMs = currentMembership || membership

  const [loading, setLoading] = useState(false)
  const [plans, setPlans] = useState([])

  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [pricePaid, setPricePaid] = useState('')
  const [amountPaid, setAmountPaid] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [transactionRef, setTransactionRef] = useState('')
  const [currentOutstanding, setCurrentOutstanding] = useState(0)

  const calculateNewEndDate = (startStr, durationDays) => {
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

  useEffect(() => {
    async function initRenewalData() {
      if (!isOpen) return
      setLoading(true)
      try {
        const list = await fetchPlans({ status: 'active' })
        setPlans(list)

        // Calculate default start date: Day after current contract end_date
        let defaultStart = new Date().toISOString().split('T')[0]
        if (activeMs?.end_date) {
          const curExp = new Date(activeMs.end_date)
          const dayAfter = new Date(curExp)
          dayAfter.setDate(dayAfter.getDate() + 1)
          const yyyy = dayAfter.getFullYear()
          const mm = String(dayAfter.getMonth() + 1).padStart(2, '0')
          const dd = String(dayAfter.getDate()).padStart(2, '0')
          defaultStart = `${yyyy}-${mm}-${dd}`
        }
        setStartDate(defaultStart)

        // Fetch real-time outstanding due for current membership contract
        let currentDue = 0
        if (activeMs?.id) {
          const finSummary = await fetchMembershipFinancialSummary(activeMs.id)
          if (finSummary) {
            currentDue = finSummary.outstandingDue
          }
        }
        setCurrentOutstanding(currentDue)

        const initialPlan = list.find((p) => p.id === activeMs?.plan_id) || list[0]
        if (initialPlan) {
          const duration = getEffectiveDurationDays(initialPlan)
          const planPrice = Number(initialPlan.price || 0)
          setSelectedPlanId(initialPlan.id)
          setPricePaid(String(planPrice))
          setAmountPaid(String(planPrice))
          calculateNewEndDate(defaultStart, duration)
        }
      } catch (err) {
        console.error('[RenewMembershipModal] Error loading plans:', err)
      } finally {
        setLoading(false)
      }
    }

    initRenewalData()
  }, [isOpen, activeMs])

  const handlePlanChange = (e) => {
    const planId = e.target.value
    setSelectedPlanId(planId)
    const targetPlan = plans.find((p) => p.id === planId)
    if (targetPlan) {
      const duration = getEffectiveDurationDays(targetPlan)
      const planPrice = Number(targetPlan.price || 0)
      setPricePaid(String(planPrice))
      setAmountPaid(String(planPrice))
      calculateNewEndDate(startDate, duration)
    }
  }

  const handleStartDateChange = (e) => {
    const newStart = e.target.value
    setStartDate(newStart)
    const targetPlan = plans.find((p) => p.id === selectedPlanId)
    const duration = getEffectiveDurationDays(targetPlan)
    calculateNewEndDate(newStart, duration)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!member?.id) {
      toast.error('Validation Error', 'Target member missing.')
      return
    }

    if (!selectedPlanId) {
      toast.error('Validation Error', 'Please select a renewal plan.')
      return
    }

    const numericPrice = Math.max(0, Number(pricePaid) || 0)
    const numericPaid = Math.max(0, Number(amountPaid) || 0)

    if (numericPaid > numericPrice) {
      toast.error('Validation Error', 'Amount paid today cannot exceed renewal contract price.')
      return
    }

    setLoading(true)

    try {
      await renewMembership({
        membershipId: currentMembership?.id,
        memberId: member.id,
        planId: selectedPlanId,
        startDate,
        endDate,
        pricePaid: numericPrice,
        amountPaid: numericPaid,
        paymentMethod,
        transactionRef
      })

      const todayStr = new Date().toISOString().split('T')[0]
      const isScheduled = startDate > todayStr

      toast.success(
        isScheduled ? 'Renewal Contract Scheduled' : 'Membership Renewed',
        isScheduled
          ? `Renewal contract scheduled starting ${formatDate(startDate)}. Current active contract remains active until ${formatDate(currentMembership?.end_date)}.`
          : `Successfully renewed membership for ${member.full_name}.`
      )
      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      console.error('[RenewMembershipModal] Submit error:', err)
      toast.error('Renewal Failed', err.message || 'Could not process renewal.')
    } finally {
      setLoading(false)
    }
  }

  const currentPlanName = activeMs?.membership_plans?.name || activeMs?.plan_name || 'Current Membership'
  const currentExpiryText = activeMs?.end_date ? formatDate(activeMs.end_date) : 'Expired / None'
  const todayStr = new Date().toISOString().split('T')[0]
  const isEarlyRenewal = startDate > todayStr && (activeMs?.status === 'active' || !activeMs?.status)

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Renew Membership Subscription"
      description={`Extending membership contract for ${member?.full_name || 'Member'}`}
    >
      {!loading && plans.length === 0 ? (
        <div className="p-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-center space-y-4 my-2">
          <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-foreground">No Active Membership Plans Configured</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              There are currently no active membership plans configured in the system. Please create at least one membership plan before processing subscription renewals.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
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
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Current Membership Header Summary */}
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs space-y-2">
            <div className="flex items-center justify-between font-bold border-b border-amber-500/20 pb-2">
              <span>Current Membership</span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                {currentMembership?.status?.toUpperCase() || 'ACTIVE'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <span className="text-amber-400/70 block uppercase font-medium">Plan</span>
                <span className="font-extrabold text-foreground">{currentPlanName}</span>
              </div>
              <div>
                <span className="text-amber-400/70 block uppercase font-medium">Valid Until</span>
                <span className="font-extrabold text-foreground">{currentExpiryText}</span>
              </div>
              <div>
                <span className="text-amber-400/70 block uppercase font-medium">Current Outstanding</span>
                <span className={`font-extrabold ${currentOutstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {formatCurrency(currentOutstanding)}
                </span>
              </div>
            </div>
          </div>

          {/* Unpaid Dues Warning Card when current membership has an outstanding balance */}
          {currentOutstanding > 0 && (
            <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Previous Membership Unpaid Dues Warning</span>
              </div>
              <p className="text-[11px] text-rose-300/90 leading-relaxed">
                Previous membership has <strong>{formatCurrency(currentOutstanding)}</strong> outstanding balance.
                GymOS maintains strict financial contract isolation — previous dues are <em>not</em> merged into the new contract.
              </p>
            </div>
          )}

          {/* Renewal Plan Selection */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Select Renewal Plan *</label>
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

          {/* Renewal Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">New Start Date *</label>
              <Input
                type="date"
                value={startDate}
                onChange={handleStartDateChange}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">New End Date * (Editable)</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Contract Price & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Renewal Contract Price (₹) *</label>
              <Input
                type="number"
                min="0"
                value={pricePaid}
                onChange={(e) => setPricePaid(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Amount Paid Today (₹) *</label>
              <Input
                type="number"
                min="0"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Payment Method & Transaction Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Payment Method *</label>
              <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
                <option value="cash">Cash</option>
                <option value="upi">UPI / QR Code</option>
                <option value="card">Credit / Debit Card</option>
                <option value="bank_transfer">Bank Transfer / NEFT</option>
                <option value="other">Other / Cheque</option>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Transaction Reference (Optional)</label>
              <Input
                type="text"
                placeholder="UPI Ref / Txn ID / Receipt #"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
              />
            </div>
          </div>

          {/* Renewal Confirmation Review Summary */}
          {(() => {
            const numContractPrice = Number(pricePaid || 0)
            const numAmountPaid = Number(amountPaid || 0)
            const numOutstanding = Math.max(0, numContractPrice - numAmountPaid)
            const paymentStatusText = numOutstanding === 0 && numContractPrice > 0 
              ? 'PAID IN FULL' 
              : (numAmountPaid > 0 ? 'PARTIALLY PAID' : 'UNPAID')
            const newStatusText = isEarlyRenewal ? 'SCHEDULED' : 'ACTIVE'

            return (
              <div className="p-3.5 rounded-xl border border-sky-500/30 bg-slate-950/80 text-sky-200 text-xs space-y-2.5">
                <div className="flex items-center justify-between font-bold border-b border-slate-800 pb-2 text-sky-300">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    <span>Renewal Contract Summary</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded font-extrabold border ${
                      newStatusText === 'SCHEDULED' 
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' 
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    }`}>
                      STATUS: {newStatusText}
                    </span>
                    <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded font-extrabold border ${
                      paymentStatusText === 'PAID IN FULL'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}>
                      {paymentStatusText}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                  <div>
                    <span className="text-slate-400 block uppercase font-semibold text-[10px]">New Contract Period</span>
                    <span className="font-bold text-foreground">{formatDate(startDate)} → {formatDate(endDate)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase font-semibold text-[10px]">Contract Price</span>
                    <span className="font-extrabold text-white font-mono">{formatCurrency(numContractPrice)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase font-semibold text-[10px]">Amount Paid Today</span>
                    <span className="font-extrabold text-emerald-400 font-mono">{formatCurrency(numAmountPaid)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase font-semibold text-[10px]">Outstanding Balance</span>
                    <span className={`font-extrabold font-mono ${numOutstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {formatCurrency(numOutstanding)}
                    </span>
                  </div>
                </div>
              </div>
            )
          })()}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border/40 mt-4">
            <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button size="sm" type="submit" isLoading={loading} className="gap-1.5">
              <RefreshCw className="w-4 h-4" />
              <span>{isEarlyRenewal ? 'Schedule Renewal' : 'Confirm Renewal'}</span>
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
