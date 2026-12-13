-- 13: snooze, promise, waived/discounted amounts, duplicate visit
SELECT t.clock('2026-12-10 11:00+05:30');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.put('m', public.assign_or_renew('t13-assign-001', '30000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000002', NULL, '2026-12-01', NULL, 1800,
  '[{"due_date":"2026-12-05","amount":900},{"due_date":"2026-12-20","amount":900}]'::jsonb));
SELECT t.eq(t.num(t.get('m'), 'discount_amount'), 200::numeric, 'a ₹200 waiver is kept as a discount');
SELECT t.put('i1', t.get('m') -> 'instalments' -> 0 -> 'id');
SELECT t.eq(t.num(public.dues_summary(), 'actionable', 'amount'), 900::numeric, 'overdue ₹900 is actionable');
SELECT public.log_contact('t13-snooze-001', 'dues', t.uuid('i1'), 'snoozed', 'call', 'Travelling', NULL, '2026-12-12 10:00+05:30');
SELECT t.eq(t.num(public.dues_summary(), 'actionable', 'amount'), 0::numeric, 'snoozed instalment leaves the work queue');
SELECT t.ok(public.reminder_preview('dues', t.uuid('i1')) -> 'blocks' @> '[{"code":"SNOOZED"}]', 'no reminder while snoozed');
SELECT t.clock('2026-12-12 11:00+05:30');
SELECT t.eq(t.num(public.dues_summary(), 'actionable', 'amount'), 900::numeric, 'back in the queue when the snooze ends');
SELECT t.fails($$SELECT public.log_contact('t13-promise-01', 'dues', t.uuid('i1'), 'promised', 'call', NULL, '2026-12-01')$$,
  'DATE_INVALID', 'promise date cannot be in the past');
SELECT public.log_contact('t13-promise-02', 'dues', t.uuid('i1'), 'promised', 'call', 'Will pay Monday', '2026-12-14');
SELECT t.ok(public.reminder_preview('dues', t.uuid('i1')) -> 'blocks' @> '[{"code":"PROMISED"}]', 'no reminder before the promised date');
SELECT t.eq(public.list_dues(NULL, 'followup') -> 'rows' -> 0 ->> 'task_state', 'promised', 'follow-up row shows the promise');
SELECT t.clock('2026-12-15 11:00+05:30');
SELECT t.eq(t.num(public.dues_summary(), 'actionable', 'amount'), 900::numeric, 'missed promise comes back');
SELECT t.eq(public.log_contact('t13-promise-02', 'dues', t.uuid('i1'), 'promised', 'call', 'Will pay Monday', '2026-12-14') ->> 'replayed',
  'true', 'logging the same contact twice is safe');
SELECT t.fails($$SELECT public.set_instalment_due_date(t.uuid('i1'), '2026-12-30', '')$$, 'REASON_REQUIRED', 'due date change needs a reason');
SELECT public.set_instalment_due_date(t.uuid('i1'), '2026-12-30', 'Agreed new date with member');
SELECT t.eq(t.num(public.dues_summary(), 'overdue', 'amount'), 0::numeric, 'moved instalment is no longer overdue');
RESET ROLE;
-- Duplicate open visit is refused by the database
INSERT INTO public.attendance_logs (member_id, check_in_time) VALUES ('30000000-0000-4000-8000-000000000004', '2026-12-15 09:00+05:30');
SELECT t.fails($$INSERT INTO public.attendance_logs (member_id, check_in_time) VALUES ('30000000-0000-4000-8000-000000000004', '2026-12-15 09:10+05:30')$$,
  '23505', 'a second open visit is refused');
SELECT t.login('owner');
SET ROLE authenticated;
SELECT t.eq(t.num(public.operations_summary(), 'inside_now'), 1::numeric, 'inside now counts the person once');
