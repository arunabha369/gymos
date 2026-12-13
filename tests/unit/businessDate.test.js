import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  businessDate, addDays, daysBetween, planEndDate, renewalStartDate, dueBucket, contractDisplayStatus, formatBusinessDate
} from '../../src/lib/businessDate.js'

test('business day is the India date, not UTC', () => {
  // 13 Dec 2026, 19:00 UTC is already 14 Dec 00:30 in India
  assert.equal(businessDate(new Date('2026-12-13T19:00:00Z')), '2026-12-14')
  // 13 Dec 2026, 18:29 UTC is still 13 Dec 23:59 in India
  assert.equal(businessDate(new Date('2026-12-13T18:29:59Z')), '2026-12-13')
  assert.equal(businessDate('2026-12-12T20:00:00+05:30'), '2026-12-12')
})

test('date arithmetic crosses months, years and leap days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(daysBetween('2026-12-13', '2027-03-12'), 89)
})

test('a plan of N days ends on start + N - 1', () => {
  assert.equal(planEndDate('2026-12-13', 90), '2027-03-12')
  assert.equal(planEndDate('2026-12-13', 30), '2027-01-11')
  assert.equal(planEndDate('2026-12-13', 1), '2026-12-13')
  assert.equal(planEndDate('2026-12-13', 0), '2026-12-13')
})

test('renewal starts the day after the old end, or today if it lapsed', () => {
  assert.equal(renewalStartDate('2026-12-20', '2026-12-13'), '2026-12-21')
  assert.equal(renewalStartDate('2026-12-12', '2026-12-13'), '2026-12-13')
  assert.equal(renewalStartDate('2026-11-01', '2026-12-13'), '2026-12-13')
  assert.equal(renewalStartDate(null, '2026-12-13'), '2026-12-13')
})

test('due buckets', () => {
  const today = '2026-12-13'
  assert.equal(dueBucket('2026-12-12', today), 'overdue')
  assert.equal(dueBucket('2026-12-13', today), 'due_today')
  assert.equal(dueBucket('2026-12-14', today), 'future')
  assert.equal(dueBucket(null, today), 'undated')
})

test('term status comes from dates only', () => {
  const today = '2026-12-13'
  assert.equal(contractDisplayStatus({ start_date: '2026-12-14', end_date: '2027-01-12' }, today), 'scheduled')
  assert.equal(contractDisplayStatus({ start_date: '2026-12-01', end_date: '2026-12-13' }, today), 'active')
  assert.equal(contractDisplayStatus({ start_date: '2026-11-01', end_date: '2026-12-12' }, today), 'expired')
  assert.equal(contractDisplayStatus({ start_date: '2026-11-01', end_date: '2026-12-12', has_successor: true }, today), 'renewed')
  assert.equal(contractDisplayStatus({ status: 'cancelled', start_date: '2026-12-01', end_date: '2027-01-01' }, today), 'cancelled')
  assert.equal(contractDisplayStatus(null, today), 'none')
})

test('formatBusinessDate does not shift the day in any browser time zone', () => {
  assert.equal(formatBusinessDate('2026-12-13'), '13 Dec 2026')
  assert.equal(formatBusinessDate(null), 'N/A')
})
