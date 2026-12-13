import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toPaise, fromPaise, toRupeeString, sumPaise, formatINR, isCashIn, CASH_IN_STATUSES } from '../../src/lib/money.js'
import { formatCurrency } from '../../src/lib/utils.js'

test('toPaise reads rupee strings and numbers exactly', () => {
  assert.equal(toPaise('3000'), 300000)
  assert.equal(toPaise('1,250.50'), 125050)
  assert.equal(toPaise('₹ 999.9'), 99990)
  assert.equal(toPaise(0.1 + 0.2), 30)
  assert.equal(toPaise('-12.05'), -1205)
  assert.equal(toPaise(''), 0)
  assert.equal(toPaise(null), 0)
})

test('toPaise rejects anything that is not a clean amount', () => {
  for (const bad of ['12.345', 'abc', '1e3', '12..5', NaN, Infinity]) {
    assert.throws(() => toPaise(bad), /AMOUNT_INVALID/, String(bad))
  }
})

test('toRupeeString always gives two decimals for the database', () => {
  assert.equal(toRupeeString(3000), '3000.00')
  assert.equal(toRupeeString('1250.5'), '1250.50')
  assert.equal(toRupeeString('0.05'), '0.05')
  assert.equal(toRupeeString(-7.1), '-7.10')
  assert.equal(fromPaise(125050), 1250.5)
})

test('sums in paise do not drift', () => {
  const parts = Array(10).fill('0.10')
  assert.equal(sumPaise(parts), 100)
  assert.equal(sumPaise(['1000', '1000', '1000']), 300000)
})

test('formatINR keeps paise only when present, with Indian grouping', () => {
  assert.equal(formatINR(3000), '₹3,000')
  assert.equal(formatINR('125000.5'), '₹1,25,000.50')
  assert.equal(formatINR(0), '₹0')
  assert.equal(formatINR('bad'), '₹0')
  assert.equal(formatINR(3000, { always: true }), '₹3,000.00')
})

test('formatCurrency (used on every screen) no longer drops paise', () => {
  assert.equal(formatCurrency(1000.5), '₹1,000.50')
  assert.equal(formatCurrency(3000), '₹3,000')
  assert.equal(formatCurrency(null), '₹0')
})

test('only completed and partial receipts count as money received', () => {
  assert.deepEqual(CASH_IN_STATUSES, ['completed', 'partial'])
  assert.equal(isCashIn('completed'), true)
  assert.equal(isCashIn('partial'), true)
  for (const s of ['pending', 'failed', 'refunded', 'partially_paid', undefined]) assert.equal(isCashIn(s), false, String(s))
})
