-- ====================================================================
-- GymOS — Roles, staff approval, security fixes & trainer attendance
-- Safe to run more than once. Run it in the Supabase SQL Editor on an
-- existing database (schema.sql already includes it for new installs).
--
-- What it does
--  1. Adds the trainer_attendance table (it was only in /scratch before).
--  2. Adds profiles.is_active so the owner can approve or disable staff.
--  3. Gives every login a profile automatically; the very first one becomes
--     the owner, later sign-ups wait for approval on the Team page.
--  4. Only active staff can read or change gym data (before, any signed-in
--     account could, and trainer_attendance / appointment_notifications
--     were open to visitors who were not signed in at all).
--  5. Only owners/admins can change gym settings, roles and staff access.
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. TRAINER ATTENDANCE
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trainer_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out_time TIMESTAMPTZ NULL,
  duration INTEGER NULL, -- minutes
  attendance_method TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'QR'
  status TEXT NOT NULL DEFAULT 'inside', -- 'inside' | 'completed'
  notes TEXT NULL,
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trainer_attendance_trainer_id ON public.trainer_attendance(trainer_id);
CREATE INDEX IF NOT EXISTS idx_trainer_attendance_date ON public.trainer_attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_trainer_attendance_status ON public.trainer_attendance(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_trainer_attendance_unique_active_checkin
  ON public.trainer_attendance(trainer_id) WHERE status = 'inside';

ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS weekly_schedule JSONB;

-- --------------------------------------------------------------------
-- 2. PROFILES: staff approval flag
-- --------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- --------------------------------------------------------------------
-- 3. ROLE HELPERS (security definer so policies can call them safely)
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active
$$;

CREATE OR REPLACE FUNCTION public.is_gym_staff()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active)
$$;

CREATE OR REPLACE FUNCTION public.is_gym_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active AND role IN ('owner', 'admin'))
$$;

GRANT EXECUTE ON FUNCTION public.my_role(), public.is_gym_staff(), public.is_gym_admin() TO authenticated;

-- --------------------------------------------------------------------
-- 4. AUTOMATIC PROFILES FOR NEW LOGINS
--    First account ever = active owner. Everyone after = pending staff.
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_profile_for_user(p_user_id UUID, p_email TEXT, p_name TEXT)
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_first BOOLEAN;
  v_row public.profiles;
BEGIN
  SELECT * INTO v_row FROM public.profiles WHERE id = p_user_id;
  IF FOUND THEN RETURN v_row; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('gymos_first_owner'));
  v_first := NOT EXISTS (SELECT 1 FROM public.profiles);

  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    p_user_id,
    COALESCE(NULLIF(TRIM(p_name), ''), split_part(COALESCE(p_email, ''), '@', 1), 'Staff Member'),
    COALESCE(p_email, ''),
    CASE WHEN v_first THEN 'owner' ELSE 'staff' END,
    v_first
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    SELECT * INTO v_row FROM public.profiles WHERE id = p_user_id;
  END IF;
  RETURN v_row;
END;
$$;
REVOKE ALL ON FUNCTION public.create_profile_for_user(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.create_profile_for_user(NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_gymos ON auth.users;
CREATE TRIGGER on_auth_user_created_gymos
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Called by the app after login, for accounts made before this migration
CREATE OR REPLACE FUNCTION public.ensure_my_profile()
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_email TEXT;
  v_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT email, raw_user_meta_data->>'full_name' INTO v_email, v_name FROM auth.users WHERE id = auth.uid();
  RETURN public.create_profile_for_user(auth.uid(), v_email, v_name);
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_my_profile() TO authenticated;

-- Backfill: existing accounts keep working as active staff
INSERT INTO public.profiles (id, full_name, email, role, is_active, created_at)
SELECT u.id,
       COALESCE(NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(u.email, ''), '@', 1), 'Staff Member'),
       COALESCE(u.email, ''),
       'staff',
       true,
       COALESCE(u.created_at, NOW())
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);

-- Make sure the gym has an owner: if none is active, promote the oldest account
UPDATE public.profiles SET role = 'owner', is_active = true
WHERE id = (
    SELECT p.id FROM public.profiles p LEFT JOIN auth.users u ON u.id = p.id
    ORDER BY COALESCE(u.created_at, p.created_at) ASC LIMIT 1
  )
  AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner' AND is_active);

