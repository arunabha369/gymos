import { addDays, businessDate, formatBusinessDate } from './businessDate.js'
import { fromPaise, toPaise } from './money.js'

const periods = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365 }

// Calendar dates are inclusive in controls, half-open timestamps in PostgreSQL.
export function gymPeriod(period, today = businessDate(), start, end) {
  let from = today
  let to = today
  if (period === 'yesterday') from = to = addDays(today, -1)
  else if (period === 'week') from = addDays(today, -((new Date(today).getUTCDay() + 6) % 7))
  else if (period === 'month') from = today.slice(0, 8) + '01'
  else if (period === 'custom') {
    if (!start || !end || start > end) throw new Error('Choose a valid start and end date.')
    from = start
    to = end
  } else if (periods[period]) from = addDays(today, 1 - periods[period])
  else if (period !== 'today') throw new Error('Unknown reporting period.')
  return {
    from, to,
    start: from + 'T00:00:00+05:30',
    until: addDays(to, 1) + 'T00:00:00+05:30',
    label: from === to ? formatBusinessDate(from) : `${formatBusinessDate(from)} – ${formatBusinessDate(to)}`
  }
}

export function collectionBreakdown(methods) {
  const amounts = methods.map(row => toPaise(row.amount))
  const total = amounts.reduce((sum, n) => sum + n, 0)
  return methods.map((row, i) => ({
    name: (row.method || 'other').replaceAll('_', ' ').toUpperCase(),
    count: Number(row.count),
    amount: fromPaise(amounts[i]),
    value: total ? amounts[i] * 100 / total : 0
  }))
}

export function renewalScope(rows, scope) {
  return ['expiring', 'lapsed'].includes(scope) ? rows.filter(row => row.state === scope) : rows
}

// Always ask for the exact count. A host can cap a response below our requested page size.
export async function readAllVisits(readPage) {
  const rows = []
  let expected
  do {
    const { data, count, error } = await readPage(rows.length, rows.length + 499)
    if (error) throw error
    if (expected == null) expected = count
    if (!Number.isInteger(count) || expected !== count || !data || (!data.length && count > rows.length)) {
      throw new Error('Attendance changed while loading. Please retry.')
    }
    rows.push(...data)
  } while (rows.length < expected)
  if (rows.length !== expected || new Set(rows.map(row => row.id)).size !== expected) {
    throw new Error('Attendance changed while loading. Please retry.')
  }
  return rows
}
