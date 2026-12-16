import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { sampleCalendar, summary, receiptPage, duesPage } from '../../demo/records.js'
import { SampleQuery } from '../../demo/query.js'
import { user } from '../../demo/auth.js'
import { withStudioContact } from '../../demo/contact.js'

const fixture = name => gunzipSync(readFileSync(new URL('../../demo/fixtures/' + name + '.json.gz', import.meta.url))).toString()
const data = JSON.parse(fixture('data'))

test('the demo shows one studio identity across settings, the owner profile and every receipt', () => {
  const { tables } = JSON.parse(withStudioContact('/data.json.gz', fixture('data')))
  const receipts = JSON.parse(withStudioContact('/receipts.json.gz', fixture('receipts')))
  const original = JSON.parse(fixture('receipts'))
  const expected = { name: 'Fitness Studio', phone: '9749384828', email: 'growwithhustler@gmail.com' }
  const contact = ({ name, phone, email }) => ({ name, phone, email })
  assert.deepEqual(contact(tables.gym_settings[0]), expected)
  assert.equal(user.email, expected.email)
  assert.equal(tables.profiles.find(row => row.id === user.id).email, expected.email)
  assert.deepEqual(tables.members, data.tables.members)
  assert.doesNotMatch(JSON.stringify(tables), /pulse ?fitness/i)
  for (const [i, trainer] of tables.trainers.entries()) {
    assert.equal(trainer.phone, data.tables.trainers[i].phone)
    assert.match(trainer.email, /\.example$/)
  }
  for (const [id, receipt] of Object.entries(receipts)) {
    assert.deepEqual(contact(receipt.gym_info), expected)
    assert.deepEqual(receipt.member_info, original[id].member_info)
  }
})

test('every language in the demo uses the studio name and keeps sending disabled', () => {
  const drafts = withStudioContact('/drafts.json.gz', fixture('drafts'))
  assert.doesNotMatch(drafts, /pulse ?fitness/i)
  for (const languages of Object.values(JSON.parse(drafts))) {
    for (const lang of ['en', 'bn', 'hi']) {
      assert.equal(languages[lang].gym_name, 'Fitness Studio')
      assert.match(languages[lang].text, /Fitness Studio/)
      assert.equal(languages[lang].can_open, false)
    }
  }
})

test('the demo contains fictional contacts, with no working links or tokens', () => {
  for (const name of ['data', 'drafts', 'members', 'receipts', 'trainer', 'visits']) {
    const text = fixture(name)
    assert.ok(!/https?:\/\/|supabase\.co|service_role|"(wa_url|qr_token|idempotency_key|password)":/i.test(text), name)
    JSON.parse(text, (key, value) => {
      if (key === 'can_open') assert.equal(value, false)
      if (key === 'email' && value) assert.match(value, /\.example$/)
      if (['phone', 'emergency_contact'].includes(key) && value) assert.match(value, /^\+91 00000 \d{5}$/)
      return value
    })
  }
})

test('sample receipts and dues match the owner cards', () => {
  assert.equal(data.tables.members.length, 250)
  assert.equal(summary(data, {}).collections.gross, data.owner.collections.gross)
  const first = receiptPage(data, { p_limit: 2 })
  const second = receiptPage(data, { p_cursor: first.next_cursor, p_limit: 2 })
  assert.equal(first.totals.gross_in_range, data.owner.collections.gross)
  assert.equal(first.totals.receipts_in_range, data.owner.collections.receipts)
  assert.equal(new Set([...first.rows, ...second.rows].map(r => r.id)).size, 4)
  const { rows } = duesPage(data, { p_bucket: 'actionable', p_limit: 200 })
  assert.equal(rows.reduce((sum, r) => sum + r.remaining, 0), data.owner.dues.actionable.amount)
  assert.equal(new Set(rows.map(r => r.member_id)).size, data.owner.dues.actionable.people)
  const snapshots = JSON.parse(fixture('receipts'))
  assert.ok(data.receipts.every(r => snapshots[r.id]?.receipt_number === r.receipt_number))
})

test('sample dates roll into a new month together with receipt totals and drafts', () => {
  const parse = sampleCalendar('2027-01-01')
  const shifted = parse(fixture('data'))
  assert.equal(shifted.owner.business_date, '2027-01-01')
  assert.equal(shifted.operations.business_date, '2027-01-01')
  assert.equal(summary(shifted, {}).collections.gross, receiptPage(data, { p_from: '2026-12-15' }).totals.gross_in_range)
  const drafts = parse(fixture('drafts'))
  for (const row of [...shifted.dues.rows, ...shifted.renewals.rows]) {
    const draft = drafts[row.instalment_id || row.membership_id]
    for (const lang of ['en', 'bn', 'hi']) assert.ok(draft[lang]?.text)
  }
})

test('member search and visit filtering do not change the stored sample rows', async () => {
  const search = await new SampleQuery(() => data.tables.members).select('*')
    .or('member_code.ilike.%pf-0199%,full_name.ilike.%pf-0199%').single()
  assert.equal(search.data.member_code, 'PF-0199')
  const visits = JSON.parse(fixture('visits')).map(([, , time, out]) => ({ time, out }))
  const inside = await new SampleQuery(() => visits).select('*', { head: true }).is('out', null)
  assert.equal(inside.count, data.operations.inside_now)
  assert.ok(visits.length > inside.count)
})
