-- 18: a member with two memberships, each with unpaid instalments.
-- Collecting against a chosen membership and instalment touches only that instalment,
-- and an instalment from another membership is refused instead of being swapped.
SELECT t.clock('2026-09-01 10:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t18-assign-a', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', NULL, NULL, NULL, NULL,
  '[{"due_date": "2026-09-01", "amount": 1000}, {"due_date": "2026-09-15", "amount": 1000}]'::jsonb, NULL));
RESET ROLE;

SELECT t.clock('2026-12-10 10:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('b', public.assign_or_renew('t18-assign-b', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000001', NULL, NULL, NULL, NULL,
  '[{"due_date": "2026-12-10", "amount": 1500}, {"due_date": "2027-01-10", "amount": 1500}]'::jsonb, NULL));

SELECT t.ok(t.uuid('a', 'membership_id') <> t.uuid('b', 'membership_id'), 'two separate memberships');
SELECT t.eq(t.num(t.get('a'), 'balance', 'outstanding'), 2000::numeric, 'older membership owes ₹2,000');
SELECT t.eq(t.num(t.get('b'), 'balance', 'outstanding'), 3000::numeric, 'newer membership owes ₹3,000');

-- Every dues row carries the membership and instalment it belongs to
SELECT t.put('dues', public.list_dues(NULL, 'all', NULL, 50, NULL, '30000000-0000-4000-8000-000000000008'));
RESET ROLE;
SELECT t.eq((SELECT count(*) FROM jsonb_array_elements(t.get('dues') -> 'rows') r
             JOIN public.instalments i ON i.id = (r ->> 'instalment_id')::uuid
             WHERE i.membership_id = (r ->> 'membership_id')::uuid)::int,
  jsonb_array_length(t.get('dues') -> 'rows'), 'each dues row names a matching membership and instalment');
SELECT t.eq((SELECT count(DISTINCT r ->> 'membership_id') FROM jsonb_array_elements(t.get('dues') -> 'rows') r)::int, 2,
  'dues rows come from both memberships');
SELECT t.login('desk');
SET ROLE authenticated;

-- An instalment from the other membership is refused, never swapped for one that fits
SELECT t.fails(format($$SELECT public.collect_payment('t18-wrong-pair', %L, 500, 'cash', %L, NULL, NULL, NULL, false)$$,
  t.uuid('a', 'membership_id'), t.uuid('b', 'instalments', '0', 'id')), 'INSTALMENT_NOT_FOUND',
  'instalment from another membership is refused');
SELECT t.fails(format($$SELECT public.collect_payment('t18-unknown-ms', %L, 500, 'cash', %L, NULL, NULL, NULL, false)$$,
  '99999999-0000-4000-8000-000000000000', t.uuid('b', 'instalments', '0', 'id')), 'CONTRACT_NOT_FOUND',
  'unknown membership is refused');

-- Paying the second (not the oldest) instalment of the newer membership touches only it
SELECT t.put('p', public.collect_payment('t18-exact-pay', t.uuid('b', 'membership_id'), 700, 'cash',
  t.uuid('b', 'instalments', '1', 'id'), NULL, NULL, NULL, false));
SELECT t.eq((SELECT (i ->> 'remaining')::numeric FROM jsonb_array_elements(t.get('p') -> 'instalments') i WHERE (i ->> 'ordinal')::int = 2),
  800::numeric, 'chosen instalment drops from ₹1,500 to ₹800');
SELECT t.eq((SELECT (i ->> 'remaining')::numeric FROM jsonb_array_elements(t.get('p') -> 'instalments') i WHERE (i ->> 'ordinal')::int = 1),
  1500::numeric, 'the older instalment of the same membership is untouched');
SELECT t.eq(t.num(public.member_contracts('30000000-0000-4000-8000-000000000008'), '1', 'outstanding'), 2000::numeric,
  'the other membership still owes ₹2,000');

-- Without split, more than the chosen instalment holds is refused rather than spilled over
SELECT t.fails(format($$SELECT public.collect_payment('t18-too-much', %L, 900, 'cash', %L, NULL, NULL, NULL, false)$$,
  t.uuid('b', 'membership_id'), t.uuid('b', 'instalments', '1', 'id')), 'EXCEED',
  'paying more than the chosen instalment holds is refused');

-- Paying the older membership's second instalment leaves its first one open
SELECT t.put('q', public.collect_payment('t18-exact-old', t.uuid('a', 'membership_id'), 1000, 'upi',
  t.uuid('a', 'instalments', '1', 'id'), NULL, 'UPI-T18-1', NULL, false));
SELECT t.eq((SELECT (i ->> 'remaining')::numeric FROM jsonb_array_elements(t.get('q') -> 'instalments') i WHERE (i ->> 'ordinal')::int = 1),
  1000::numeric, 'older membership first instalment still ₹1,000');
SELECT t.eq(t.num(t.get('q'), 'balance', 'outstanding'), 1000::numeric, 'older membership now owes ₹1,000');
RESET ROLE;
