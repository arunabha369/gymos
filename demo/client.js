// Read-only adapter compiled exclusively into the public demo. All queries are
// evaluated locally. Large records load from static chunks only when needed.
import raw from './fixtures/data.json.gz'
import { sampleCalendar, summary, duesPage, receiptPage } from './records.js'
import { SampleQuery } from './query.js'
import { user } from './auth.js'

const parse = sampleCalendar()
const data = parse(raw)
const { tables } = data
const byId = rows => new Map(rows.map(row => [row.id, row]))
const members = byId(tables.members)
const plans = byId(tables.membership_plans)
const trainers = byId(tables.trainers)
const memberships = byId(tables.memberships)

function normalizeDates(row) {
  for (const key of Object.keys(row)) {
    if (key.endsWith('_date') && row[key]) row[key] = row[key].slice(0, 10)
  }
  return row
}
for (const rows of Object.values(tables)) rows.forEach(normalizeDates)
for (const member of members.values()) member.qr_token = 'sample-' + member.member_code
for (const row of memberships.values()) {
  row.members = members.get(row.member_id)
  row.membership_plans = plans.get(row.plan_id)
}
for (const row of tables.enquiries) row.membership_plans = plans.get(row.interested_plan_id)
for (const row of [...tables.appointments, ...tables.trainer_member_assignments]) {
  row.members = members.get(row.member_id)
  row.trainers = trainers.get(row.trainer_id)
}
tables.appointment_notifications = []
tables.member_documents = []

function lazy(load) {
  let pending
  return () => pending ??= load().then(module => parse(module.default))
}
const visits = lazy(() => import('./fixtures/visits.json.gz'))
const trainerVisits = lazy(() => import('./fixtures/trainer.json.gz'))
const snapshots = lazy(() => import('./fixtures/receipts.json.gz'))
const details = lazy(() => import('./fixtures/members.json.gz'))
const drafts = lazy(() => import('./fixtures/drafts.json.gz'))

async function readTable(name) {
  if (Object.hasOwn(tables, name)) return tables[name]
  if (name === 'attendance_logs') {
    tables[name] = (await visits()).map(([member_id, membership_id, check_in_time, check_out_time, access_method], i) => ({
      id: 'visit-' + i, member_id, membership_id, check_in_time, check_out_time, access_method,
      members: members.get(member_id), memberships: memberships.get(membership_id), created_at: check_in_time
    }))
  } else if (name === 'trainer_attendance') {
    tables[name] = (await trainerVisits()).map(row => ({ ...normalizeDates(row), trainers: trainers.get(row.trainer_id) }))
  } else if (name === 'payments') {
    const receipts = await snapshots()
    tables[name] = data.receipts.map(row => ({
      ...row, members: members.get(row.member_id), memberships: memberships.get(row.membership_id),
      created_at: row.paid_at, receipt_snapshot: receipts[row.id]
    }))
  } else throw new Error('Unknown demo table: ' + name)
  return tables[name]
}

async function read(fn, args) {
  switch (fn) {
    case 'operations_summary': return data.operations
    case 'owner_summary': return summary(data, args)
    case 'dues_summary': return data.owner.dues
    case 'collection_series': return data.series
    case 'list_reconciliation_exceptions': return []
    case 'list_dues': return duesPage(data, args)
    case 'list_renewals': return {
      ...data.renewals, rows: data.renewals.rows.filter(row =>
        row.days_left >= -(args.p_lapsed_days ?? 7) && row.days_left < (args.p_days ?? 7))
    }
    case 'member_contracts':
    case 'member_entitlement':
    case 'member_contact_history':
      return (await details())[args.p_member_id]?.[fn] ?? (fn === 'member_entitlement' ? null : [])
    case 'reminder_preview': {
      const preview = (await drafts())[args.p_subject_id]
      return preview?.[args.p_language || preview.preferred]
    }
    case 'list_receipts': {
      const page = receiptPage(data, args)
      const receipts = await snapshots()
      return { ...page, rows: page.rows.map(row => ({ ...row, receipt_snapshot: receipts[row.id] })) }
    }
    default: return blocked()
  }
}

export function blocked() {
  window.dispatchEvent(new Event('demo-read-only'))
  throw new Error('Read-only demo. Nothing was saved.')
}

export const supabase = {
  from: name => Object.assign(new SampleQuery(() => readTable(name)), {
    insert: blocked, upsert: blocked, update: blocked, delete: blocked
  }),
  rpc: async (fn, args = {}) => ({ data: await read(fn, args), error: null }),
  auth: { getUser: async () => ({ data: { user } }), updateUser: blocked },
  storage: { from: () => ({ upload: blocked, remove: blocked, getPublicUrl: () => ({ data: { publicUrl: null } }) }) }
}
