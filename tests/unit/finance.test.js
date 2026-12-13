import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newRequestKey, financeErrorMessage, financeErrorCode } from '../../src/lib/finance.js'

test('request keys are unique and long enough for the database', () => {
  const keys = new Set(Array.from({ length: 500 }, () => newRequestKey('pay')))
  assert.equal(keys.size, 500)
  for (const k of keys) {
    assert.ok(k.startsWith('pay-'))
    assert.ok(k.length >= 8)
  }
})

test('database error codes become plain messages', () => {
  const err = { message: 'AMOUNT_EXCEEDS_BALANCE', details: null, code: 'P0001' }
  assert.match(financeErrorMessage(err), /more than what is still owed/)
  assert.equal(financeErrorCode(err), 'AMOUNT_EXCEEDS_BALANCE')
})

test('details from the database are kept after the message', () => {
  const err = { message: 'DATE_INVALID', details: 'Choose a promise date from today onwards.' }
  assert.equal(financeErrorMessage(err), 'Check the dates. Choose a promise date from today onwards.')
})

test('similar codes are not confused', () => {
  assert.equal(financeErrorCode({ message: 'DATES_INVALID' }), 'DATES_INVALID')
  assert.equal(financeErrorCode({ message: 'PAID_AT_INVALID' }), 'PAID_AT_INVALID')
  assert.equal(financeErrorCode({ message: 'STALE_DRAFT' }), 'STALE_DRAFT')
})

test('permission and network errors', () => {
  assert.match(financeErrorMessage({ message: 'new row violates row-level security', code: '42501' }), /not allowed/)
  assert.match(financeErrorMessage({ message: 'TypeError: Failed to fetch' }), /Nothing was saved/)
  assert.equal(financeErrorMessage(null), 'Something went wrong.')
})
