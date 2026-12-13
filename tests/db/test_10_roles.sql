-- 10: trainer, desk, inactive and visitor access at the data boundary
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t10-assign-001', '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002', NULL, NULL, NULL, NULL, NULL, '{"amount": 500, "method": "cash"}'::jsonb));
SELECT t.put('b', public.assign_or_renew('t10-assign-002', '30000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002'));
RESET ROLE;
INSERT INTO public.member_documents (member_id, document_name, file_name, file_path)
VALUES ('30000000-0000-4000-8000-000000000001', 'ID', 'id.pdf', 'x/id.pdf');
INSERT INTO public.attendance_logs (member_id, check_in_time) VALUES
  ('30000000-0000-4000-8000-000000000001', '2026-12-10 09:00+05:30'),
  ('30000000-0000-4000-8000-000000000002', '2026-12-10 09:05+05:30');

-- Trainer
SELECT t.login('trainer');
SET ROLE authenticated;
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 0, 'trainer sees no payments');
SELECT t.eq((SELECT count(*) FROM public.memberships)::int, 0, 'trainer sees no contracts');
SELECT t.eq((SELECT count(*) FROM public.members)::int, 1, 'trainer sees only the member they coach');
SELECT t.eq((SELECT count(*) FROM public.member_documents)::int, 0, 'trainer sees no member documents');
SELECT t.eq((SELECT count(*) FROM public.attendance_logs)::int, 1, 'trainer sees visits of their member only');
SELECT t.eq((SELECT count(*) FROM public.enquiries)::int, 0, 'trainer sees no enquiries');
SELECT t.fails($$SELECT count(*) FROM public.instalments$$, '42501', 'trainer cannot read instalments');
SELECT t.fails($$SELECT public.list_dues()$$, 'PERMISSION_DENIED', 'trainer cannot list dues');
SELECT t.fails($$SELECT public.owner_summary()$$, 'PERMISSION_DENIED', 'trainer cannot see the money overview');
SELECT t.fails($$SELECT public.list_receipts()$$, 'PERMISSION_DENIED', 'trainer cannot list receipts');
SELECT t.fails($$SELECT public.member_entitlement('30000000-0000-4000-8000-000000000002')$$, 'PERMISSION_DENIED',
  'trainer cannot check a member they do not coach');
SELECT t.ok(public.member_entitlement('30000000-0000-4000-8000-000000000001') -> 'unpaid_amount' = 'null'::jsonb,
  'trainer check-in view hides money');
SELECT t.ok(public.operations_summary() -> 'expiring_without_successor_7d' = 'null'::jsonb, 'trainer counts hide renewals');
WITH u AS (UPDATE public.members SET full_name = 'x' RETURNING 1) SELECT t.eq(count(*)::int, 0, 'trainer edits change no member') FROM u;

-- Desk staff
SELECT t.login('desk');
SELECT t.fails($$SELECT public.owner_summary()$$, 'PERMISSION_DENIED', 'desk cannot see the owner overview');
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 1, 'desk sees their own receipt from today');
SELECT t.eq(public.list_receipts('2026-01-01', '2026-12-31') ->> 'scope', 'own_today', 'desk receipt list is limited to today');
SELECT t.fails($$INSERT INTO public.payments (member_id, amount, payment_method) VALUES ('30000000-0000-4000-8000-000000000002', 1, 'cash')$$,
  '42501', 'desk cannot write payments directly');
SELECT t.fails($$UPDATE public.memberships SET price_paid = 1$$, '42501', 'desk cannot edit contracts directly');
SELECT t.fails($$DELETE FROM public.payments$$, '42501', 'desk cannot delete receipts');
SELECT t.fails($$INSERT INTO public.payment_allocations (payment_id, instalment_id, amount) SELECT id, id, 1 FROM public.payments$$,
  '42501', 'desk cannot write allocations directly');
