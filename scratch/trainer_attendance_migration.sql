-- ==============================================================================
-- PHASE 1 — TRAINER ATTENDANCE DATABASE SCHEMA MIGRATION
-- Single-Gym Supabase Architecture — GymOS Platform
-- ==============================================================================

-- 1. Create trainer_attendance Table
CREATE TABLE IF NOT EXISTS public.trainer_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out_time TIMESTAMPTZ NULL,
  duration INTEGER NULL, -- Duration in minutes
  attendance_method TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'QR'
  status TEXT NOT NULL DEFAULT 'inside', -- 'inside' | 'completed'
  notes TEXT NULL,
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Performance Query Indexes
CREATE INDEX IF NOT EXISTS idx_trainer_attendance_trainer_id 
ON public.trainer_attendance(trainer_id);

CREATE INDEX IF NOT EXISTS idx_trainer_attendance_date 
ON public.trainer_attendance(attendance_date);

CREATE INDEX IF NOT EXISTS idx_trainer_attendance_status 
ON public.trainer_attendance(status);

-- 3. Unique Partial Constraint: Prevent Duplicate Active Check-ins ('inside') per Trainer
CREATE UNIQUE INDEX IF NOT EXISTS idx_trainer_attendance_unique_active_checkin 
ON public.trainer_attendance(trainer_id) 
WHERE status = 'inside';

-- 4. Enable Row Level Security (RLS) & Standard Public Policy
ALTER TABLE public.trainer_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access to trainer_attendance" ON public.trainer_attendance;
CREATE POLICY "Allow full access to trainer_attendance" 
ON public.trainer_attendance 
FOR ALL 
USING (true) 
WITH CHECK (true);
