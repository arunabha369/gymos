-- ====================================================================
-- Rollback for 20261213_m1_collections.sql (rehearsed on a local copy)
-- ====================================================================
-- Puts access rules back to the state after 20261212 so the pre-M1
-- screens (main branch) work again. It deletes no data: receipts,
-- instalments, allocations, follow-up history and audit rows stay in
-- their tables, unused. Re-running the M1 migration afterwards restores
-- the M1 rules (it is safe to run more than once).
--
-- Run only after a backup, and only together with redeploying the
-- pre-M1 frontend. Never replay schema.sql against a live database.
-- ====================================================================
BEGIN;

-- 1. Stop the new commands being called from the app
DO $$
DECLARE f RECORD;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname IN (
             'assign_or_renew', 'collect_payment', 'apply_unallocated_receipt', 'set_instalment_due_date',
             'confirm_legacy_contract', 'resolve_reconciliation_exception', 'list_dues', 'dues_summary',
             'list_renewals', 'owner_summary', 'collection_series', 'list_receipts', 'list_reconciliation_exceptions',
             'member_contracts', 'member_contact_history', 'member_entitlement', 'operations_summary', 'reminder_preview', 'log_contact',
             'set_communication_preference', 'set_trainer_assignment', 'm1_apply_backfill', 'm1_reconciliation_report')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END $$;

-- 2. Remove the role-scoped policies M1 added on existing tables
DROP POLICY IF EXISTS "Desk manage appointments" ON public.appointments;
DROP POLICY IF EXISTS "Trainers manage own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Desk manage attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Trainers read assigned attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Desk manage enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Desk manage member_documents" ON public.member_documents;
DROP POLICY IF EXISTS "Desk manage members" ON public.members;
DROP POLICY IF EXISTS "Trainers read assigned members" ON public.members;
DROP POLICY IF EXISTS "Admins manage plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Staff read plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Public read public membership plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Desk read memberships" ON public.memberships;
DROP POLICY IF EXISTS "Admins read payments" ON public.payments;
DROP POLICY IF EXISTS "Staff read own receipts today" ON public.payments;
DROP POLICY IF EXISTS "Desk manage trainer_attendance" ON public.trainer_attendance;
DROP POLICY IF EXISTS "Trainers read own trainer_attendance" ON public.trainer_attendance;
DROP POLICY IF EXISTS "Admins manage trainers" ON public.trainers;
DROP POLICY IF EXISTS "Staff read trainers" ON public.trainers;
DROP POLICY IF EXISTS "Staff manage member photos" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage member documents" ON storage.objects;

-- 3. Restore the 20261212 policies
CREATE POLICY "Staff manage appointments" ON public.appointments FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage attendance" ON public.attendance_logs FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage enquiries" ON public.enquiries FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage member_documents" ON public.member_documents FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage members" ON public.members FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage membership_plans" ON public.membership_plans FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Public read public membership plans" ON public.membership_plans FOR SELECT TO anon USING (is_public = true AND status = 'active');
CREATE POLICY "Staff manage memberships" ON public.memberships FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage payments" ON public.payments FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage trainer_attendance" ON public.trainer_attendance FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage trainers" ON public.trainers FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Public read website trainers" ON public.trainers FOR SELECT TO anon USING (show_on_website = true AND status = 'active');
CREATE POLICY "Public website can read public trainers" ON public.trainers FOR SELECT TO anon USING (show_on_website = TRUE AND status = 'active');
CREATE POLICY "Staff manage member photos" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'member-photos' AND public.is_gym_staff()) WITH CHECK (bucket_id = 'member-photos' AND public.is_gym_staff());
CREATE POLICY "Staff manage member documents" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'member-documents' AND public.is_gym_staff()) WITH CHECK (bucket_id = 'member-documents' AND public.is_gym_staff());

-- 4. Restore table privileges the pre-M1 screens use
GRANT INSERT, UPDATE, DELETE ON public.memberships TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trainers TO anon;

COMMIT;
