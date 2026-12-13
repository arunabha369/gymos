-- 19: the member timeline's calls and notes. Desk roles read them through one RPC;
-- trainers and inactive accounts are refused, and "chat opened" stays "chat opened".
SELECT t.clock('2026-09-01 11:00+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT t.put('a', public.assign_or_renew('t19-assign-a', '30000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000002', NULL, NULL, NULL, NULL,
  '[{"due_date": "2026-09-01", "amount": 2000}]'::jsonb, NULL));
SELECT public.log_contact('t19-note-000001', 'dues', t.uuid('a', 'instalments', '0', 'id'), 'note', 'call', 'Will come on Friday');
RESET ROLE;
SELECT t.clock('2026-09-01 11:30+05:30');
SELECT t.login('desk');
SET ROLE authenticated;
SELECT public.log_contact('t19-promise-001', 'dues', t.uuid('a', 'instalments', '0', 'id'), 'promised', 'call', NULL, '2026-09-05');

SELECT t.put('h', public.member_contact_history('30000000-0000-4000-8000-000000000008'));
SELECT t.eq(jsonb_array_length(t.get('h')), 2, 'desk sees both contact events');
SELECT t.eq(t.get('h') -> 0 ->> 'outcome', 'promised', 'newest first');
SELECT t.eq(t.get('h') -> 0 ->> 'promise_date', '2026-09-05', 'promise date comes with the event');
SELECT t.eq(t.get('h') -> 1 ->> 'notes', 'Will come on Friday', 'note text kept');
SELECT t.eq(jsonb_array_length(public.member_contact_history('30000000-0000-4000-8000-000000000008', 1)), 1, 'limit respected');
SELECT t.eq(public.member_contact_history('99999999-0000-4000-8000-000000000000'), '[]'::jsonb, 'unknown member gives an empty list');
RESET ROLE;

SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.eq(jsonb_array_length(public.member_contact_history('30000000-0000-4000-8000-000000000008')), 2, 'owner sees them too');
RESET ROLE;

SELECT t.login('trainer');
SET ROLE authenticated;
SELECT t.fails($$SELECT public.member_contact_history('30000000-0000-4000-8000-000000000008')$$, 'PERMISSION_DENIED',
  'trainer cannot read contact history');
RESET ROLE;

SELECT t.login('inactive');
SET ROLE authenticated;
SELECT t.fails($$SELECT public.member_contact_history('30000000-0000-4000-8000-000000000008')$$, 'PERMISSION_DENIED',
  'inactive account cannot read contact history');
RESET ROLE;

SELECT t.logout();
SET ROLE anon;
SELECT t.fails($$SELECT public.member_contact_history('30000000-0000-4000-8000-000000000008')$$, '42501',
  'anonymous visitor has no access');
RESET ROLE;
