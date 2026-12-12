-- ====================================================================
-- GYMOS — ENSURE ALL TRAINER COLUMNS EXIST IN SUPABASE
-- Run this in Supabase SQL Editor to make sure all trainer fields persist!
-- ====================================================================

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

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
