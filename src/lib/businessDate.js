// The gym's business day is the calendar day in Asia/Kolkata, never the browser's or UTC day.
export const GYM_TIME_ZONE = 'Asia/Kolkata'

export function businessDate(at = new Date(), timeZone = GYM_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(at instanceof Date ? at : new Date(at))
  const get = (t) => parts.find((p) => p.type === t).value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export function daysBetween(fromIso, toIso) {
  const a = Date.UTC(...fromIso.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))))
  const b = Date.UTC(...toIso.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))))
  return Math.round((b - a) / 86400000)
}

// A plan of N days that starts on day S ends on day S + N - 1 (both days count)
export function planEndDate(startIso, durationDays) {
  const n = Math.max(1, Number(durationDays) || 1)
  return addDays(startIso, n - 1)
}

// A renewal starts the day after the old term ends, or today if that term has already lapsed
export function renewalStartDate(previousEndIso, todayIso = businessDate()) {
  if (!previousEndIso) return todayIso
  const next = addDays(previousEndIso, 1)
  return next < todayIso ? todayIso : next
}

export function dueBucket(dueIso, todayIso = businessDate()) {
  if (!dueIso) return 'undated'
  if (dueIso < todayIso) return 'overdue'
  if (dueIso === todayIso) return 'due_today'
  return 'future'
}

// Term status from dates alone; the database never needs a write to show it
export function contractDisplayStatus(contract, todayIso = businessDate()) {
  if (!contract) return 'none'
  if (contract.status === 'cancelled') return 'cancelled'
  if (contract.start_date > todayIso) return 'scheduled'
  if (contract.end_date < todayIso) return contract.has_successor ? 'renewed' : 'expired'
  return 'active'
}

export function formatBusinessDate(isoDate) {
  if (!isoDate) return 'N/A'
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)))
}
