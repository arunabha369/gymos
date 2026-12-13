// Shared rules for the money screens: request keys, plain-language errors and labels.

export function newRequestKey(prefix = 'req') {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${prefix}-${rand}`
}

const ERROR_TEXT = {
  PERMISSION_DENIED: 'Your account is not allowed to do this.',
  NOTHING_DUE: 'Nothing is owed on this membership any more. Someone may have just recorded it, so refresh to see the latest.',
  AMOUNT_EXCEEDS_BALANCE: 'That is more than what is still owed. Refresh to see the latest balance.',
  AMOUNT_INVALID: 'Enter an amount above ₹0 with at most two decimals.',
  METHOD_INVALID: 'Choose cash, UPI, card, bank transfer or other.',
  REFERENCE_REQUIRED: 'UPI, card and bank transfer payments need a reference number.',
  IDEMPOTENCY_CONFLICT: 'This form was already submitted with different details. Close it and start again.',
  ALREADY_RENEWED: 'This membership has already been renewed.',
  OVERLAPPING_TERM: 'The new term overlaps a term this member already has.',
  SCHEDULE_MISMATCH: 'The instalments must add up to the agreed price.',
  STALE_BALANCE: 'The balance changed while this was open. Refresh and try again.',
  STALE_DRAFT: 'The balance changed after this message was made. Open a fresh preview.',
  CONTRACT_CANCELLED: 'This membership was cancelled.',
  CONTRACT_NOT_FOUND: 'This membership could not be found.',
  MEMBER_NOT_FOUND: 'This member could not be found.',
  PLAN_NOT_FOUND: 'This plan could not be found.',
  DATE_INVALID: 'Check the dates.',
  REASON_REQUIRED: 'Give a short reason.',
  REVIEW_INCOMPLETE: 'Give every instalment a due date before confirming.',
  CONSENT_SOURCE_REQUIRED: 'Note how the member agreed to messages.',
  INVALID_PHONE: 'This member has no valid mobile number.',
  FILTER_INVALID: 'That filter is not valid.',
  WEBSITE_DISABLED: 'The public website is switched off.',
  RATE_LIMITED: 'Too many enquiries from this number. Try again in an hour.',
  DUPLICATE_REFERENCE: 'This reference number is already on another receipt. Check it before saving again.',
  DISCOUNT_NEEDS_APPROVAL: 'This discount needs the owner\'s approval.',
  MEMBER_SUSPENDED: 'This member is suspended.',
  DATES_INVALID: 'The end date must be on or after the start date.',
  PLAN_INVALID: 'This plan cannot be used.',
  NO_SCHEDULE: 'This membership has no payment schedule yet. An owner or admin needs to review it.',
  PAID_AT_INVALID: 'The payment date cannot be in the future.',
  PREDECESSOR_INVALID: 'The membership being renewed belongs to someone else or was cancelled.',
  ALLOCATION_INVALID: 'That amount cannot be applied to this instalment.',
  INSTALMENT_NOT_FOUND: 'This instalment could not be found.',
  REQUEST_KEY_REQUIRED: 'The form was not set up correctly. Close it and open it again.'
}

export function financeErrorMessage(error) {
  if (!error) return 'Something went wrong.'
  const raw = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`
  const code = Object.keys(ERROR_TEXT).find((k) => raw.includes(k))
  if (code) return ERROR_TEXT[code] + (error.details && !ERROR_TEXT[code].includes(error.details) ? ` ${error.details}` : '')
  if (error.code === '42501') return ERROR_TEXT.PERMISSION_DENIED
  if (/Failed to fetch|NetworkError/i.test(raw)) return 'Could not reach the server. Nothing was saved; try again.'
  return error.message || 'Something went wrong.'
}

export function financeErrorCode(error) {
  const raw = `${error?.message || ''} ${error?.details || ''}`
  return Object.keys(ERROR_TEXT).find((k) => raw.includes(k)) || error?.code || 'UNKNOWN'
}

export const BUCKET_LABELS = {
  overdue: 'Overdue',
  due_today: 'Due today',
  future: 'Upcoming',
  undated: 'Needs a due date',
  actionable: 'To follow up'
}

export const HOLD_LABELS = {
  needs_review: 'Needs review',
  reconciliation: 'Check payments',
  promised: 'Promised to pay',
  snoozed: 'Snoozed'
}

export const BLOCK_LABELS = {
  NOTHING_DUE: 'Nothing is owed now',
  NEEDS_REVIEW: 'The amount needs review first',
  RECONCILIATION: 'Payments for this member need checking first',
  PROMISED: 'The member promised a date that has not passed',
  SNOOZED: 'Snoozed',
  ALREADY_RENEWED: 'Already renewed',
  INVALID_PHONE: 'No valid mobile number',
  OPTED_OUT: 'The member asked not to get messages',
  NO_CONSENT: 'No message consent recorded yet',
  NUMBER_CHANGED: 'The number changed since consent was given',
  GYM_NAME_UNVERIFIED: 'Set the gym name in Settings first',
  OUTSIDE_WINDOW: 'Messages go only between 10 AM and 6 PM',
  DAILY_LIMIT: 'Already contacted today'
}

export const EXCEPTION_LABELS = {
  overpayment: 'Paid more than the price',
  unverified_zero_total: 'Price shows ₹0',
  unallocated_receipt: 'Receipt not linked to a membership',
  orphan_payment: 'Receipt for a missing membership',
  legacy_refunded: 'Refund recorded in old data',
  duplicate_reference: 'Same reference used twice',
  overlapping_terms: 'Two terms overlap'
}
