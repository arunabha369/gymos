import test from 'node:test'
import assert from 'node:assert/strict'
import { highlights, whatsappLink } from '../../src/pages/public/studio.js'

test('studio front page pairs the starting price with its actual plan duration', () => {
  const data = {
    plans: [
      { price: 4000, duration_days: 180 },
      { price: '999', duration_days: 30 },
    ],
    trainers: [{}],
  }
  assert.deepEqual(
    highlights(data, 4).map((stat) => stat.value),
    [4, 1, 30, 999],
  )
})

test('studio does not invent memberships, prices or coaches for an empty listing', () => {
  assert.deepEqual(highlights({ plans: [], trainers: [] }, 4), [{ value: 4, label: 'Training Programs' }])
  assert.equal(highlights({ plans: [{ price: 0, duration_days: 7 }], trainers: [] }, 4).at(-1).value, 0)
})

test('WhatsApp uses the gym mobile number with the Indian country code exactly once', () => {
  for (const phone of ['90000 00000', '+91 9000000000', '09000000000']) {
    assert.equal(whatsappLink(phone), 'https://wa.me/919000000000')
  }
  assert.equal(whatsappLink(null), null)
  assert.equal(whatsappLink('033 4000 1234'), null)
})
