-- 04: verified ₹0 complimentary on a ₹2,500 plan, plan price edited later
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.fails($$SELECT public.assign_or_renew('t04-desk-00001', '30000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000003', NULL, NULL, NULL, 0)$$, 'DISCOUNT_NEEDS_APPROVAL', 'desk cannot give a free term');
SELECT t.login('admin');
SELECT t.fails($$SELECT public.assign_or_renew('t04-admin-0001', '30000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000003', NULL, NULL, NULL, 1900)$$, 'DISCOUNT_NEEDS_APPROVAL', 'admin limited to a 20% discount');
SELECT t.login('owner');
SELECT t.put('m', public.assign_or_renew('t04-owner-0001', '30000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000003', NULL, NULL, NULL, 0, NULL, NULL, 'Complimentary, approved by owner'));
SELECT t.eq(t.num(t.get('m'), 'balance', 'outstanding'), 0::numeric, 'complimentary term owes nothing');
SELECT t.eq(jsonb_array_length(t.get('m') -> 'instalments'), 0, 'no instalments on a free term');
SELECT t.login('admin');
UPDATE public.membership_plans SET price = 3200 WHERE id = '10000000-0000-4000-8000-000000000003';
SELECT t.put('c', public.member_contracts('30000000-0000-4000-8000-000000000004'));
SELECT t.eq(t.num(t.get('c'), '0', 'outstanding'), 0::numeric, 'balance stays ₹0 after the plan price changes');
SELECT t.eq(t.num(t.get('c'), '0', 'plan_price_snapshot'), 2500::numeric, 'history keeps the ₹2,500 list price');
SELECT t.eq(t.num(t.get('c'), '0', 'discount_amount'), 2500::numeric, 'discount recorded as ₹2,500');
SELECT t.eq(t.num(public.list_dues(NULL, 'all', NULL, 50, NULL, '30000000-0000-4000-8000-000000000004'), 'total_rows'), 0::numeric,
  'no dues and so no reminder');
RESET ROLE;
SELECT t.eq((SELECT count(*) FROM public.reconciliation_exceptions)::int, 0, 'a verified free term is not an exception');
SELECT t.eq((SELECT count(*) FROM public.audit_events WHERE action = 'membership.assigned' AND (after ->> 'discount')::numeric = 2500)::int, 1,
  'the discount is in the audit log');
