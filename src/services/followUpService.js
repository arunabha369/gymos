import { supabase } from '@/lib/supabase'
import { FinanceError } from '@/services/financeService'

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new FinanceError(error)
  return data
}

// Builds the message and the wa.me link. Nothing is sent: staff open the chat themselves.
export const reminderPreview = (kind, subjectId, language = null) =>
  call('reminder_preview', { p_kind: kind, p_subject_id: subjectId, p_language: language })

// Records what staff did. 'chat_opened' means the chat was opened, never that it was delivered.
export function logContact({
  requestKey, kind, subjectId, outcome, channel = 'whatsapp', notes = null, promiseDate = null,
  snoozeUntil = null, callbackAt = null, balanceRevision = null, language = null, templateKey = null
}) {
  return call('log_contact', {
    p_request_key: requestKey, p_kind: kind, p_subject_id: subjectId, p_outcome: outcome,
    p_channel: channel, p_notes: notes, p_promise_date: promiseDate, p_snooze_until: snoozeUntil,
    p_callback_at: callbackAt, p_balance_revision: balanceRevision, p_language: language,
    p_template_key: templateKey
  })
}

export function setCommunicationPreference({
  memberId, purpose = 'dues', language = 'en', channel = 'whatsapp', payerVerified = false,
  optInSource, noticeVersion = 'm1-v1'
}) {
  return call('set_communication_preference', {
    p_member_id: memberId, p_purpose: purpose, p_language: language, p_channel: channel,
    p_payer_verified: payerVerified, p_opt_in_source: optInSource, p_notice_version: noticeVersion
  })
}

export const setTrainerAssignment = (trainerId, memberId, active = true) =>
  call('set_trainer_assignment', { p_trainer_id: trainerId, p_member_id: memberId, p_active: active })

export const CONTACT_OUTCOMES = [
  { value: 'contacted_manually', label: 'Spoke to them (call or in person)' },
  { value: 'promised', label: 'Promised to pay on a date' },
  { value: 'callback', label: 'Call back later' },
  { value: 'snoozed', label: 'Snooze for now' },
  { value: 'wrong_number', label: 'Wrong number' },
  { value: 'opt_out', label: 'Asked not to be messaged' },
  { value: 'note', label: 'Just a note' }
]
