-- ====================================================================
-- GYMOS — COMMERCIAL GYM MANAGEMENT SAAS DEDICATED DATABASE SCHEMAS
-- 1 SUPABASE PROJECT = 1 DEDICATED GYM (Single-Gym Architecture)
-- Shared Backend Source of Truth (GymOS Admin + Public Gym Website)
-- ====================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------------------
-- 1. GYM SETTINGS (Single-Row Gym Configuration & Branding)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gym_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL DEFAULT 'My Gym Organization',
  logo_url TEXT,                          -- legacy: kept for backwards compatibility
  logo_path TEXT,                         -- Supabase Storage path (e.g. 'logo/gym-logo.png')
  phone TEXT,
  email TEXT,
  address TEXT,
  opening_hours TEXT,
  is_website_enabled BOOLEAN NOT NULL DEFAULT true,
  branding_config JSONB DEFAULT '{"primaryColor": "#0ea5e9", "theme": "dark"}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insert default single-row settings if empty
INSERT INTO public.gym_settings (id, name, is_website_enabled)
VALUES ('00000000-0000-0000-0000-000000000001', 'GymOS Fitness Club', true)
ON CONFLICT (id) DO NOTHING;

-- --------------------------------------------------------------------
-- 2. PROFILES (Linked to Supabase auth.users)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'admin', 'staff', 'trainer')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 3. MEMBERS (Private Member Directory)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  dob DATE,
  emergency_contact TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended', 'expired')),
  joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
  photo_path TEXT,
  qr_token TEXT UNIQUE DEFAULT ('gymos-qr-' || uuid_generate_v4()::text),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_members_status ON public.members (status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_qr_token ON public.members (qr_token);

-- --------------------------------------------------------------------
-- 4. MEMBERSHIP PLANS (Admin Configured Subscription Pricing Tiers)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  duration_days INT NOT NULL CHECK (duration_days > 0),
  description TEXT,
  features JSONB DEFAULT '[]'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_membership_plans_public ON public.membership_plans (status, is_public);

-- --------------------------------------------------------------------
-- 5. MEMBERSHIPS (Subscriptions/Contracts)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.membership_plans(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NOT NULL,
  price_paid NUMERIC(10, 2) NOT NULL CHECK (price_paid >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memberships_status ON public.memberships (status, end_date);

-- --------------------------------------------------------------------
-- 6. TRAINERS (Fitness Staff & Public Showcase Profiles)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trainers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  phone TEXT,
  email TEXT,
  gender TEXT,
  dob DATE,
  bio TEXT,
  specialization TEXT,
  expertise TEXT,
  certifications TEXT,
  availability TEXT,
  joining_date DATE,
  experience_years INT DEFAULT 0 CHECK (experience_years >= 0),
  profile_photo TEXT,
  show_on_website BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS tagline TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS expertise TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS certifications TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS availability TEXT;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS joining_date DATE;
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS weekly_schedule JSONB;

CREATE INDEX IF NOT EXISTS idx_trainers_public ON public.trainers (status, show_on_website);

-- --------------------------------------------------------------------
-- 7. APPOINTMENTS (Trainer Sessions & Consultations)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  type TEXT NOT NULL DEFAULT 'personal_training' CHECK (type IN ('personal_training', 'consultation', 'diet_review', 'group_session')),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS created_by TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS cancelled_by TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS rescheduled_from JSONB;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS rescheduled_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS rescheduled_by TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS progress_observations TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS recommendations TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS follow_up_notes TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS completed_by TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS no_show_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS no_show_by TEXT;

CREATE INDEX IF NOT EXISTS idx_appointments_date ON public.appointments (appointment_date, status);
CREATE INDEX IF NOT EXISTS idx_appointments_trainer_overlap ON public.appointments (trainer_id, appointment_date, start_time, end_time) WHERE status != 'cancelled';
CREATE INDEX IF NOT EXISTS idx_appointments_member_overlap ON public.appointments (member_id, appointment_date, start_time, end_time) WHERE status != 'cancelled';

-- --------------------------------------------------------------------
-- 8. APPOINTMENT NOTIFICATION EVENTS QUEUE (PHASE 10)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointment_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE CASCADE,
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  trainer_id UUID REFERENCES public.trainers(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('upcoming_session', 'appointment_created', 'appointment_cancelled', 'appointment_rescheduled', 'trainer_schedule_change')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointment_notifications_status ON public.appointment_notifications (status, scheduled_for);

-- Database-level Double Booking Protection Trigger
CREATE OR REPLACE FUNCTION public.check_appointment_overlap()
RETURNS TRIGGER AS $$
DECLARE
  conflict_trainer_start TIME;
  conflict_trainer_end TIME;
  conflict_member_start TIME;
  conflict_member_end TIME;
BEGIN
  -- Ignore cancelled appointments
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  -- 1. Check Trainer Overlap
  SELECT start_time, end_time INTO conflict_trainer_start, conflict_trainer_end
  FROM public.appointments
  WHERE trainer_id = NEW.trainer_id
    AND appointment_date = NEW.appointment_date
    AND status != 'cancelled'
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND (NEW.start_time < end_time AND NEW.end_time > start_time)
  LIMIT 1;

  IF conflict_trainer_start IS NOT NULL THEN
    RAISE EXCEPTION 'Trainer is already booked from % to %.', 
      to_char(conflict_trainer_start, 'HH12:MI AM'), 
      to_char(conflict_trainer_end, 'HH12:MI AM');
  END IF;

  -- 2. Check Member Overlap
  SELECT start_time, end_time INTO conflict_member_start, conflict_member_end
  FROM public.appointments
  WHERE member_id = NEW.member_id
    AND appointment_date = NEW.appointment_date
    AND status != 'cancelled'
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND (NEW.start_time < end_time AND NEW.end_time > start_time)
  LIMIT 1;

  IF conflict_member_start IS NOT NULL THEN
    RAISE EXCEPTION 'Member already has another session during this time (from % to %).', 
      to_char(conflict_member_start, 'HH12:MI AM'), 
      to_char(conflict_member_end, 'HH12:MI AM');
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_appointment_overlap ON public.appointments;

CREATE TRIGGER trg_prevent_appointment_overlap
BEFORE INSERT OR UPDATE ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.check_appointment_overlap();

-- --------------------------------------------------------------------
-- 8. ENQUIRIES (Public Leads & Operations Pipeline)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  message TEXT,
  interested_plan_id UUID REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  preferred_contact_method TEXT DEFAULT 'phone' CHECK (preferred_contact_method IN ('phone', 'email', 'whatsapp')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'followup', 'converted', 'closed')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.enquiries (status, created_at DESC);

-- --------------------------------------------------------------------
-- 9. PAYMENTS (Financial Ledger)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  membership_id UUID REFERENCES public.memberships(id) ON DELETE SET NULL,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'other')),
  transaction_ref TEXT,
  receipt_number TEXT UNIQUE,
  receipt_snapshot JSONB DEFAULT '{}'::jsonb,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'partial', 'partially_paid', 'pending', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON public.payments (paid_at DESC);

-- --------------------------------------------------------------------
-- 10. ATTENDANCE LOGS (Member Check-ins)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  membership_id UUID REFERENCES public.memberships(id) ON DELETE SET NULL,
  check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out_time TIMESTAMPTZ,
  access_method TEXT DEFAULT 'manual' CHECK (access_method IN ('manual', 'qr', 'rfid', 'biometric', 'kiosk')),
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_time ON public.attendance_logs (check_in_time DESC);

-- Unique index to prevent duplicate active check-ins at database level (concurrency protection)
CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_unique_active_checkin
ON public.attendance_logs (member_id)
WHERE check_out_time IS NULL;

-- --------------------------------------------------------------------
-- 11. MEMBER DOCUMENTS (Private Member File Vault)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'other' CHECK (document_type IN ('id_proof', 'medical_certificate', 'agreement', 'other')),
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INT,
  mime_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_member_documents_member_id ON public.member_documents (member_id);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & CLEANUP
-- ====================================================================

-- Drop all old multi-tenant RLS policies if they exist
DROP POLICY IF EXISTS "Staff manage tenant membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Users can view own tenant membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Owners manage tenant membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Staff manage membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Public read public membership plans" ON public.membership_plans;

DROP POLICY IF EXISTS "Staff manage tenant memberships" ON public.memberships;
DROP POLICY IF EXISTS "Users can view own tenant memberships" ON public.memberships;
DROP POLICY IF EXISTS "Owners manage tenant memberships" ON public.memberships;
DROP POLICY IF EXISTS "Staff manage memberships" ON public.memberships;

DROP POLICY IF EXISTS "Staff manage tenant members" ON public.members;
DROP POLICY IF EXISTS "Users can view own tenant members" ON public.members;
DROP POLICY IF EXISTS "Owners manage tenant members" ON public.members;
DROP POLICY IF EXISTS "Staff manage members" ON public.members;

DROP POLICY IF EXISTS "Staff manage tenant trainers" ON public.trainers;
DROP POLICY IF EXISTS "Users can view own tenant trainers" ON public.trainers;
DROP POLICY IF EXISTS "Owners manage tenant trainers" ON public.trainers;
DROP POLICY IF EXISTS "Staff manage trainers" ON public.trainers;
DROP POLICY IF EXISTS "Public read website trainers" ON public.trainers;

DROP POLICY IF EXISTS "Staff manage tenant enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Users can view own tenant enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Owners manage tenant enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Staff manage enquiries" ON public.enquiries;

DROP POLICY IF EXISTS "Staff manage tenant payments" ON public.payments;
DROP POLICY IF EXISTS "Users can view own tenant payments" ON public.payments;
DROP POLICY IF EXISTS "Owners manage tenant payments" ON public.payments;
DROP POLICY IF EXISTS "Staff manage payments" ON public.payments;

DROP POLICY IF EXISTS "Staff manage tenant attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Users can view own tenant attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Owners manage tenant attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Staff manage attendance" ON public.attendance_logs;

DROP POLICY IF EXISTS "Staff manage tenant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own tenant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Owners manage tenant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Staff manage profiles" ON public.profiles;

DROP POLICY IF EXISTS "Staff manage tenant appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can view own tenant appointments" ON public.appointments;
DROP POLICY IF EXISTS "Owners manage tenant appointments" ON public.appointments;
DROP POLICY IF EXISTS "Staff manage appointments" ON public.appointments;

DROP POLICY IF EXISTS "Staff manage tenant gym_settings" ON public.gym_settings;
DROP POLICY IF EXISTS "Staff read gym settings" ON public.gym_settings;
DROP POLICY IF EXISTS "Staff update gym settings" ON public.gym_settings;

-- Drop legacy tenant_id columns if still present in live tables
ALTER TABLE public.membership_plans DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.memberships DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.members DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.trainers DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.appointments DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.enquiries DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.payments DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.attendance_logs DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE public.gym_settings DROP COLUMN IF EXISTS tenant_id;

-- Enable RLS on all tables
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_documents ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- Authenticated Staff Full Access Policies (Single-Gym Architecture)
-- --------------------------------------------------------------------
CREATE POLICY "Staff read gym settings" ON public.gym_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff update gym settings" ON public.gym_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Staff manage profiles" ON public.profiles FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage members" ON public.members FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage membership_plans" ON public.membership_plans FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage memberships" ON public.memberships FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage trainers" ON public.trainers FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage appointments" ON public.appointments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage enquiries" ON public.enquiries FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage payments" ON public.payments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage attendance" ON public.attendance_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff manage member_documents" ON public.member_documents FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- --------------------------------------------------------------------
-- Public Website Access Policies (Anon / Unauthenticated Users)
-- --------------------------------------------------------------------
CREATE POLICY "Public read gym settings" ON public.gym_settings FOR SELECT TO anon USING (is_website_enabled = true);
CREATE POLICY "Public read public membership plans" ON public.membership_plans FOR SELECT TO anon USING (is_public = true AND status = 'active');
CREATE POLICY "Public read website trainers" ON public.trainers FOR SELECT TO anon USING (show_on_website = true AND status = 'active');

-- ====================================================================
-- SECURE PUBLIC ENQUIRY SUBMISSION (RPC FUNCTION)
-- ====================================================================

-- Revoke direct anonymous table mutation access on enquiries
REVOKE ALL ON public.enquiries FROM anon;

CREATE OR REPLACE FUNCTION public.submit_public_enquiry(
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT DEFAULT NULL,
  p_message TEXT DEFAULT NULL,
  p_interested_plan_id UUID DEFAULT NULL,
  p_preferred_contact_method TEXT DEFAULT 'phone'
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_new_id UUID;
BEGIN
  -- Validate interested plan if provided
  IF p_interested_plan_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.membership_plans
      WHERE id = p_interested_plan_id AND is_public = true AND status = 'active'
    ) THEN
      RAISE EXCEPTION 'Selected membership plan is invalid or not publicly available.';
    END IF;
  END IF;

  -- Insert public lead enquiry
  INSERT INTO public.enquiries (
    name,
    phone,
    email,
    message,
    interested_plan_id,
    preferred_contact_method,
    status
  )
  VALUES (
    p_name,
    p_phone,
    p_email,
    p_message,
    p_interested_plan_id,
    p_preferred_contact_method,
    'new'
  )
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Enquiry submitted successfully',
    'enquiry_id', v_new_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_public_enquiry(TEXT, TEXT, TEXT, TEXT, UUID, TEXT) TO anon, authenticated;

-- ====================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ====================================================================

-- Create Storage Buckets if they do not exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('public-assets', 'public-assets', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('private-assets', 'private-assets', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
CREATE POLICY "Public Assets Read Access" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'public-assets');

CREATE POLICY "Authenticated Staff Manage Public Assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'public-assets')
  WITH CHECK (bucket_id = 'public-assets');

CREATE POLICY "Authenticated Staff Manage Private Assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'private-assets')
  WITH CHECK (bucket_id = 'private-assets');

-- ====================================================================
-- GYM ASSETS BUCKET (Dedicated gym branding: logo, favicon, hero, etc.)
-- ====================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('gym-assets', 'gym-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Public (anon) can read gym assets — logo is consumed by the public website
CREATE POLICY "Public read gym assets" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'gym-assets');

-- Authenticated staff can upload, replace, and delete gym assets
CREATE POLICY "Staff manage gym assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'gym-assets')
  WITH CHECK (bucket_id = 'gym-assets');

-- ====================================================================
-- PRIVATE MEMBER STORAGE BUCKETS (Photos & Documents)
-- ====================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('member-photos', 'member-photos', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('member-documents', 'member-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Private RLS: Authenticated staff can manage member photos & documents
CREATE POLICY "Staff manage member photos" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'member-photos')
  WITH CHECK (bucket_id = 'member-photos');

CREATE POLICY "Staff manage member documents" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'member-documents')
  WITH CHECK (bucket_id = 'member-documents');

-- ====================================================================
-- PUBLIC WEBSITE SYNC VIEW & SECURITY POLICIES (PHASE 9)
-- ====================================================================

-- Ensure tagline column exists
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS tagline TEXT;

-- Public view for separate external gym website. Exposes ONLY safe public fields.
-- Strictly excludes private phone numbers, emails, DOB, internal notes, and appointment schedules.
CREATE OR REPLACE VIEW public.public_trainers AS
SELECT 
  id,
  name,
  specialization,
  experience_years,
  tagline AS short_intro,
  tagline,
  bio,
  certifications,
  expertise,
  profile_photo,
  display_order
FROM public.trainers
WHERE show_on_website = TRUE AND status = 'active'
ORDER BY display_order ASC, name ASC;

-- Grant SELECT access on public_trainers to unauthenticated (anon) and authenticated roles
GRANT SELECT ON public.public_trainers TO anon, authenticated;

-- Enable RLS on public.trainers table for extra defense-in-depth security
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public website can read public trainers" ON public.trainers;
CREATE POLICY "Public website can read public trainers" ON public.trainers
  FOR SELECT TO anon
  USING (show_on_website = TRUE AND status = 'active');

DROP POLICY IF EXISTS "Authenticated staff can manage all trainers" ON public.trainers;
CREATE POLICY "Authenticated staff can manage all trainers" ON public.trainers
  FOR ALL TO authenticated
  USING (true)
  WITH CHECK (true);




-- =====================================================================
-- Roles, security and trainer attendance (also in supabase/migrations/20261212_roles_security_trainer_attendance.sql)
-- =====================================================================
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
