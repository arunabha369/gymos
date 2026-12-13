// Money helpers. Amounts travel as rupee strings/numbers from the database (numeric(10,2));
// inside the app they are handled as whole paise so that additions never drift.

export function toPaise(value) {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('AMOUNT_INVALID')
    return Math.round(value * 100)
  }
  const text = String(value).replace(/[₹,\s]/g, '')
  if (!/^-?\d+(\.\d{0,2})?$/.test(text)) throw new Error('AMOUNT_INVALID')
  const negative = text.startsWith('-')
  const [rupees, paise = ''] = text.replace('-', '').split('.')
  const total = Number(rupees) * 100 + Number((paise + '00').slice(0, 2))
  return negative ? -total : total
}

export function fromPaise(paise) {
  return Math.round(paise) / 100
}

// Rupee string with exactly two decimals, as the database RPCs expect
export function toRupeeString(value) {
  const p = toPaise(value)
  const sign = p < 0 ? '-' : ''
  const abs = Math.abs(p)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function sumPaise(values) {
  return values.reduce((sum, v) => sum + toPaise(v), 0)
}

// ₹3,000 or ₹10.50: paise are shown only when they are not zero
export function formatINR(value, { always = false } = {}) {
  if (value === null || value === undefined || value === '') return '₹0'
  let p
  try { p = toPaise(value) } catch { return '₹0' }
  const showPaise = always || p % 100 !== 0
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showPaise ? 2 : 0,
    maximumFractionDigits: showPaise ? 2 : 0
  }).format(p / 100)
}

// Payments that count as money received
export const CASH_IN_STATUSES = ['completed', 'partial']
export function isCashIn(status) {
  return CASH_IN_STATUSES.includes(status)
}
