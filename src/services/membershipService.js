import { supabase } from '@/lib/supabase'
import { assignOrRenew } from '@/services/financeService'
import { newRequestKey } from '@/lib/finance'
import { businessDate, contractDisplayStatus } from '@/lib/businessDate'

/**
 * Kept for older callers. Term status is now worked out from dates when a screen reads it,
 * so opening a page never writes to the database.
 */
export async function evaluateAndUpdateMembershipStatuses() {
  return undefined
}

export async function fetchMemberships({ memberId = null, status = 'all' } = {}) {
  let query = supabase
    .from('memberships')
    .select(`
      id,
      member_id,
      start_date,
      end_date,
      price_paid,
      status,
      confirmation_state,
      renewed_from_id,
      balance_revision,
      created_at,
      members (id, full_name, member_code, phone),
      membership_plans (id, name, duration_days, price, features)
    `)
    .order('end_date', { ascending: false })

  if (memberId) query = query.eq('member_id', memberId)

  const { data, error } = await query
  if (error) {
    console.error('[membershipService] Error fetching memberships:', error)
    throw new Error('Could not load memberships. Nothing has been changed.')
  }

  const today = businessDate()
  const rows = data || []
  const successorOf = new Set(rows.filter((r) => r.renewed_from_id && r.status !== 'cancelled').map((r) => r.renewed_from_id))
  const withStatus = rows.map((r) => {
    const display = contractDisplayStatus({ ...r, has_successor: successorOf.has(r.id) }, today)
    return { ...r, stored_status: r.status, status: display, display_status: display }
  })
  return status && status !== 'all' ? withStatus.filter((r) => r.status === status) : withStatus
}

function pick(params, ...names) {
  for (const n of names) if (params[n] !== undefined && params[n] !== null && params[n] !== '') return params[n]
  return undefined
}

function toResult(res) {
  // Shape kept close to the old row so existing screens keep working
  return {
    ...res,
    id: res.membership_id,
    price_paid: res.agreed_total,
    receipt: res.payment?.receipt_snapshot ? res.payment : null
  }
}

/**
 * Creates a membership term, its payment schedule and (optionally) the first receipt in one step.
 * If any part fails, nothing is saved.
 */
export async function assignMembership(params) {
  const memberId = pick(params, 'memberId', 'member_id')
  const planId = pick(params, 'planId', 'plan_id')
  if (!memberId) throw new Error('Choose a member.')
  if (!planId) throw new Error('Choose a membership plan.')

  const agreedTotal = pick(params, 'finalAmount', 'pricePaid', 'price_paid')
  const amountPaid = pick(params, 'amountPaid')
  const res = await assignOrRenew({
    requestKey: params.requestKey || newRequestKey('assign'),
    memberId,
    planId,
    startDate: pick(params, 'startDate', 'start_date') || null,
    endDate: pick(params, 'endDate', 'end_date') || null,
    agreedTotal: agreedTotal ?? null,
    schedule: params.schedule || null,
    initialPayment: Number(amountPaid) > 0
      ? {
          amount: amountPaid,
          method: pick(params, 'paymentMethod', 'payment_method') || 'cash',
          reference: (pick(params, 'transactionRef', 'transaction_ref') || '').trim() || null,
          // A back-dated payment is placed at noon IST on that day; today's uses the server clock
          paidAt: params.paymentDate && params.paymentDate !== businessDate() ? `${params.paymentDate}T12:00:00+05:30` : null
        }
      : null,
    notes: params.notes || null
  })
  return toResult(res)
}

/**
 * Renews a term. The new term starts the day after the old one ends (or today if it lapsed),
 * and the old term and the new one are saved together with any first payment.
 */
export async function renewMembership(membershipIdOrParams, options = {}) {
  const params = typeof membershipIdOrParams === 'string'
    ? { ...options, membershipId: membershipIdOrParams }
    : { ...(membershipIdOrParams || {}) }

  const renewedFromId = pick(params, 'membershipId', 'membership_id', 'id')
  let memberId = pick(params, 'memberId', 'member_id')
  let planId = pick(params, 'planId', 'plan_id')
  if (renewedFromId && (!memberId || !planId)) {
    const { data } = await supabase.from('memberships').select('member_id, plan_id').eq('id', renewedFromId).single()
    memberId = memberId || data?.member_id
    planId = planId || data?.plan_id
  }
  if (!memberId) throw new Error('Choose a member.')
  if (!planId) throw new Error('Choose a membership plan.')

  const agreedTotal = pick(params, 'finalAmount', 'pricePaid', 'price_paid')
  const amountPaid = pick(params, 'amountPaid')
  const res = await assignOrRenew({
    requestKey: params.requestKey || newRequestKey('renew'),
    memberId,
    planId,
    renewedFromId: renewedFromId || null,
    startDate: pick(params, 'startDate', 'start_date') || null,
    endDate: pick(params, 'endDate', 'end_date') || null,
    agreedTotal: agreedTotal ?? null,
    schedule: params.schedule || null,
    initialPayment: Number(amountPaid) > 0
      ? {
          amount: amountPaid,
          method: pick(params, 'paymentMethod', 'payment_method') || 'cash',
          reference: (pick(params, 'transactionRef', 'transaction_ref') || '').trim() || null
        }
      : null,
    notes: params.notes || null
  })
  return toResult(res)
}

export { fetchMemberships as fetchMemberMemberships }
