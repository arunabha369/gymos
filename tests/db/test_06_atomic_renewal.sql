-- 06: a failed first payment leaves no half renewal; a deliberate unpaid renewal still works
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t06-assign-001', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', NULL, NULL, NULL, NULL, NULL, '{"amount": 2000, "method": "cash"}'::jsonb));
RESET ROLE;
-- Force the payment insert to fail
CREATE FUNCTION t.boom() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'FORCED_INSERT_FAILURE'; END $$;
CREATE TRIGGER t_boom BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION t.boom();
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.fails($$SELECT public.assign_or_renew('t06-renew-0001', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id'), NULL, NULL, NULL, NULL,
  '{"amount": 2000, "method": "upi", "reference": "UPI-06"}'::jsonb)$$, 'FORCED_INSERT_FAILURE', 'renewal fails when the payment fails');
SELECT t.fails($$SELECT public.assign_or_renew('t06-renew-0002', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id'), NULL, NULL, NULL, NULL,
  '{"amount": 2000, "method": "crypto"}'::jsonb)$$, 'METHOD_INVALID', 'an invalid method fails the whole renewal');
RESET ROLE;
DROP TRIGGER t_boom ON public.payments;
SELECT t.eq((SELECT count(*) FROM public.memberships WHERE member_id = '30000000-0000-4000-8000-000000000008')::int, 1, 'no half renewal left behind');
SELECT t.eq((SELECT count(*) FROM public.instalments WHERE member_id = '30000000-0000-4000-8000-000000000008')::int, 1, 'no orphan instalments');
SELECT t.eq((SELECT count(*) FROM public.command_log WHERE request_key LIKE 't06-renew%')::int, 0, 'failed requests are not remembered');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('b', public.assign_or_renew('t06-renew-0001', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id')));
SELECT t.eq(t.num(t.get('b'), 'balance', 'outstanding'), 2000::numeric, 'deliberate unpaid renewal owes ₹2,000');
SELECT t.ok(t.get('b') -> 'payment' = 'null'::jsonb, 'no receipt for an unpaid renewal');
SELECT t.fails($$SELECT public.assign_or_renew('t06-renew-0003', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id'))$$, 'ALREADY_RENEWED', 'a term is renewed once');
