-- 03: two ₹2,000 terms + confirmed unallocated ₹500 → received once, ₹4,000 outstanding on hold; apply to B
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t03-assign-a01', '30000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000002', NULL, '2026-12-10'));
SELECT t.put('b', public.assign_or_renew('t03-renew-b001', '30000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id')));
SELECT t.eq(t.get('b') ->> 'start_date', '2027-01-09', 'renewal starts the day after the first term ends');
RESET ROLE;
INSERT INTO public.payments (id, membership_id, member_id, amount, payment_method, status, paid_at)
VALUES ('50000000-0000-4000-8000-000000000301', NULL, '30000000-0000-4000-8000-000000000003', 500, 'cash', 'completed',
        '2026-12-09 17:00+05:30');
SELECT t.logout();
SELECT public.m1_apply_backfill('test 03');
SELECT t.eq((SELECT count(*) FROM public.reconciliation_exceptions WHERE kind = 'unallocated_receipt' AND state = 'open')::int, 1,
  'unallocated receipt waits for review');

SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('s', public.owner_summary('2026-12-01', '2026-12-10'));
SELECT t.eq(t.num(t.get('s'), 'collections', 'gross'), 500::numeric, '₹500 counted as received once');
SELECT t.eq(t.num(t.get('s'), 'collections', 'unapplied'), 500::numeric, '₹500 shown as not yet applied');
SELECT t.eq(t.num(t.get('s'), 'dues', 'outstanding', 'amount'), 4000::numeric, '₹4,000 still outstanding');
SELECT t.eq(t.num(t.get('s'), 'dues', 'actionable', 'amount'), 0::numeric, 'nothing actionable while under review');
SELECT t.eq(t.num(t.get('s'), 'dues', 'on_hold', 'amount'), 4000::numeric, 'both ₹2,000 instalments held for reconciliation');
SELECT t.ok(public.reminder_preview('dues', t.uuid('a', 'instalments', '0', 'id')) -> 'blocks' @> '[{"code":"RECONCILIATION"}]',
  'no nudge before review');

SELECT t.login('admin');
SELECT t.put('ap', public.apply_unallocated_receipt('t03-apply-0001', '50000000-0000-4000-8000-000000000301',
  t.uuid('b', 'instalments', '0', 'id'), 500, 'Member confirmed it was for the renewal'));
SELECT t.eq(t.num(public.member_contracts('30000000-0000-4000-8000-000000000003'), '1', 'outstanding'), 2000::numeric, 'term A still ₹2,000');
SELECT t.eq(t.num(public.member_contracts('30000000-0000-4000-8000-000000000003'), '0', 'outstanding'), 1500::numeric, 'term B now ₹1,500');
SELECT t.eq(t.num(public.owner_summary('2026-12-01', '2026-12-10'), 'collections', 'gross'), 500::numeric, 'still received once');
SELECT t.eq(t.num(public.owner_summary('2026-12-01', '2026-12-10'), 'dues', 'outstanding', 'amount'), 3500::numeric, 'outstanding now ₹3,500');
SELECT t.ok(NOT (public.reminder_preview('dues', t.uuid('a', 'instalments', '0', 'id')) -> 'blocks' @> '[{"code":"RECONCILIATION"}]'),
  'hold lifts once the receipt is applied');
SELECT t.fails($$SELECT public.apply_unallocated_receipt('t03-apply-0002', '50000000-0000-4000-8000-000000000301',
  t.uuid('a', 'instalments', '0', 'id'), 1)$$, 'AMOUNT_EXCEEDS_BALANCE', 'cannot apply the same ₹500 twice');
SELECT t.login('desk');
SELECT t.fails($$SELECT public.apply_unallocated_receipt('t03-apply-0003', '50000000-0000-4000-8000-000000000301',
  t.uuid('a', 'instalments', '0', 'id'), 1)$$, 'PERMISSION_DENIED', 'desk staff cannot move receipts');
