import { supabase } from '@/lib/supabase'
import { financeErrorMessage, financeErrorCode } from '@/lib/finance'
import { toRupeeString } from '@/lib/money'

// Every money change goes through a database command that checks the role, locks the
// membership, posts the receipt and writes the audit log in one transaction.

export class FinanceError extends Error {
  constructor(error) {
    super(financeErrorMessage(error))
    this.name = 'FinanceError'
    this.code = financeErrorCode(error)
    this.cause = error
  }
}

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new FinanceError(error)
  return data
}

// ---- Commands -------------------------------------------------------------
export function assignOrRenew({
  requestKey, memberId, planId, renewedFromId = null, startDate = null, endDate = null,
  agreedTotal = null, schedule = null, initialPayment = null, notes = null
}) {
  return call('assign_or_renew', {
    p_request_key: requestKey,
    p_member_id: memberId,
    p_plan_id: planId,
    p_renewed_from_id: renewedFromId,
    p_start_date: startDate,
    p_end_date: endDate,
    p_agreed_total: agreedTotal === null || agreedTotal === undefined || agreedTotal === '' ? null : toRupeeString(agreedTotal),
    p_schedule: schedule && schedule.length
      ? schedule.map((s) => ({ due_date: s.dueDate || s.due_date, amount: toRupeeString(s.amount) }))
      : null,
    p_initial_payment: initialPayment && Number(initialPayment.amount) > 0
      ? {
          amount: toRupeeString(initialPayment.amount),
          method: initialPayment.method,
          reference: initialPayment.reference || null,
          paid_at: initialPayment.paidAt || null,
          notes: initialPayment.notes || null
        }
      : null,
    p_notes: notes
  })
}

export function collectPayment({
  requestKey, membershipId, amount, method, instalmentId = null, paidAt = null,
  reference = null, expectedRevision = null, split = true, notes = null
}) {
  return call('collect_payment', {
    p_request_key: requestKey,
    p_membership_id: membershipId,
    p_amount: toRupeeString(amount),
    p_method: method,
    p_instalment_id: instalmentId,
    p_paid_at: paidAt,
    p_reference: reference,
    p_expected_revision: expectedRevision,
    p_split: split,
    p_notes: notes
  })
}

export function applyUnallocatedReceipt({ requestKey, paymentId, instalmentId, amount, reason }) {
  return call('apply_unallocated_receipt', {
    p_request_key: requestKey, p_payment_id: paymentId, p_instalment_id: instalmentId,
    p_amount: toRupeeString(amount), p_reason: reason
  })
}

export const setInstalmentDueDate = (instalmentId, dueDate, reason) =>
  call('set_instalment_due_date', { p_instalment_id: instalmentId, p_due_date: dueDate, p_reason: reason })

export const confirmLegacyContract = (membershipId, reason) =>
  call('confirm_legacy_contract', { p_membership_id: membershipId, p_reason: reason })

export const resolveReconciliationException = (exceptionId, resolution) =>
  call('resolve_reconciliation_exception', { p_exception_id: exceptionId, p_resolution: resolution })

// ---- Reads ----------------------------------------------------------------
export const listDues = ({ asOf = null, bucket = 'actionable', search = null, limit = 50, cursor = null, memberId = null } = {}) =>
  call('list_dues', { p_as_of: asOf, p_bucket: bucket, p_search: search || null, p_limit: limit, p_cursor: cursor, p_member_id: memberId })

export const duesSummary = (asOf = null) => call('dues_summary', { p_as_of: asOf })

export const listRenewals = ({ asOf = null, days = 7, lapsedDays = 7 } = {}) =>
  call('list_renewals', { p_as_of: asOf, p_days: days, p_lapsed_days: lapsedDays })

export const ownerSummary = (from = null, to = null) => call('owner_summary', { p_from: from, p_to: to })

export const collectionSeries = (from, to, grain = 'day') =>
  call('collection_series', { p_from: from, p_to: to, p_grain: grain })

export const listReceipts = ({ from = null, to = null, method = null, status = null, search = null, limit = 50, cursor = null, membershipId = null } = {}) =>
  call('list_receipts', {
    p_from: from, p_to: to, p_method: method && method !== 'all' ? method : null,
    p_status: status && status !== 'all' ? status : null, p_search: search || null,
    p_limit: limit, p_cursor: cursor, p_membership_id: membershipId
  })

export const listReconciliationExceptions = (state = 'open', limit = 100) =>
  call('list_reconciliation_exceptions', { p_state: state, p_limit: limit })

export const memberContracts = (memberId) => call('member_contracts', { p_member_id: memberId })

export const memberEntitlement = (memberId, on = null) =>
  call('member_entitlement', { p_member_id: memberId, p_on: on })

export const operationsSummary = () => call('operations_summary', {})

// Calls, chats opened, promises and notes for one member (owner, admin, desk)
export const memberContactHistory = (memberId, limit = 100) =>
  call('member_contact_history', { p_member_id: memberId, p_limit: limit })
