import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  pickMembership, pickInstalment, checkCollectRequest, collectPayloadTarget, collectTargetFromDuesRow, choiceClearsError
} from '../../src/lib/collectTarget.js'

// A member with two memberships, each with unpaid instalments
const older = { id: 'ms-old', status: 'expired' }
const newer = { id: 'ms-new', status: 'active' }
const memberships = [newer, older]
const newerInstalments = [
  { id: 'in-new-1', ordinal: 1, remaining: 1500 },
  { id: 'in-new-2', ordinal: 2, remaining: '1500.00' }
]
const olderInstalments = [
  { id: 'in-old-1', ordinal: 1, remaining: 0 },
  { id: 'in-old-2', ordinal: 2, remaining: 1000 }
]

test('the requested membership is used even when it is not the first in the list', () => {
  assert.deepEqual(pickMembership('ms-old', memberships), { id: 'ms-old', locked: true, error: null })
  assert.deepEqual(pickMembership('ms-new', memberships), { id: 'ms-new', locked: true, error: null })
})

test('a missing requested membership is an error, never another membership', () => {
  const r = pickMembership('ms-gone', memberships)
  assert.equal(r.id, '')
  assert.equal(r.error, 'MEMBERSHIP_NOT_FOUND')
  assert.equal(pickMembership('ms-gone', []).error, 'MEMBERSHIP_NOT_FOUND')
})

test('with no request, several memberships leave the choice to the user', () => {
  assert.deepEqual(pickMembership(null, memberships), { id: '', locked: false, error: null })
  assert.deepEqual(pickMembership(undefined, [older]), { id: 'ms-old', locked: false, error: null })
  assert.deepEqual(pickMembership(null, []), { id: '', locked: false, error: null })
})

test('the requested instalment is used, not the oldest open one', () => {
  assert.deepEqual(pickInstalment('in-new-2', newerInstalments), { id: 'in-new-2', locked: true, amount: '1500', error: null })
  assert.deepEqual(pickInstalment('in-old-2', olderInstalments), { id: 'in-old-2', locked: true, amount: '1000', error: null })
})

test('an instalment from another membership is an error, never swapped', () => {
  const r = pickInstalment('in-old-2', newerInstalments)
  assert.equal(r.id, '')
  assert.equal(r.error, 'INSTALMENT_NOT_FOUND')
})

test('an instalment that was paid meanwhile is an error, never moved to the next one', () => {
  const r = pickInstalment('in-old-1', olderInstalments)
  assert.equal(r.id, '')
  assert.equal(r.error, 'INSTALMENT_PAID')
})

test('with no instalment requested, payment goes oldest first and suggests the oldest amount', () => {
  assert.deepEqual(pickInstalment(null, olderInstalments), { id: '', locked: false, amount: '1000', error: null })
  assert.deepEqual(pickInstalment(null, []), { id: '', locked: false, amount: '', error: null })
})

test('an instalment without its membership is refused before the modal opens', () => {
  assert.equal(checkCollectRequest({ instalmentId: 'in-new-2' }), 'INSTALMENT_WITHOUT_MEMBERSHIP')
  assert.equal(checkCollectRequest({ membershipId: 'ms-new', instalmentId: 'in-new-2' }), null)
  assert.equal(checkCollectRequest({ membershipId: 'ms-new' }), null)
  assert.equal(checkCollectRequest({}), null)
})

test('a chosen instalment is paid on its own; no instalment means oldest-first split', () => {
  assert.deepEqual(collectPayloadTarget({ membershipId: 'ms-new', instalmentId: 'in-new-2' }),
    { membership_id: 'ms-new', instalment_id: 'in-new-2', split: false })
  assert.deepEqual(collectPayloadTarget({ membershipId: 'ms-new', instalmentId: '' }),
    { membership_id: 'ms-new', instalment_id: null, split: true })
})

test('a dues row passes its own membership and instalment, not just the member', () => {
  const rows = [
    { member_id: 'mem-1', member_name: 'Hari', member_code: 'PF-0008', membership_id: 'ms-old', instalment_id: 'in-old-2' },
    { member_id: 'mem-1', member_name: 'Hari', member_code: 'PF-0008', membership_id: 'ms-new', instalment_id: 'in-new-2' }
  ]
  const targets = rows.map(collectTargetFromDuesRow)
  assert.deepEqual(targets.map((t) => [t.membershipId, t.instalmentId]), [['ms-old', 'in-old-2'], ['ms-new', 'in-new-2']])
  assert.equal(targets[0].member.id, 'mem-1')
  assert.equal(collectTargetFromDuesRow(null), null)
})

test('a vanished membership or instalment asks for a fresh choice and fills nothing in', () => {
  const m = pickMembership('ms-gone', [{ id: 'ms-a' }, { id: 'ms-b' }])
  assert.deepEqual(m, { id: '', locked: false, error: 'MEMBERSHIP_NOT_FOUND' })
  const i = pickInstalment('in-gone', [{ id: 'in-1', remaining: 500, ordinal: 1 }])
  assert.deepEqual(i, { id: '', locked: false, amount: '', error: 'INSTALMENT_NOT_FOUND' })
  // Only the user's own pick of the same kind clears the error
  assert.equal(choiceClearsError('MEMBERSHIP_NOT_FOUND', 'membership'), true)
  assert.equal(choiceClearsError('MEMBERSHIP_NOT_FOUND', 'instalment'), false)
  assert.equal(choiceClearsError('INSTALMENT_PAID', 'instalment'), true)
  assert.equal(choiceClearsError('INSTALMENT_WITHOUT_MEMBERSHIP', 'membership'), false)
})
