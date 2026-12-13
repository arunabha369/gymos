-- 14: legacy data → dry-run report → backfill (idempotent) → expected exceptions
-- (This database already has the M1 schema; legacy rows are inserted the way the old app wrote them.)
SELECT t.clock('2026-12-10 11:00+05:30');
INSERT INTO public.memberships (id, member_id, plan_id, start_date, end_date, price_paid, status, confirmation_state) VALUES
  ('40000000-0000-4000-8000-000000001401', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '2026-11-01', '2026-11-30', 2000, 'expired', 'legacy_review'),
  ('40000000-0000-4000-8000-000000001402', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '2026-11-20', '2026-12-19', 2000, 'active', 'legacy_review'),
  ('40000000-0000-4000-8000-000000001403', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', '2026-12-01', '2026-12-30', 0, 'active', 'legacy_review');
INSERT INTO public.payments (membership_id, member_id, amount, payment_method, status, paid_at, transaction_ref) VALUES
  ('40000000-0000-4000-8000-000000001401', '30000000-0000-4000-8000-000000000001', 1500, 'upi', 'partially_paid', '2026-11-01 10:00+05:30', 'UPI-DUP-1'),
  ('40000000-0000-4000-8000-000000001401', '30000000-0000-4000-8000-000000000001', 1000, 'cash', 'completed', '2026-11-05 10:00+05:30', NULL),
  ('40000000-0000-4000-8000-000000001402', '30000000-0000-4000-8000-000000000001', 500, 'upi', 'completed', '2026-11-20 10:00+05:30', 'UPI-DUP-1'),
  ('40000000-0000-4000-8000-000000001402', '30000000-0000-4000-8000-000000000001', 300, 'upi', 'refunded', '2026-11-21 10:00+05:30', 'UPI-R');

SELECT t.put('r', public.m1_reconciliation_report());
SELECT t.eq(t.num(t.get('r'), 'partially_paid_rows'), 1::numeric, 'report finds the legacy partially_paid row');
SELECT t.eq(t.num(t.get('r'), 'new_rule_cash_in'), 3000::numeric, 'report shows ₹3,000 received under the new rule');
SELECT t.eq(t.num(t.get('r'), 'old_rule_completed_only'), 1500::numeric, 'and ₹1,500 under the old completed-only rule');
SELECT t.eq((t.get('r') ->> 'backfill_done')::boolean, false, 'report changes nothing');
SELECT t.eq((SELECT count(*) FROM public.instalments)::int, 0, 'no schedules before the backfill');

SELECT t.login('admin');
SET ROLE authenticated;
SELECT t.fails($$SELECT public.m1_apply_backfill()$$, 'PERMISSION_DENIED', 'only the owner can run the backfill');
SELECT t.login('owner');
SELECT t.put('b', public.m1_apply_backfill('owner reviewed the report'));
RESET ROLE;
SELECT t.eq(t.num(t.get('b'), 'applied', 'statuses_mapped'), 1::numeric, 'partially_paid mapped to partial');
SELECT t.eq((SELECT legacy_status FROM public.payments WHERE status = 'partial'), 'partially_paid', 'original status kept');
SELECT t.eq(t.num(t.get('b'), 'applied', 'schedules_created'), 2::numeric, 'two undated review instalments created');
SELECT t.eq((SELECT string_agg(kind, ',' ORDER BY kind) FROM public.reconciliation_exceptions WHERE state = 'open'),
  'duplicate_reference,legacy_refunded,overlapping_terms,overpayment,unverified_zero_total', 'expected exceptions raised');
SELECT t.eq((SELECT amount FROM public.reconciliation_exceptions WHERE kind = 'overpayment'), 500.00, '₹500 overpaid on the first term');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.eq(t.num(public.dues_summary(), 'undated', 'amount'), 1500::numeric, '₹1,500 left on the second term waits for review');
SELECT t.eq(t.num(public.dues_summary(), 'actionable', 'amount'), 0::numeric, 'nothing actionable from legacy data');
SELECT t.eq(t.num(public.owner_summary('2026-11-01', '2026-11-30'), 'collections', 'gross'), 3000::numeric, 'November received ₹3,000');
SELECT t.put('b2', public.m1_apply_backfill('second run'));
SELECT t.eq(t.num(t.get('b2'), 'applied', 'schedules_created'), 0::numeric, 'running the backfill again changes nothing');
SELECT t.eq(t.num(t.get('b2'), 'applied', 'allocations_created'), 0::numeric, 'no double allocation on a second run');
SELECT t.fails($$SELECT public.confirm_legacy_contract('40000000-0000-4000-8000-000000001402', 'checked')$$, 'REVIEW_INCOMPLETE',
  'a legacy term needs dates before confirming');
RESET ROLE;
SELECT t.put('i2', to_jsonb((SELECT id FROM public.instalments WHERE membership_id = '40000000-0000-4000-8000-000000001402')));
SET ROLE authenticated;
SELECT public.set_instalment_due_date(t.uuid('i2'),
  '2026-12-15', 'Checked paper register');
SELECT public.confirm_legacy_contract('40000000-0000-4000-8000-000000001402', 'Checked paper register');
SELECT t.eq(t.num(public.dues_summary(), 'future', 'amount'), 1500::numeric, 'confirmed balance joins the normal schedule');
