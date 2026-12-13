-- 01: ₹3,000 term, ₹1,000 + ₹800 UPI + ₹1,200 cash → 2,000 → 1,200 → 0
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;

SELECT t.put('ms', public.assign_or_renew('t01-assign-0001', '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001', NULL, NULL, NULL, NULL, NULL,
  '{"amount": 1000, "method": "cash"}'::jsonb));
SELECT t.eq(t.num(t.get('ms'), 'balance', 'outstanding'), 2000::numeric, 'after ₹1,000 the balance is ₹2,000');
SELECT t.eq(t.get('ms') #>> '{payment,status}', 'partial', 'first receipt is partial');
SELECT t.eq(t.get('ms') ->> 'end_date', '2027-03-09', '90-day plan ends start + 89 days');

-- A follow-up task is opened by a staff action
SELECT t.put('c1', public.log_contact('t01-contact-001', 'dues', t.uuid('ms', 'instalments', '0', 'id'),
  'contacted_manually', 'call', 'Spoke at the desk'));

SELECT t.put('p2', public.collect_payment('t01-pay-00002', t.uuid('ms', 'membership_id'), 800, 'upi',
  NULL, NULL, 'UPI-T01-0002'));
SELECT t.eq(t.num(t.get('p2'), 'balance', 'outstanding'), 1200::numeric, 'after ₹800 UPI the balance is ₹1,200');
SELECT t.eq((t.get('p2') ->> 'open_tasks')::int, 1, 'task still open while ₹1,200 is due');

SELECT t.put('p3', public.collect_payment('t01-pay-00003', t.uuid('ms', 'membership_id'), 1200, 'cash'));
SELECT t.eq(t.num(t.get('p3'), 'balance', 'outstanding'), 0::numeric, 'after ₹1,200 cash nothing is due');
SELECT t.eq(t.get('p3') ->> 'status', 'completed', 'last receipt is completed');
SELECT t.eq((t.get('p3') ->> 'open_tasks')::int, 0, 'dues task closed by the payment');

-- Overpaying is refused
SELECT t.fails($$SELECT public.collect_payment('t01-pay-00004', t.uuid('ms', 'membership_id'), 1, 'cash')$$,
  'NOTHING_DUE', 'no more payments on a paid term');

RESET ROLE;
-- Three receipts with sequential numbers and frozen snapshots
SELECT t.eq((SELECT count(*) FROM public.payments WHERE membership_id = t.uuid('ms', 'membership_id'))::int, 3, 'three receipts');
SELECT t.eq((SELECT string_agg(receipt_number, ',' ORDER BY receipt_seq) FROM public.payments),
  'GYM-RCP-FY2026-27-000001,GYM-RCP-FY2026-27-000002,GYM-RCP-FY2026-27-000003', 'receipt numbers run in order');
SELECT t.eq((SELECT string_agg((receipt_snapshot #>> '{payment_breakdown,remaining_due}')::numeric::int::text, ',' ORDER BY receipt_seq) FROM public.payments),
  '2000,1200,0', 'each snapshot shows the balance at that moment');
SELECT t.eq((SELECT string_agg((receipt_snapshot #>> '{payment_breakdown,previously_paid}')::numeric::int::text, ',' ORDER BY receipt_seq) FROM public.payments),
  '0,1000,1800', 'each snapshot shows what was paid before');
SELECT t.eq((SELECT state FROM public.follow_up_tasks), 'done', 'task row is done');
SELECT t.eq((SELECT suppression_reason FROM public.follow_up_tasks), 'paid', 'task closed because it was paid');

-- Replaying a request returns the original receipt, never a new one
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.eq(public.collect_payment('t01-pay-00002', t.uuid('ms', 'membership_id'), 800, 'upi', NULL, NULL, 'UPI-T01-0002') ->> 'receipt_number',
  'GYM-RCP-FY2026-27-000002', 'replay returns the original receipt');
RESET ROLE;
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 3, 'still three receipts after replay');
