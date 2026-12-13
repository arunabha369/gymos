import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMemberTimeline } from '../../src/lib/memberTimeline.js'

const member = { id: 'm1', joined_date: '2026-01-05' }
const memberships = [
  { id: 'a', start_date: '2026-01-05', end_date: '2026-04-04', status: 'expired', membership_plans: { name: 'Quarterly' } },
  { id: 'b', start_date: '2026-04-05', end_date: '2026-07-04', status: 'active', renewed_from_id: 'a', membership_plans: { name: 'Quarterly' } }
]
const payments = [
  { id: 'p1', amount: 1000, status: 'completed', paid_at: '2026-01-05T05:00:00Z', payment_method: 'upi', receipt_number: 'R1' },
  { id: 'p2', amount: 300, status: 'failed', paid_at: '2026-01-06T05:00:00Z' }
]
const attendance = [{ id: 'v1', check_in_time: '2026-01-07T01:00:00Z' }]
const contracts = [{ membership_id: 'b', plan_name: 'Quarterly', start_date: '2026-04-05', instalments: [
  { id: 'i1', ordinal: 1, due_date: '2026-04-05', remaining: 0 },
  { id: 'i2', ordinal: 2, due_date: '2026-05-05', remaining: 1500 },
  { id: 'i3', ordinal: 3, due_date: null, remaining: 500 }
] }]
const contacts = [{ id: 'c1', at: '2026-05-06T06:00:00Z', outcome: 'promised', promise_date: '2026-05-10', actor_name: 'Desk' }]

test('timeline is newest first and covers every kind', () => {
  const t = buildMemberTimeline({ member, memberships, payments, attendance, contracts, contacts, today: '2026-06-01' })
  const kinds = new Set(t.map((e) => e.kind))
  for (const k of ['join', 'membership', 'renewal', 'visit', 'payment', 'due', 'contact']) assert.ok(kinds.has(k), k)
  for (let i = 1; i < t.length; i++) assert.ok(t[i - 1].at >= t[i].at, 'sorted newest first')
})

test('only open instalments show, late ones are marked, undated ones are flagged', () => {
  const t = buildMemberTimeline({ member, contracts, today: '2026-06-01' })
  const dues = t.filter((e) => e.kind === 'due')
  assert.equal(dues.length, 2)
  assert.ok(dues.some((e) => e.title.includes('was due') && e.tone === 'negative'))
  assert.ok(dues.some((e) => e.title.includes('no due date')))
})

test('a failed payment is shown as not counted', () => {
  const t = buildMemberTimeline({ member, payments })
  assert.ok(t.find((e) => e.id === 'pay-p2').title.includes('not counted'))
  assert.ok(t.find((e) => e.id === 'pay-p1').title.startsWith('Paid'))
})

test('roles without money access get no payments, dues or contacts', () => {
  const t = buildMemberTimeline({ member, memberships, payments, attendance, contracts, contacts, includeMoney: false })
  assert.ok(!t.some((e) => ['payment', 'due', 'contact'].includes(e.kind)))
  assert.ok(t.some((e) => e.kind === 'visit'))
})

test('a chat opened is never called delivered', () => {
  const t = buildMemberTimeline({ member, contacts: [{ id: 'c2', at: '2026-05-07T06:00:00Z', outcome: 'chat_opened' }] })
  const e = t.find((x) => x.kind === 'contact')
  assert.ok(!/delivered/i.test(e.title.replace('not proof of delivery', '')))
})
