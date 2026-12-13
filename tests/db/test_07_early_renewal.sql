-- 07: term ends 31 Dec, renewed on 20 Dec, next starts 1 Jan
SELECT t.clock('2026-12-01 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t07-assign-001', '30000000-0000-4000-8000-000000000009',
  '10000000-0000-4000-8000-000000000002', NULL, '2026-12-02', '2026-12-31', NULL, NULL, '{"amount": 1500, "method": "cash"}'::jsonb));
SELECT t.clock('2026-12-20 11:00+05:30');
SELECT t.eq((public.list_renewals(NULL, 14) -> 'rows' -> 0 ->> 'membership_id')::uuid, t.uuid('a', 'membership_id'), 'term shows as expiring before renewal');
SELECT t.put('b', public.assign_or_renew('t07-renew-0001', '30000000-0000-4000-8000-000000000009',
  '10000000-0000-4000-8000-000000000002', t.uuid('a', 'membership_id'), NULL, NULL, NULL, NULL, '{"amount": 2000, "method": "upi", "reference": "UPI-07"}'::jsonb));
SELECT t.eq(t.get('b') ->> 'start_date', '2027-01-01', 'new term starts 1 Jan');
SELECT t.eq(t.get('b') ->> 'end_date', '2027-01-30', 'new term ends 30 Jan (30 days)');
SELECT t.eq(jsonb_array_length(public.list_renewals(NULL, 14) -> 'rows'), 0, 'expiry follow-up suppressed once renewed');
SELECT t.ok(public.reminder_preview('renewal', t.uuid('a', 'membership_id')) -> 'blocks' @> '[{"code":"ALREADY_RENEWED"}]', 'no renewal nudge');
SELECT t.eq(public.member_entitlement('30000000-0000-4000-8000-000000000009', '2026-12-31') #>> '{current_term,id}',
  t.get('a') ->> 'membership_id', 'access on 31 Dec comes from the old term');
SELECT t.eq(public.member_entitlement('30000000-0000-4000-8000-000000000009', '2027-01-01') #>> '{current_term,id}',
  t.get('b') ->> 'membership_id', 'access on 1 Jan comes from the new term');
SELECT t.eq(public.member_entitlement('30000000-0000-4000-8000-000000000009', '2026-12-31') ->> 'code', 'ELIGIBLE', 'eligible on 31 Dec');
SELECT t.eq(public.member_entitlement('30000000-0000-4000-8000-000000000009', '2027-01-01') ->> 'code', 'ELIGIBLE', 'eligible on 1 Jan');
SELECT t.eq(t.num(public.operations_summary(), 'active_people'), 1::numeric, 'counted as one active person');
SELECT t.eq(t.num(public.member_contracts('30000000-0000-4000-8000-000000000009'), '1', 'outstanding'), 500::numeric,
  'the earlier unpaid ₹500 remains');
SELECT t.eq(public.member_contracts('30000000-0000-4000-8000-000000000009') -> 0 ->> 'term_state', 'scheduled', 'new term is scheduled');
SELECT t.clock('2027-01-01 08:00+05:30');
SELECT t.eq(t.num(public.operations_summary(), 'active_people'), 1::numeric, 'still one active person on 1 Jan');
SELECT t.fails($$SELECT public.assign_or_renew('t07-overlap-01', '30000000-0000-4000-8000-000000000009',
  '10000000-0000-4000-8000-000000000002', NULL, '2027-01-15')$$, 'OVERLAPPING_TERM', 'overlapping terms are refused');
