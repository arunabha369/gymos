// One ordered history for a member: joining, memberships and renewals, visits, payments,
// due dates, calls, promises and notes. Pure function so it can be tested without a browser.
import { businessDate, formatBusinessDate } from './businessDate.js'
import { isCashIn } from './money.js'

const CONTACT_LABELS = {
  chat_opened: 'WhatsApp chat opened (not proof of delivery)',
  contacted_manually: 'Contacted',
  callback: 'Asked for a callback',
  promised: 'Promised to pay',
  snoozed: 'Follow-up snoozed',
  wrong_number: 'Marked wrong number',
  opt_out: 'Opted out of reminders',
  note: 'Note'
}

const day = (v) => (v ? String(v).slice(0, 10) : null)
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * @param {object} input
 * @param {object} input.member members row (joined_date, created_at)
 * @param {Array} [input.memberships] memberships rows with membership_plans
 * @param {Array} [input.payments] payments rows
 * @param {Array} [input.attendance] attendance_logs rows
 * @param {Array} [input.contracts] member_contracts() rows (instalments with remaining)
 * @param {Array} [input.contacts] member_contact_history() rows
 * @param {boolean} [input.includeMoney] false for roles that may not see money
 * @param {string} [input.today] business date YYYY-MM-DD
 * @returns {Array<{id: string, kind: string, at: string, date: string, title: string, detail?: string, tone?: string}>}
 */
export function buildMemberTimeline({
  member, memberships = [], payments = [], attendance = [], contracts = [], contacts = [],
  includeMoney = true, today = null
} = {}) {
  const events = []
  if (!member) return events
  const joined = member.joined_date || member.created_at
  if (joined) events.push({ id: `join-${member.id}`, kind: 'join', at: String(joined), title: 'Joined the gym' })

  for (const ms of memberships || []) {
    const plan = ms.membership_plans?.name || ms.plan_name_snapshot || 'Membership'
    if (ms.start_date) {
      events.push({
        id: `ms-start-${ms.id}`, kind: ms.renewed_from_id ? 'renewal' : 'membership', at: String(ms.start_date),
        title: ms.renewed_from_id ? `Renewed: ${plan} starts` : `${plan} starts`,
        detail: ms.end_date ? `Runs to ${formatBusinessDate(ms.end_date)}` : undefined
      })
    }
    if (ms.status === 'frozen' || ms.frozen_at) {
      events.push({ id: `ms-freeze-${ms.id}`, kind: 'freeze', at: String(ms.frozen_at || ms.updated_at || ms.start_date), title: `${plan} frozen` })
    }
    if (ms.status === 'cancelled') {
      events.push({ id: `ms-cancel-${ms.id}`, kind: 'membership', at: String(ms.updated_at || ms.end_date || ms.start_date), title: `${plan} cancelled`, tone: 'muted' })
    } else if (ms.end_date && (!today || day(ms.end_date) <= today)) {
      events.push({ id: `ms-end-${ms.id}`, kind: 'membership', at: String(ms.end_date), title: `${plan} ended` })
    }
  }

  for (const v of attendance || []) {
    if (!v.check_in_time) continue
    events.push({ id: `visit-${v.id}`, kind: 'visit', at: String(v.check_in_time), title: 'Visited',
      detail: v.check_out_time ? 'Checked in and out' : undefined })
  }

  if (includeMoney) {
    for (const p of payments || []) {
      const at = p.paid_at || p.created_at
      if (!at) continue
      const counted = isCashIn(p.status)
      events.push({
        id: `pay-${p.id}`, kind: 'payment', at: String(at),
        title: counted ? `Paid ${rupees(p.amount)}` : `Payment ${p.status}: ${rupees(p.amount)} (not counted)`,
        detail: [p.payment_method || p.method, p.receipt_number].filter(Boolean).join(' · ') || undefined,
        tone: counted ? 'positive' : 'muted'
      })
    }
    for (const c of contracts || []) {
      for (const i of c.instalments || []) {
        if (!(Number(i.remaining) > 0)) continue
        if (!i.due_date) {
          events.push({ id: `due-${i.id}`, kind: 'due', at: String(c.start_date || joined), title: `${rupees(i.remaining)} owed with no due date`, tone: 'attention' })
          continue
        }
        const late = today && day(i.due_date) < today
        events.push({
          id: `due-${i.id}`, kind: 'due', at: String(i.due_date),
          title: `${rupees(i.remaining)} ${late ? 'was due' : 'due'} (instalment ${i.ordinal})`,
          detail: c.plan_name || undefined, tone: late ? 'negative' : 'attention'
        })
      }
    }
    for (const e of contacts || []) {
      events.push({
        id: `contact-${e.id}`, kind: 'contact', at: String(e.at),
        title: CONTACT_LABELS[e.outcome] || e.outcome,
        detail: [
          e.outcome === 'promised' && e.promise_date ? `by ${formatBusinessDate(e.promise_date)}` : null,
          e.outcome === 'snoozed' && e.snooze_until ? `until ${formatBusinessDate(e.snooze_until)}` : null,
          e.notes, e.actor_name ? `by ${e.actor_name}` : null
        ].filter(Boolean).join(' · ') || undefined
      })
    }
  }

  for (const e of events) e.date = e.at.includes('T') ? businessDate(e.at) : day(e.at)
  // Newest first; ties keep a stable order by id
  events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id.localeCompare(b.id)))
  return events
}
