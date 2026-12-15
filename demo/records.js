import { addDays, businessDate, daysBetween } from '../src/lib/businessDate.js'

// Move the whole example, including reminder wording, by the same number of
// Kolkata calendar days. Birthdays and receipt identifiers stay unchanged.
export function sampleCalendar(today = businessDate()) {
  const offset = daysBetween('2026-12-15', today)
  const dates = new Map()
  function shift(day) {
    if (!dates.has(day)) dates.set(day, addDays(day, offset))
    return dates.get(day)
  }
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  return text => {
    if (!offset) return JSON.parse(text)
    const moved = text.replace(/"(202[5-8]-\d\d-\d\d)(?=T|")/g, (_, date) => '"' + shift(date))
    return JSON.parse(moved.replace(/\b(\d\d) ([A-Z][a-z]{2}) (202[5-8])\b/g, (original, d, m, y) => {
      const month = months.indexOf(m) + 1
      if (!month) return original
      const [year, mm, day] = shift([y, String(month).padStart(2, '0'), d].join('-')).split('-')
      return [day, months[Number(mm) - 1], year].join(' ')
    }))
  }
}

const includes = (row, keys, term) => !term || keys.some(key =>
  String(row[key] ?? '').toLowerCase().includes(term.trim().toLowerCase()))
const received = rows => rows.filter(row => row.is_cash_in)
const total = rows => rows.reduce((sum, row) => sum + Number(row.amount), 0)

function range(data, args) {
  const to = args.p_to || data.owner.business_date
  const from = args.p_from || to.slice(0, 8) + '01'
  const rows = data.receipts.filter(r => args.p_membership_id
    ? r.membership_id === args.p_membership_id
    : r.business_date >= from && r.business_date <= to)
  return { rows, from, to }
}

export function summary(data, args) {
  const { rows, from, to } = range(data, args)
  const paid = received(rows)
  const gross = total(paid)
  const methods = [...new Set(paid.map(r => r.payment_method))].map(method => {
    const payments = paid.filter(r => r.payment_method === method)
    return { method, count: payments.length, amount: total(payments) }
  }).sort((a, b) => b.amount - a.amount)
  return {
    ...data.owner, methods, range: { ...data.owner.range, from, to },
    collections: { ...data.owner.collections, receipts: paid.length, gross, net: gross }
  }
}

function page(rows, { p_cursor, p_limit = 50 }) {
  const start = Number(p_cursor?.offset || 0)
  const end = start + p_limit
  return { rows: rows.slice(start, end), next_cursor: end < rows.length ? { offset: end } : null }
}

export function receiptPage(data, args) {
  const { rows, from, to } = range(data, args)
  const filtered = rows.filter(r =>
    (!args.p_method || r.payment_method === args.p_method) &&
    (!args.p_status || r.status === args.p_status) &&
    includes(r, ['member_name', 'member_code', 'receipt_number', 'transaction_ref'], args.p_search))
  const paid = received(rows)
  return {
    from, to, scope: 'all', ...page(filtered, args),
    totals: {
      gross_in_range: total(paid), receipts_in_range: paid.length,
      filtered_rows: filtered.length, filtered_subtotal: total(received(filtered)), excluded: {}
    }
  }
}

export function duesPage(data, args) {
  const rows = data.dues.rows.filter(row => {
    if (args.p_member_id && row.member_id !== args.p_member_id) return false
    if (!includes(row, ['member_name', 'member_code', 'phone'], args.p_search)) return false
    const due = ['overdue', 'due_today'].includes(row.bucket)
    switch (args.p_bucket) {
      case 'actionable': return due && !row.hold_reason
      case 'followup': return due
      case 'all': case undefined: return true
      default: return args.p_bucket === row.bucket
    }
  })
  return { ...data.dues, ...page(rows, args), total_rows: rows.length }
}