-- --------------------------------------------------------------------
-- 5. GUARD ROLES & ACCESS
--    Only owners/admins change roles or access; only owners grant or
--    remove the owner role; the last active owner can't be removed.
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_actor_role TEXT := public.my_role();
BEGIN
  -- Direct database / service-role changes (no signed-in user) are allowed
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
      RAISE EXCEPTION 'Only the gym owner or an admin can change roles or staff access.';
    END IF;
    IF (NEW.role = 'owner' OR OLD.role = 'owner') AND NEW.role IS DISTINCT FROM OLD.role AND v_actor_role <> 'owner' THEN
      RAISE EXCEPTION 'Only an owner can give or remove the owner role.';
    END IF;
    IF OLD.role = 'owner' AND OLD.is_active AND (NEW.role <> 'owner' OR NOT NEW.is_active) THEN
      IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner' AND is_active AND id <> OLD.id) THEN
        RAISE EXCEPTION 'The gym needs at least one active owner.';
      END IF;
    END IF;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile id cannot change.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_changes ON public.profiles;
CREATE TRIGGER trg_guard_profile_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_changes();

CREATE OR REPLACE FUNCTION public.guard_profile_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.role = 'owner' AND OLD.is_active
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner' AND is_active AND id <> OLD.id) THEN
    RAISE EXCEPTION 'The gym needs at least one active owner.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_delete ON public.profiles;
CREATE TRIGGER trg_guard_profile_delete
  BEFORE DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_delete();

-- --------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY: replace "any signed-in account" rules
-- --------------------------------------------------------------------
ALTER TABLE public.trainer_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_notifications ENABLE ROW LEVEL SECURITY;

-- Drop every policy on these tables except the public-website read rules
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('gym_settings', 'profiles', 'members', 'membership_plans', 'memberships', 'trainers',
                        'appointments', 'appointment_notifications', 'enquiries', 'payments', 'attendance_logs',
                        'member_documents', 'trainer_attendance')
      AND NOT (roles = ARRAY['anon']::name[])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- Settings: staff read, owner/admin change
CREATE POLICY "Staff read gym settings" ON public.gym_settings
  FOR SELECT TO authenticated USING (public.is_gym_staff());
CREATE POLICY "Admins update gym settings" ON public.gym_settings
  FOR UPDATE TO authenticated USING (public.is_gym_admin()) WITH CHECK (public.is_gym_admin());

-- Profiles: everyone sees their own; staff see the team; admins manage
CREATE POLICY "Read own or team profiles" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_gym_staff());
CREATE POLICY "Update own profile or admin" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_gym_admin())
  WITH CHECK (id = auth.uid() OR public.is_gym_admin());
CREATE POLICY "Admins add profiles" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (public.is_gym_admin());
CREATE POLICY "Admins remove profiles" ON public.profiles
  FOR DELETE TO authenticated USING (public.is_gym_admin() AND id <> auth.uid());

-- Gym data: active staff only
CREATE POLICY "Staff manage members" ON public.members FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage membership_plans" ON public.membership_plans FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage memberships" ON public.memberships FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage trainers" ON public.trainers FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage appointments" ON public.appointments FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage appointment_notifications" ON public.appointment_notifications FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage enquiries" ON public.enquiries FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage payments" ON public.payments FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage attendance" ON public.attendance_logs FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage member_documents" ON public.member_documents FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());
CREATE POLICY "Staff manage trainer_attendance" ON public.trainer_attendance FOR ALL TO authenticated USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());

-- Visitors (not signed in) get nothing from these tables
REVOKE ALL ON public.trainer_attendance, public.appointment_notifications FROM anon;

-- --------------------------------------------------------------------
-- 7. STORAGE: uploads and private files for active staff only
-- --------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated Staff Manage Public Assets" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Staff Manage Private Assets" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage gym assets" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage member photos" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage member documents" ON storage.objects;

CREATE POLICY "Authenticated Staff Manage Public Assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'public-assets' AND public.is_gym_staff())
  WITH CHECK (bucket_id = 'public-assets' AND public.is_gym_staff());
CREATE POLICY "Authenticated Staff Manage Private Assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'private-assets' AND public.is_gym_staff())
  WITH CHECK (bucket_id = 'private-assets' AND public.is_gym_staff());
CREATE POLICY "Staff manage gym assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'gym-assets' AND public.is_gym_staff())
  WITH CHECK (bucket_id = 'gym-assets' AND public.is_gym_staff());
CREATE POLICY "Staff manage member photos" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'member-photos' AND public.is_gym_staff())
  WITH CHECK (bucket_id = 'member-photos' AND public.is_gym_staff());
CREATE POLICY "Staff manage member documents" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'member-documents' AND public.is_gym_staff())
  WITH CHECK (bucket_id = 'member-documents' AND public.is_gym_staff());

NOTIFY pgrst, 'reload schema';
