-- 08: ₹10.50 at 18:29 UTC 31 Mar and ₹20.25 at 18:30 UTC → 31 Mar and 1 Apr IST, ₹30.75 total
SELECT t.clock('2027-04-01 12:00+05:30');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('m', public.assign_or_renew('t08-assign-001', '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000004', NULL, '2027-03-31', NULL, 100));
SELECT t.put('p1', public.collect_payment('t08-pay-000001', t.uuid('m', 'membership_id'), 10.50, 'cash', NULL, '2027-03-31 18:29:00+00'));
SELECT t.put('p2', public.collect_payment('t08-pay-000002', t.uuid('m', 'membership_id'), 20.25, 'cash', NULL, '2027-03-31 18:30:00+00'));
SELECT t.eq(t.get('p1') #>> '{receipt_snapshot,business_date}', '2027-03-31', '18:29 UTC is 31 Mar in India');
SELECT t.eq(t.get('p2') #>> '{receipt_snapshot,business_date}', '2027-04-01', '18:30 UTC is 1 Apr in India');
SELECT t.eq(t.get('p1') ->> 'receipt_number', 'GYM-RCP-FY2026-27-000001', 'March receipt belongs to FY 2026-27');
SELECT t.eq(t.get('p2') ->> 'receipt_number', 'GYM-RCP-FY2027-28-000001', 'April receipt starts FY 2027-28');
SELECT t.put('s', public.collection_series('2027-03-31', '2027-04-01', 'day'));
SELECT t.eq((t.get('s') -> 'rows' -> 0 ->> 'gross')::numeric, 10.50::numeric, '31 Mar shows ₹10.50');
SELECT t.eq((t.get('s') -> 'rows' -> 1 ->> 'gross')::numeric, 20.25::numeric, '1 Apr shows ₹20.25');
SELECT t.eq(t.num(public.owner_summary('2027-03-31', '2027-04-01'), 'collections', 'gross'), 30.75::numeric, 'combined ₹30.75');
SELECT t.eq(t.num(public.owner_summary(), 'today', 'gross'), 20.25::numeric, 'today (1 Apr) is ₹20.25');
SELECT t.eq(t.num(public.owner_summary('2027-03-01', '2027-03-31'), 'collections', 'gross'), 10.50::numeric, 'March total is ₹10.50');
RESET ROLE;
SELECT t.eq(public.format_inr(30.75), '₹30.75', 'paise are kept');
SELECT t.eq(public.format_inr(0.5), '₹0.50', 'fifty paise shows as ₹0.50');
SELECT t.eq(public.format_inr(123456.5), '₹1,23,456.50', 'Indian digit grouping');
SELECT t.eq(public.format_inr(2000), '₹2,000', 'whole rupees without paise');
SELECT t.eq(public.business_date('2026-12-31 18:30:00+00'), '2027-01-01'::date, 'New Year at midnight IST');
