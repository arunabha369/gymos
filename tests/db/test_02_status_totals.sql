-- 02: ₹2,000 completed, ₹500 partial, ₹700 pending, ₹300 failed → gross ₹2,500 everywhere
SELECT t.clock('2026-12-10 11:00+05:30');
INSERT INTO public.memberships (id, member_id, plan_id, start_date, end_date, price_paid, status)
VALUES ('40000000-0000-4000-8000-000000000201', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002',
        '2026-12-01', '2026-12-30', 2000, 'active');
INSERT INTO public.payments (membership_id, member_id, amount, payment_method, status, paid_at, transaction_ref) VALUES
  ('40000000-0000-4000-8000-000000000201', '30000000-0000-4000-8000-000000000002', 2000, 'upi',  'completed', '2026-12-05 10:00+05:30', 'UPI-02-A'),
  ('40000000-0000-4000-8000-000000000201', '30000000-0000-4000-8000-000000000002', 500,  'cash', 'partial',   '2026-12-05 11:00+05:30', NULL),
  ('40000000-0000-4000-8000-000000000201', '30000000-0000-4000-8000-000000000002', 700,  'upi',  'pending',   '2026-12-05 12:00+05:30', 'UPI-02-B'),
  ('40000000-0000-4000-8000-000000000201', '30000000-0000-4000-8000-000000000002', 300,  'cash', 'failed',    '2026-12-05 13:00+05:30', NULL);

SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('sum', public.owner_summary('2026-12-01', '2026-12-10'));
SELECT t.eq(t.num(t.get('sum'), 'collections', 'gross'), 2500::numeric, 'dashboard gross is ₹2,500');
SELECT t.eq(t.num(t.get('sum'), 'collections', 'receipts'), 2::numeric, 'two cash-in receipts');
SELECT t.eq(t.num(t.get('sum'), 'collections', 'excluded_pending_failed'), 2::numeric, 'pending and failed are excluded, and counted');
SELECT t.eq((SELECT sum((r ->> 'gross')::numeric) FROM jsonb_array_elements(public.collection_series('2026-12-01', '2026-12-10', 'day') -> 'rows') r),
  2500::numeric, 'chart series totals ₹2,500');
SELECT t.eq((SELECT (r ->> 'gross')::numeric FROM jsonb_array_elements(public.collection_series('2026-12-01', '2026-12-31', 'month') -> 'rows') r),
  2500::numeric, 'monthly series is ₹2,500');
SELECT t.put('all', public.list_receipts('2026-12-01', '2026-12-10'));
SELECT t.eq(t.num(t.get('all'), 'totals', 'gross_in_range'), 2500::numeric, 'transactions page gross is ₹2,500');
SELECT t.eq(t.num(t.get('all'), 'totals', 'filtered_rows'), 4::numeric, 'all four rows are listed');
SELECT t.put('upi', public.list_receipts('2026-12-01', '2026-12-10', 'upi'));
SELECT t.eq(t.num(t.get('upi'), 'totals', 'gross_in_range'), 2500::numeric, 'method filter keeps the range gross');
SELECT t.eq(t.num(t.get('upi'), 'totals', 'filtered_subtotal'), 2000::numeric, 'UPI subtotal is ₹2,000');
SELECT t.eq(t.num(t.get('upi'), 'totals', 'excluded', 'pending'), 1::numeric, 'pending UPI shown as excluded');
SELECT t.eq(t.num(public.list_receipts('2026-12-01', '2026-12-10', 'cash'), 'totals', 'filtered_subtotal'), 500::numeric, 'cash subtotal is ₹500');
RESET ROLE;
SELECT t.eq(t.num(public.m1_reconciliation_report(), 'new_rule_cash_in'), 2500::numeric, 'reconciliation report agrees');
SELECT t.eq(t.num(public.m1_reconciliation_report(), 'old_rule_completed_only'), 2000::numeric, 'old completed-only rule differs (₹2,000)');
