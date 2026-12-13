-- 09: due yesterday / today / tomorrow / 32 days ago / unknown → 2 overdue, 1 today, 1 future, 1 review
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('m', public.assign_or_renew('t09-assign-001', '30000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000001', NULL, '2026-11-08', NULL, 4000,
  '[{"due_date":"2026-11-08","amount":1000},{"due_date":"2026-12-09","amount":1000},
    {"due_date":"2026-12-10","amount":1000},{"due_date":"2026-12-11","amount":1000}]'::jsonb));
RESET ROLE;
-- A legacy term with no schedule becomes one undated instalment for review
INSERT INTO public.memberships (member_id, plan_id, start_date, end_date, price_paid, status, confirmation_state)
VALUES ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', '2026-11-20', '2026-12-19', 2000, 'active', 'legacy_review');
SELECT t.logout();
SELECT public.m1_apply_backfill('test 09');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('d', public.dues_summary());
SELECT t.eq(t.num(t.get('d'), 'overdue', 'instalments'), 2::numeric, 'two overdue');
SELECT t.eq(t.num(t.get('d'), 'due_today', 'instalments'), 1::numeric, 'one due today');
SELECT t.eq(t.num(t.get('d'), 'future', 'instalments'), 1::numeric, 'one in the future');
SELECT t.eq(t.num(t.get('d'), 'undated', 'instalments'), 1::numeric, 'one needs review');
SELECT t.eq(t.num(t.get('d'), 'overdue', 'amount'), 2000::numeric, 'overdue ₹2,000');
SELECT t.eq(t.num(t.get('d'), 'actionable', 'amount'), 3000::numeric, 'actionable ₹3,000 (overdue + today)');
SELECT t.eq(t.num(t.get('d'), 'overdue_age', '0', 'instalments'), 1::numeric, '1–7 days bucket has one');
SELECT t.eq(t.num(t.get('d'), 'overdue_age', '2', 'instalments'), 1::numeric, '31–60 days bucket has one');
SELECT t.eq(public.owner_summary() -> 'dues', t.get('d'), 'dashboard and bell read the same figures');
SELECT t.eq(t.num(public.list_dues(NULL, 'overdue'), 'total_rows'), 2::numeric, 'dues list overdue tab agrees');
SELECT t.eq(t.num(public.list_dues(NULL, 'undated'), 'total_rows'), 1::numeric, 'dues list review tab agrees');
SELECT t.eq(public.list_dues(NULL, 'all') -> 'rows' -> 0 ->> 'due_date', '2026-11-08', 'oldest overdue first');
SELECT t.login('desk');
SELECT t.eq(public.dues_summary(), t.get('d'), 'desk sees the same dues figures');
