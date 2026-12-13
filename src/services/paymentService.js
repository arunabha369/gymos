import { supabase } from '@/lib/supabase'
import { collectPayment, listDues, listReceipts, memberContracts } from '@/services/financeService'
import { newRequestKey } from '@/lib/finance'
import { businessDate } from '@/lib/businessDate'

/**
 * Payment Service. Reads come from database views that apply the money rules
 * (received = completed + partial); writes go through collect_payment only.
 */

function receiptRowToPayment(r) {
  return {
    ...r,
    members: r.member_id ? { id: r.member_id, full_name: r.member_name, member_code: r.member_code } : null,
    memberships: r.membership_id ? { id: r.membership_id, membership_plans: { name: r.plan_name } } : null
  }
}

// One page of receipts plus totals for the whole filtered range (never just the visible page)
export async function fetchReceiptsPage(filters = {}) {
  const res = await listReceipts(filters)
  return { ...res, rows: (res.rows || []).map(receiptRowToPayment) }
}

// A summary can cover more than 2,000 items. Never silently truncate its list or CSV.
async function readLedgerPages(fetchPage) {
  const rows = []
  const seen = new Set()
  let cursor = null
  do {
    const page = await fetchPage(cursor)
    rows.push(...page.rows)
    cursor = page.next_cursor
    if (cursor) {
      const key = JSON.stringify(cursor)
      if (seen.has(key)) throw new Error('The ledger changed while loading. Please retry.')
      seen.add(key)
    }
  } while (cursor)
  return rows
}

export async function fetchPayments({ search = '', method = 'all', status = 'all', from = null, to = null } = {}) {
  return readLedgerPages(cursor => fetchReceiptsPage({ search, method, status, from, to, limit: 200, cursor }))
}

export async function fetchMemberPaymentHistory(memberId) {
  if (!memberId) return []
  const { data, error } = await supabase
    .from('payments')
    .select(`
      *,
      memberships (id, start_date, end_date, price_paid, membership_plans(name, price))
    `)
    .eq('member_id', memberId)
    .order('paid_at', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[paymentService] Error fetching member payment history:', error)
    throw new Error('Could not load this member\'s receipts.')
  }
  return data || []
}

/**
 * Balance of one membership as the database sees it, with its instalments.
 * financialState: 'paid' | 'partially_paid' | 'unpaid' | 'complimentary'
 */
export async function fetchMembershipFinancialSummary(membershipId) {
  if (!membershipId) return null
  const { data: ms, error } = await supabase
    .from('memberships')
    .select('id, member_id, plan_id, start_date, end_date, price_paid, status, membership_plans(*), members(*)')
    .eq('id', membershipId)
    .single()
  if (error || !ms) throw new Error('Could not load this membership\'s balance.')

  const contracts = await memberContracts(ms.member_id)
  const c = (contracts || []).find((x) => x.membership_id === membershipId)
  if (!c) throw new Error('Could not load this membership\'s balance.')

  const contractAmount = Number(c.agreed_total || 0)
  const totalPaid = Number(c.received || 0)
  const outstandingDue = Number(c.outstanding || 0)
  const financialState = contractAmount === 0
    ? 'complimentary'
    : outstandingDue <= 0 ? 'paid' : totalPaid > 0 ? 'partially_paid' : 'unpaid'

  return {
    membershipId: ms.id,
    member: ms.members,
    membership: ms,
    planName: c.plan_name || ms.membership_plans?.name || 'Membership',
    contractAmount,
    totalPaid,
    outstandingDue,
    financialState,
    isFullyPaid: financialState === 'paid' || financialState === 'complimentary',
    balanceRevision: c.balance_revision,
    hasSchedule: c.has_schedule,
    confirmationState: c.confirmation_state,
    discountAmount: Number(c.discount_amount || 0),
    planPrice: Number(c.plan_price_snapshot || ms.membership_plans?.price || contractAmount),
    instalments: c.instalments || []
  }
}

/**
 * Money still owed, one row per instalment, in the old shape used by Payments and Reports.
 * Throws on failure so a screen never shows ₹0 when the read failed.
 */
export async function fetchPendingDues({ bucket = 'all', search = null } = {}) {
  const rows = await readLedgerPages(cursor => listDues({ bucket, search, limit: 200, cursor }))
  return rows.map((r) => ({
    ...r,
    membershipId: r.membership_id,
    instalmentId: r.instalment_id,
    member: { id: r.member_id, full_name: r.member_name, member_code: r.member_code, phone: r.phone },
    membership: { id: r.membership_id, end_date: r.term_end },
    planName: r.plan_name || 'Membership',
    totalPrice: Number(r.amount),
    paidAmount: Number(r.amount) - Number(r.remaining),
    dueAmount: Number(r.remaining),
    dueDate: r.due_date,
    status: r.bucket
  }))
}

// Receipt numbers are now issued by the database when a payment is saved
export async function generateUniqueReceiptNumber() {
  return null
}

/**
 * Records money against a membership. The database checks the balance under a lock,
 * gives the next receipt number and writes the receipt snapshot in the same step.
 * Pass the same requestKey again (for example after a network error) and you get the
 * same receipt back instead of a second one.
 */
export async function recordPayment(paymentData) {
  if (!paymentData.membership_id) throw new Error('Choose the membership this payment is for.')
  const paidDay = paymentData.paid_on || null
  const res = await collectPayment({
    requestKey: paymentData.request_key || newRequestKey('pay'),
    membershipId: paymentData.membership_id,
    amount: paymentData.amount,
    method: (paymentData.payment_method || 'cash').toLowerCase(),
    instalmentId: paymentData.instalment_id || null,
    paidAt: paidDay && paidDay !== businessDate() ? `${paidDay}T12:00:00+05:30` : null,
    reference: paymentData.transaction_ref ? paymentData.transaction_ref.trim() : null,
    expectedRevision: paymentData.expected_revision ?? null,
    split: paymentData.split !== false,
    notes: paymentData.notes || null
  })
  const snap = res.receipt_snapshot || {}
  return {
    ...res,
    id: res.payment_id,
    member_id: res.member_id,
    membership_id: res.membership_id,
    payment_method: snap.payment_breakdown?.payment_method,
    transaction_ref: snap.payment_breakdown?.transaction_ref,
    members: snap.member_info,
    memberships: { id: res.membership_id, membership_plans: { name: snap.membership_info?.plan_name } }
  }
}
