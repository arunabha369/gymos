// Build input only. Never connect to a hosted database or load a customer backup.
import { PGlite } from '@electric-sql/pglite'
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { gzipSync } from 'node:zlib'

const output = new URL('./fixtures/', import.meta.url)
const db = new PGlite({ extensions: { uuid_ossp } })
const query = async (sql, args) => (await db.query(sql, args)).rows
const value = async (expression, args) => (await query('select ' + expression + ' as result', args))[0].result

async function save(name, data) {
  const json = JSON.stringify(data, (key, v) => {
    // Never publish working contact actions, including links in reminder previews.
    if (key === 'wa_url' || key === 'qr_token' || key === 'idempotency_key') return undefined
    if (key === 'can_open') return false
    if (key === 'email' && v) assert.match(v, /\.example$/)
    if ((key === 'phone' || key === 'emergency_contact') && v) return '+91 00000 ' + v.replace(/\D/g, '').slice(-5)
    return v
  })
  assert.doesNotMatch(json, /https?:\/\/|supabase\.co|service_role/i)
  await writeFile(new URL(name + '.json.gz', output), gzipSync(json, { level: 9 }))
}

async function seed() {
  for (const file of ['tests/db/supabase_shim.sql', 'supabase/schema.sql',
    'supabase/migrations/20261213_m1_collections.sql', 'supabase/seed/staging_seed.sql']) {
    const sql = await readFile(new URL('../' + file, import.meta.url), 'utf8')
    await db.exec(file.endsWith('staging_seed.sql')
      ? sql.replace(/\bnow\(\)/gi, "timestamptz '2026-12-15 19:45:00+05:30'")
      : sql)
  }
  // A stable reference day makes counts and test cases reproducible. The reader
  // moves the sample calendar to the current Kolkata day when the demo opens.
  await db.exec(`
    insert into auth.users(id,email,raw_user_meta_data)
    select ('00000000-0000-4000-8000-' || lpad(i::text,12,'0'))::uuid, 'demo'||i||'@studio.example',
      jsonb_build_object('full_name', case when i=1 then 'Studio Owner' when i=2 then 'Studio Admin'
        when i<=7 then 'Front desk '||(i-2) else 'Trainer '||(i-7) end)
    from generate_series(1,17) i order by i;
    select staging_seed.setup(ids[1],ids[2],ids[3:7],ids[8:17])
      from (select array_agg(id order by id) ids from auth.users) t;
  `)
  for (let i = 1; i <= 250; i += 50) await value('staging_seed.members_batch($1,$2)', [i, i + 49])
  await value('staging_seed.finish()')
  await db.exec(`
    set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
    set app.fixed_now = '2026-12-15 19:45:00+05:30';
    set role authenticated;
    set default_transaction_read_only = on;
  `)
}

async function exportDemo() {
  await mkdir(output, { recursive: true })
  const tables = {}
  for (const table of ['members', 'memberships', 'membership_plans', 'gym_settings', 'enquiries',
    'appointments', 'trainers', 'profiles', 'trainer_member_assignments']) {
    tables[table] = await query('select * from public.' + table)
  }
  assert.equal(tables.members.length, 250)
  assert.ok(tables.members.every(m => /^PF-\d{4}$/.test(m.member_code)))
  const owner = await value('public.owner_summary()')
  const operations = await value('public.operations_summary()')
  const series = await value("public.collection_series(public.business_today()-29,public.business_today(),'day')")
  const dues = await value("public.list_dues(null,'all',null,200)")
  const renewals = await value('public.list_renewals()')
  assert.equal(dues.next_cursor, null)
  const receipts = []
  let cursor = null
  do {
    const page = await value("public.list_receipts('2000-01-01',null,null,null,null,200,$1)", [cursor])
    receipts.push(...page.rows)
    cursor = page.next_cursor
  } while (cursor)
  // The dashboard needs dates and totals. Load the printable receipt only on demand.
  const snapshots = {}
  for (const receipt of receipts) {
    snapshots[receipt.id] = receipt.receipt_snapshot
    delete receipt.receipt_snapshot
    delete receipt.sort
  }
  assert.equal(receipts.length, Number(await value('(select count(*) from public.payments)')))
  await save('data', { tables, owner, operations, series, dues, renewals, receipts })
  await save('receipts', snapshots)
  await save('members', await value(`(select jsonb_object_agg(id, jsonb_build_object(
    'member_contracts', public.member_contracts(id),
    'member_entitlement', public.member_entitlement(id),
    'member_contact_history', public.member_contact_history(id)))
    from public.members)`))

  const previews = {}
  for (const [kind, rows] of [['dues', dues.rows], ['renewal', renewals.rows]]) {
    for (const row of rows) {
      const id = row.instalment_id || row.membership_id
      const options = {}
      for (const lang of [null, 'en', 'bn', 'hi']) {
        if (options[lang]) continue
        const draft = await value('public.reminder_preview($1,$2,$3)', [kind, id, lang])
        if (!lang) options.preferred = draft.language
        options[draft.language] = draft
      }
      previews[id] = options
    }
  }
  await save('drafts', previews)
  await save('trainer', await query('select * from public.trainer_attendance'))
  // Store the visit log in compact tuples and keep it off the first screen.
  await save('visits', await query(`select member_id, membership_id, check_in_time, check_out_time,
    access_method from public.attendance_logs order by check_in_time desc`).then(rows =>
    rows.map(r => [r.member_id, r.membership_id, r.check_in_time, r.check_out_time, r.access_method])))
  console.log('Generated demo with', tables.members.length, 'sample members and', receipts.length, 'receipts')
}

try {
  await seed()
  await exportDemo()
} finally {
  await db.close()
}
