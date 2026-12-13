-- 16: The M1 demo from GYMOS_BUILD.md, end to end on synthetic data.
-- ₹3,000 term, ₹1,000 received. Desk previews a Bengali reminder, collects ₹800 UPI,
-- the old draft goes stale, ₹1,200 clears it, the owner's total rises by ₹2,000.
SELECT t.clock('2026-12-10 10:30+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('ms', public.assign_or_renew('t16-assign-001', '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001', NULL, NULL, NULL, NULL, NULL, '{"amount": 1000, "method": "cash"}'::jsonb));
SELECT t.put('inst', t.get('ms') -> 'instalments' -> 0 -> 'id');
SELECT t.eq(t.num(t.get('ms'), 'balance', 'outstanding'), 2000::numeric, 'the term shows ₹2,000 still due');

-- Owner's baseline for the month (after the first ₹1,000)
SELECT t.login('owner');
SELECT t.put('o1', public.owner_summary('2026-12-01', '2026-12-10'));
SELECT t.eq(t.num(t.get('o1'), 'collections', 'gross'), 1000::numeric, 'owner sees ₹1,000 received');

-- Desk: the dues list shows the exact balance
SELECT t.login('desk');
SELECT t.put('d1', public.list_dues(NULL, 'all', NULL, 50, NULL, '30000000-0000-4000-8000-000000000001'));
SELECT t.eq(t.num(t.get('d1'), 'total_rows'), 1::numeric, 'one open instalment for Asha');
SELECT t.eq((t.get('d1') -> 'rows' -> 0 ->> 'remaining')::numeric, 2000::numeric, 'dues row shows ₹2,000');

-- Bengali preview with consent
SELECT public.set_communication_preference('30000000-0000-4000-8000-000000000001', 'dues', 'bn', 'whatsapp', true, 'Asked at the desk');
SELECT t.put('p1', public.reminder_preview('dues', t.uuid('inst'), 'bn'));
SELECT t.eq((t.get('p1') ->> 'can_open')::boolean, true, 'reminder can be opened');
SELECT t.ok(position('₹2,000' IN t.get('p1') ->> 'text') > 0, 'Bengali text shows ₹2,000');

-- ₹800 by UPI
SELECT t.put('pay1', public.collect_payment('t16-pay-000001', t.uuid('ms', 'membership_id'), 800, 'upi', NULL, NULL, 'UPI-DEMO-0001'));
SELECT t.eq(t.num(t.get('pay1'), 'balance', 'outstanding'), 1200::numeric, 'balance now ₹1,200');
SELECT t.put('p2', public.reminder_preview('dues', t.uuid('inst'), 'bn'));
SELECT t.ok(position('₹1,200' IN t.get('p2') ->> 'text') > 0, 'next preview shows ₹1,200');
SELECT t.fails($$SELECT public.log_contact('t16-open-000001', 'dues', t.uuid('inst'), 'chat_opened', 'whatsapp', NULL, NULL, NULL, NULL,
  (t.get('p1') ->> 'balance_revision')::int, 'bn', 'dues')$$, 'STALE_DRAFT', 'the ₹2,000 draft is now stale');

-- ₹1,200 cash clears it
SELECT t.put('pay2', public.collect_payment('t16-pay-000002', t.uuid('ms', 'membership_id'), 1200, 'cash'));
SELECT t.eq(t.num(t.get('pay2'), 'balance', 'outstanding'), 0::numeric, 'nothing left to pay');
SELECT t.eq(t.num(public.list_dues(NULL, 'all', NULL, 50, NULL, '30000000-0000-4000-8000-000000000001'), 'total_rows'), 0::numeric,
  'the dues alert is gone');
SELECT t.ok(public.reminder_preview('dues', t.uuid('inst'), 'bn') -> 'blocks' @> '[{"code":"NOTHING_DUE"}]', 'no reminder once paid');
SELECT t.eq(t.num(public.list_receipts('2026-12-10', '2026-12-10'), 'totals', 'receipts_in_range'), 3::numeric,
  'all three receipts stay available');

-- Owner's total rose by ₹2,000 over the two posts
SELECT t.login('owner');
SELECT t.eq(t.num(public.owner_summary('2026-12-01', '2026-12-10'), 'collections', 'gross') - t.num(t.get('o1'), 'collections', 'gross'),
  2000::numeric, 'owner total up by ₹2,000');
RESET ROLE;
SELECT t.eq((SELECT count(*) FROM public.contact_events)::int, 0, 'no message was sent or logged by the demo');
