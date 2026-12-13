-- 12: receipts across pages, a late-page refund exception, search, and errors that never look like zero
SELECT t.clock('2026-12-31 20:00+05:30');
INSERT INTO public.payments (member_id, amount, payment_method, status, paid_at, receipt_number)
SELECT ('30000000-0000-4000-8000-00000000000' || (1 + g % 5))::uuid, 100, CASE WHEN g % 2 = 0 THEN 'cash' ELSE 'upi' END,
       'completed', '2026-12-01 09:00+05:30'::timestamptz + (g || ' hours')::interval, 'LEG-' || lpad(g::text, 4, '0')
FROM generate_series(1, 120) g;
INSERT INTO public.payments (member_id, amount, payment_method, status, paid_at, receipt_number)
VALUES ('30000000-0000-4000-8000-000000000002', 250, 'upi', 'refunded', '2026-12-01 08:00+05:30', 'LEG-REFUND');
SELECT public.m1_apply_backfill('test 12');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('p1', public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, NULL, 50));
SELECT t.put('p2', public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, NULL, 50, t.get('p1') -> 'next_cursor'));
SELECT t.put('p3', public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, NULL, 50, t.get('p2') -> 'next_cursor'));
SELECT t.eq(jsonb_array_length(t.get('p1') -> 'rows') + jsonb_array_length(t.get('p2') -> 'rows') + jsonb_array_length(t.get('p3') -> 'rows'),
  121, 'three pages hold all 121 rows');
SELECT t.ok(t.get('p3') -> 'next_cursor' = 'null'::jsonb, 'last page has no next page');
SELECT t.eq((SELECT count(DISTINCT r ->> 'id') FROM (
    SELECT jsonb_array_elements(t.get('p1') -> 'rows') r UNION ALL SELECT jsonb_array_elements(t.get('p2') -> 'rows')
    UNION ALL SELECT jsonb_array_elements(t.get('p3') -> 'rows')) x)::int, 121, 'no row repeats across pages');
SELECT t.eq(t.num(t.get('p1'), 'totals', 'gross_in_range'), 12000::numeric, 'page 1 shows the full total');
SELECT t.eq(t.num(t.get('p3'), 'totals', 'gross_in_range'), 12000::numeric, 'page 3 shows the same full total');
SELECT t.eq(t.num(t.get('p1'), 'totals', 'excluded', 'refunded_needs_reconciliation'), 1::numeric, 'refund counted on page 1');
SELECT t.eq((SELECT r ->> 'exception' FROM jsonb_array_elements(t.get('p3') -> 'rows') r WHERE r ->> 'receipt_number' = 'LEG-REFUND'),
  'legacy_refunded', 'refund on the last page carries its exception');
SELECT t.eq(t.num(public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, 'T-002', 50), 'totals', 'filtered_subtotal'),
  2400::numeric, 'search narrows the subtotal');
SELECT t.eq(t.num(public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, 'T-002', 50), 'totals', 'gross_in_range'),
  12000::numeric, 'search keeps the range total');
SELECT t.fails($$SELECT public.list_receipts('2026-12-01', '2026-12-31', NULL, NULL, NULL, 50, '{"paid_at":"not a date","id":"x"}')$$,
  '22007', 'a broken request fails loudly instead of returning ₹0');
SELECT t.fails($$SELECT public.list_dues(NULL, 'nonsense')$$, 'FILTER_INVALID', 'an unknown filter fails loudly');
SELECT t.eq(t.num(public.owner_summary('2026-12-01', '2026-12-31'), 'collections', 'gross'), 12000::numeric, 'dashboard agrees on ₹12,000');