WITH u AS (UPDATE public.membership_plans SET price = 1 RETURNING 1) SELECT t.eq(count(*)::int, 0, 'desk cannot change plan prices') FROM u;
SELECT t.eq((SELECT count(*) FROM public.membership_plans)::int, 4, 'desk can read plans');
SELECT t.fails($$DELETE FROM public.members WHERE id = '30000000-0000-4000-8000-000000000001'$$, '23503',
  'a member with receipts cannot be deleted');
SELECT t.login('desk2');
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 0, 'another desk account does not see that receipt');
SELECT t.eq(t.num(public.list_receipts(NULL, NULL, NULL, NULL, NULL, 50, NULL, t.uuid('a', 'membership_id')), 'totals', 'gross_in_range'),
  500::numeric, 'desk can see receipts of a contract they are collecting on');

-- Admin and owner
SELECT t.login('admin');
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 1, 'admin reads all receipts');
SELECT t.eq((SELECT count(*) FROM public.audit_events)::int, 0, 'admin does not read the audit log');
SELECT t.login('owner');
SELECT t.ok((SELECT count(*) FROM public.audit_events) >= 3, 'owner reads the audit log');
SELECT t.fails($$UPDATE public.audit_events SET reason = 'x'$$, '42501', 'audit log cannot be edited');
SELECT t.fails($$UPDATE public.profiles SET is_active = false WHERE id = auth.uid()$$, 'at least one active owner',
  'last active owner cannot be switched off');

-- Inactive account
SELECT t.login('inactive');
SELECT t.eq((SELECT count(*) FROM public.members)::int, 0, 'inactive account sees no members');
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 0, 'inactive account sees no payments');
SELECT t.fails($$SELECT public.list_dues()$$, 'PERMISSION_DENIED', 'inactive account cannot list dues');
SELECT t.fails($$SELECT public.operations_summary()$$, 'PERMISSION_DENIED', 'inactive account gets no counts');

-- Visitor (not signed in)
RESET ROLE;
SELECT t.logout();
SET ROLE anon;
SELECT t.fails($$SELECT count(*) FROM public.trainers$$, '42501', 'visitors cannot read the trainers table');
SELECT t.eq((SELECT count(*) FROM public.public_trainers)::int, 1, 'visitors read the safe trainer view');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'public_trainers' AND column_name IN ('phone', 'email', 'dob')),
  'trainer view has no phone, email or birth date');
SELECT t.eq((SELECT count(*) FROM public.members)::int, 0, 'visitors see no members');
SELECT t.eq((SELECT count(*) FROM public.payments)::int, 0, 'visitors see no payments');
SELECT t.fails($$SELECT public.list_dues()$$, '42501', 'visitors cannot call dues');
SELECT t.fails($$SELECT public.collect_payment('t10-anon-0001', gen_random_uuid(), 1, 'cash')$$, '42501', 'visitors cannot collect');
SELECT t.fails($$SELECT public.submit_public_enquiry('Test Visitor', '12')$$, 'PHONE_INVALID', 'enquiry needs a valid phone');
SELECT (public.submit_public_enquiry('Test Visitor', '9811111111') ->> 'success');
SELECT (public.submit_public_enquiry('Test Visitor', '9811111111') ->> 'success');
SELECT (public.submit_public_enquiry('Test Visitor', '9811111111') ->> 'success');
SELECT t.fails($$SELECT public.submit_public_enquiry('Test Visitor', '9811111111')$$, 'RATE_LIMITED', 'fourth enquiry in an hour is refused');
RESET ROLE;
UPDATE public.gym_settings SET is_website_enabled = false;
SET ROLE anon;
SELECT t.eq((SELECT count(*) FROM public.public_trainers)::int, 0, 'trainer view is empty while the website is off');
SELECT t.fails($$SELECT public.submit_public_enquiry('Test Visitor', '9822222222')$$, 'WEBSITE_DISABLED', 'enquiries closed while the website is off');
RESET ROLE;
