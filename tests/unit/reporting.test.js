import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gymPeriod, collectionBreakdown, renewalScope, readAllVisits } from '../../src/lib/reporting.js'
import { paymentLimit } from '../../src/lib/collectTarget.js'
import { buildMemberTimeline } from '../../src/lib/memberTimeline.js'
import { daysBetween } from '../../src/lib/businessDate.js'

const sunday = '2026-12-13'

test('Sunday week, seven days and custom dates use the identical IST interval', () => {
  const week = gymPeriod('week', sunday)
  assert.deepEqual(week, gymPeriod('custom', sunday, '2026-12-07', sunday))
  assert.deepEqual(week, gymPeriod('7D', sunday))
  assert.equal(new Date(week.start).toISOString(), '2026-12-06T18:30:00.000Z')
  assert.equal(new Date(week.until).toISOString(), '2026-12-13T18:30:00.000Z')
  assert.deepEqual(gymPeriod('week', '2026-12-14'), gymPeriod('today', '2026-12-14'))
})

test('presets include today once and handle calendar boundaries', () => {
  for (const [preset, days] of [['7D',7], ['30D',30], ['90D',90], ['1Y',365]]) {
    const range = gymPeriod(preset, '2024-03-01')
    assert.equal(daysBetween(range.from, range.to), days - 1)
  }
  assert.equal(gymPeriod('yesterday', '2024-03-01').from, '2024-02-29')
  assert.equal(gymPeriod('month', sunday).from, '2026-12-01')
  assert.throws(() => gymPeriod('custom', sunday, '2026-12-14', sunday))
})

test('large attendance lists survive a response cap below the page size and identical check-in times', async () => {
  const all = Array.from({length: 2100}, (_, id) => ({ id, check_in_time: '2026-12-13T10:00:00Z' }))
  const visits = await readAllVisits(async (first, last) => ({
    count: all.length, data: all.slice(first, Math.min(last + 1, first + 300))
  }))
  assert.deepEqual(visits, all)
  assert.deepEqual(await readAllVisits(async () => ({ count: 0, data: [] })), [])
})

test('missing, partial, duplicate or failed visit pages never become false zeroes or partial totals', async () => {
  for (const result of [
    { data: [], count: null }, { data: [], count: 2 },
    { data: [{id: 1}, {id: 1}], count: 2 }, { error: new Error('timeout') }
  ]) await assert.rejects(readAllVisits(async () => result))
  await assert.rejects(readAllVisits(async first => ({ data: [{ id: first }], count: first ? 3 : 2 })))
})

test('method share is based on money in paise and keeps transaction counts', () => {
  const parts = collectionBreakdown([{ method: 'upi', amount: 9000, count: 1 }, { method: 'cash', amount: 1000, count: 1 }])
  assert.deepEqual(parts.map(m => [m.name, m.count, m.value]), [['UPI',1,90], ['CASH',1,10]])
  assert.deepEqual(collectionBreakdown([]), [])
  assert.equal(collectionBreakdown([{method:'cash', amount: 0, count: 0}])[0].value, 0)
  assert.equal(collectionBreakdown([{amount:'0.01'}, {amount:'0.09'}])[0].value, 10)
})

test('renewal scopes keep the exact membership IDs even for repeated names', () => {
  const rows = Array.from({length: 13}, (_, id) => ({ id, state: id < 3 ? 'lapsed' : 'expiring' }))
  assert.deepEqual(renewalScope(rows, 'expiring'), rows.slice(3))
  assert.deepEqual(renewalScope(rows, 'lapsed'), rows.slice(0, 3))
  assert.deepEqual(renewalScope(rows, 'all'), rows)
})

test('a selected instalment caps payment separately from the contract and split mode', () => {
  assert.equal(paymentLimit(3000, {remaining: '1500.00'}), 1500)
  assert.equal(paymentLimit(2300, {remaining: '800.00'}), 800)
  assert.equal(paymentLimit(200, {remaining: 210}), 200)
  assert.equal(paymentLimit(3000, null), 3000)
})

test('timeline uses the gym date after IST midnight', () => {
  const [visit] = buildMemberTimeline({member:{}, attendance:[{ id: 1, check_in_time: '2026-12-12T18:30:00Z' }]})
  assert.equal(visit.date, sunday)
})
