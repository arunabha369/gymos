-- 11: Bengali preview for a verified payer, open chat, opt-out, unverified shared number
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('e', public.assign_or_renew('t11-assign-001', '30000000-0000-4000-8000-000000000005',
  '10000000-0000-4000-8000-000000000002', NULL, NULL, NULL, NULL, NULL, '{"amount": 500.50, "method": "cash"}'::jsonb));
SELECT t.put('inst', t.get('e') -> 'instalments' -> 0 -> 'id');
SELECT t.ok(public.reminder_preview('dues', t.uuid('inst')) -> 'blocks' @> '[{"code":"NO_CONSENT"}]', 'no reminder without consent');
SELECT t.fails($$SELECT public.set_communication_preference('30000000-0000-4000-8000-000000000005', 'dues', 'bn')$$,
  'CONSENT_SOURCE_REQUIRED', 'consent needs a source');
SELECT public.set_communication_preference('30000000-0000-4000-8000-000000000005', 'dues', 'bn', 'whatsapp', true, 'Asked at the desk');
SELECT t.put('p', public.reminder_preview('dues', t.uuid('inst')));
SELECT t.eq((t.get('p') ->> 'can_open')::boolean, true, 'verified payer with consent can be reminded');
SELECT t.eq(t.get('p') ->> 'language', 'bn', 'preview is in Bengali');
SELECT t.ok(position('কিস্তিতে ₹1,499.50 বাকি আছে' IN t.get('p') ->> 'text') > 0, 'Bengali text has the live balance');
SELECT t.ok(position('Test Fitness Studio' IN t.get('p') ->> 'text') > 0, 'text names the gym');
SELECT t.ok((t.get('p') ->> 'wa_url') LIKE 'https://wa.me/919800000005?text=%', 'chat link goes to the member''s number');
SELECT t.eq(t.get('p') #>> '{recipient,destination_masked}', '+91 ••••••0005', 'number is masked in the preview');

-- Opening the chat is recorded as opened, never as delivered
SELECT t.put('c', public.log_contact('t11-open-00001', 'dues', t.uuid('inst'), 'chat_opened', 'whatsapp', NULL, NULL, NULL, NULL,
  (t.get('p') ->> 'balance_revision')::int, 'bn', 'dues'));
SELECT t.eq(t.get('c') #>> '{task,last_outcome}', 'chat_opened', 'task shows chat opened');
SELECT t.ok(public.reminder_preview('dues', t.uuid('inst')) -> 'blocks' @> '[{"code":"DAILY_LIMIT"}]', 'one nudge per person per day');
SELECT t.eq((public.reminder_preview('dues', t.uuid('inst')) ->> 'next_allowed_at')::timestamptz, '2026-12-11 10:00+05:30'::timestamptz,
  'next nudge tomorrow at 10 AM');

-- A payment makes an old draft stale
SELECT public.collect_payment('t11-pay-000001', t.uuid('e', 'membership_id'), 100, 'cash');
SELECT t.fails($$SELECT public.log_contact('t11-open-00002', 'dues', t.uuid('inst'), 'chat_opened', 'whatsapp', NULL, NULL, NULL, NULL,
  (t.get('p') ->> 'balance_revision')::int)$$, 'STALE_DRAFT', 'a draft made before a payment cannot be logged as sent');

-- Opt-out stops outreach
SELECT public.log_contact('t11-optout-001', 'dues', t.uuid('inst'), 'opt_out', 'whatsapp', 'Asked to stop');
SELECT t.ok(public.reminder_preview('dues', t.uuid('inst')) -> 'blocks' @> '[{"code":"OPTED_OUT"}]', 'opted-out member is blocked');
SELECT t.eq((public.reminder_preview('dues', t.uuid('inst')) ->> 'can_open')::boolean, false, 'no chat link after opt-out');

-- Shared, unverified number: generic callback only
SELECT t.put('h', public.assign_or_renew('t11-assign-002', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002'));
SELECT public.set_communication_preference('30000000-0000-4000-8000-000000000008', 'dues', 'en', 'whatsapp', false, 'Family number given at joining');
SELECT t.put('hp', public.reminder_preview('dues', (t.get('h') -> 'instalments' -> 0 ->> 'id')::uuid));
SELECT t.eq(t.get('hp') ->> 'template_key', 'callback', 'unverified payer gets the callback text');
SELECT t.eq((t.get('hp') ->> 'discloses_balance')::boolean, false, 'balance not disclosed');
SELECT t.ok(position('₹' IN t.get('hp') ->> 'text') = 0, 'no amount in the text');
SELECT t.ok(t.get('hp') -> 'amount' = 'null'::jsonb, 'no amount in the response');

-- Blank and invalid phones
SELECT t.put('f', public.assign_or_renew('t11-assign-003', '30000000-0000-4000-8000-000000000006',
  '10000000-0000-4000-8000-000000000002'));
SELECT t.ok(public.reminder_preview('dues', (t.get('f') -> 'instalments' -> 0 ->> 'id')::uuid) -> 'blocks' @> '[{"code":"INVALID_PHONE"}]',
  'blank phone is blocked');
SELECT t.fails($$SELECT public.set_communication_preference('30000000-0000-4000-8000-000000000007', 'dues', 'en', 'whatsapp', true, 'desk')$$,
  'INVALID_PHONE', 'invalid phone cannot be given consent');

-- Changed number needs consent again
RESET ROLE;
UPDATE public.members SET phone = '9800000088' WHERE id = '30000000-0000-4000-8000-000000000008';
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.ok(public.reminder_preview('dues', (t.get('h') -> 'instalments' -> 0 ->> 'id')::uuid) -> 'blocks' @> '[{"code":"NUMBER_CHANGED"}]',
  'a changed number needs fresh consent');

-- Quiet hours and an unset gym name
SELECT t.clock('2026-12-10 19:00+05:30');
SELECT t.ok(public.reminder_preview('dues', (t.get('h') -> 'instalments' -> 0 ->> 'id')::uuid) -> 'blocks' @> '[{"code":"OUTSIDE_WINDOW"}]',
  'no reminders after 6 PM');
RESET ROLE;
UPDATE public.gym_settings SET name = 'My Gym Organization';
SET ROLE authenticated;
SELECT t.ok(public.reminder_preview('dues', (t.get('h') -> 'instalments' -> 0 ->> 'id')::uuid) -> 'blocks' @> '[{"code":"GYM_NAME_UNVERIFIED"}]',
  'placeholder gym name blocks reminders');

-- Hindi and renewal templates render
RESET ROLE;
SELECT t.ok(position('किस्त' IN public.m1_render(public.m1_template('dues', 'hi'), '{"amount":"₹10"}')) > 0, 'Hindi dues template');
SELECT t.ok(position('রিনিউ' IN public.m1_template('renewal', 'bn')) > 0, 'Bengali renewal template');
SELECT t.eq(public.url_encode('a b&₹'), 'a%20b%26%E2%82%B9', 'chat text is URL encoded');
SELECT t.eq((SELECT count(*) FROM public.contact_events WHERE outcome NOT IN ('chat_opened', 'opt_out'))::int, 0,
  'no delivery state is ever recorded');
