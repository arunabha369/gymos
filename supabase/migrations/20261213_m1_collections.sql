-- ====================================================================
-- GymOS M1 · Collections, dues, follow-ups and tighter access
-- ====================================================================
-- Additive migration. Safe to run once on top of schema.sql (which
-- already contains 20261212_roles_security_trainer_attendance.sql).
--
--   * Never replay schema.sql against an existing customer database.
--   * This file adds tables, columns, functions and narrower policies.
--     It does not delete or rewrite any existing payment or membership.
--   * Legacy rows are marked for review. Run
--       SELECT public.m1_reconciliation_report();          -- read only
--     and, after review by the owner,
--       SELECT public.m1_apply_backfill();                 -- owner only
--     before showing the new figures to real users.
--
-- Rollback notes live in docs/M1_REPORT.md. Rolling back never deletes
-- receipts: it restores the old broad policies and leaves the new
-- tables in place (unused).
-- ====================================================================

-- --------------------------------------------------------------------
-- 0. OPERATING RULES (single row, staff read, owner/admin change)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gym_operating_rules (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  admin_discount_limit_pct NUMERIC(5, 2) NOT NULL DEFAULT 20 CHECK (admin_discount_limit_pct BETWEEN 0 AND 100),
  outreach_start TIME NOT NULL DEFAULT '10:00',
  outreach_end TIME NOT NULL DEFAULT '18:00',
  unpaid_access TEXT NOT NULL DEFAULT 'warn' CHECK (unpaid_access IN ('warn', 'block', 'allow')),
  renewal_grace_days INT NOT NULL DEFAULT 7 CHECK (renewal_grace_days BETWEEN 0 AND 60),
  opt_out_text_en TEXT NOT NULL DEFAULT 'Reply STOP if you do not want these reminders.',
  opt_out_text_bn TEXT NOT NULL DEFAULT 'এই রিমাইন্ডার না চাইলে STOP লিখে উত্তর দিন।',
  opt_out_text_hi TEXT NOT NULL DEFAULT 'ये रिमाइंडर नहीं चाहिए तो STOP लिखकर जवाब दें।',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO public.gym_operating_rules (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.gym_operating_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gym_operating_rules FROM anon;
DROP POLICY IF EXISTS "Staff read operating rules" ON public.gym_operating_rules;
CREATE POLICY "Staff read operating rules" ON public.gym_operating_rules
  FOR SELECT TO authenticated USING (public.is_gym_staff());
DROP POLICY IF EXISTS "Owner changes operating rules" ON public.gym_operating_rules;
CREATE POLICY "Owner changes operating rules" ON public.gym_operating_rules
  FOR UPDATE TO authenticated USING (public.my_role() = 'owner') WITH CHECK (public.my_role() = 'owner');

-- --------------------------------------------------------------------
-- 1. CLOCK, BUSINESS DATE AND MONEY HELPERS
-- --------------------------------------------------------------------
-- app_now(): the server clock. Local test suites may pin it with
--   SET app.fixed_now = '2026-12-20 10:00+05:30';
-- The pin is ignored for API sessions (session user "authenticator").
CREATE OR REPLACE FUNCTION public.app_now()
RETURNS TIMESTAMPTZ LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN session_user::text <> 'authenticator'
     AND coalesce(current_setting('app.fixed_now', true), '') <> ''
    THEN current_setting('app.fixed_now', true)::timestamptz
    ELSE now()
  END
$$;

CREATE OR REPLACE FUNCTION public.gym_timezone()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT r.timezone FROM public.gym_operating_rules r LIMIT 1), 'Asia/Kolkata')
$$;

CREATE OR REPLACE FUNCTION public.business_date(p_at TIMESTAMPTZ)
RETURNS DATE LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (p_at AT TIME ZONE public.gym_timezone())::date
$$;

CREATE OR REPLACE FUNCTION public.business_today()
RETURNS DATE LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT public.business_date(public.app_now())
$$;

-- Local midnight of a business date, as an instant (half-open ranges).
CREATE OR REPLACE FUNCTION public.business_day_start(p_day DATE)
RETURNS TIMESTAMPTZ LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (p_day::timestamp AT TIME ZONE public.gym_timezone())
$$;

-- Payment statuses that represent money actually received.
-- Legacy 'partially_paid' rows are mapped by m1_apply_backfill only
-- when they carry a real amount and receipt.
CREATE OR REPLACE FUNCTION public.is_cash_in(p_status TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT p_status IN ('completed', 'partial')
$$;

-- Indian financial year label for a business date, e.g. 2026-27.
CREATE OR REPLACE FUNCTION public.financial_year(p_day DATE)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN extract(month FROM p_day) >= 4
    THEN extract(year FROM p_day)::int::text || '-' || lpad(((extract(year FROM p_day)::int + 1) % 100)::text, 2, '0')
    ELSE (extract(year FROM p_day)::int - 1)::text || '-' || lpad((extract(year FROM p_day)::int % 100)::text, 2, '0')
  END
$$;

-- Indian-first phone normalisation to E.164. Returns NULL when invalid.
--   9876543210 / 09876543210 / 919876543210 / +91 98765-43210 -> +919876543210
--   Other country codes written with a leading + are kept (8-15 digits).
CREATE OR REPLACE FUNCTION public.normalize_phone_e164(p_raw TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  v TEXT := btrim(coalesce(p_raw, ''));
  d TEXT;
BEGIN
  IF v = '' THEN RETURN NULL; END IF;
  IF v ~ '[^0-9+()\s.-]' THEN RETURN NULL; END IF;
  d := regexp_replace(v, '[^0-9]', '', 'g');
  IF left(v, 1) = '+' THEN
    IF left(d, 2) = '91' THEN
      IF length(d) = 12 AND substr(d, 3, 1) ~ '[6-9]' THEN RETURN '+' || d; END IF;
      RETURN NULL;
    END IF;
    IF length(d) BETWEEN 8 AND 15 AND left(d, 1) <> '0' THEN RETURN '+' || d; END IF;
    RETURN NULL;
  END IF;
  IF left(d, 2) = '00' THEN
    RETURN public.normalize_phone_e164('+' || substr(d, 3));
  END IF;
  IF length(d) = 10 AND left(d, 1) ~ '[6-9]' THEN RETURN '+91' || d; END IF;
  IF length(d) = 11 AND left(d, 1) = '0' AND substr(d, 2, 1) ~ '[6-9]' THEN RETURN '+91' || substr(d, 2); END IF;
  IF length(d) = 12 AND left(d, 2) = '91' AND substr(d, 3, 1) ~ '[6-9]' THEN RETURN '+' || d; END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.mask_phone(p_e164 TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN p_e164 IS NULL THEN NULL
    ELSE left(p_e164, 3) || ' ' || repeat('•', greatest(length(p_e164) - 7, 0)) || right(p_e164, 4) END
$$;

-- ₹1,23,456.78 style formatting (Indian grouping, paise kept).
CREATE OR REPLACE FUNCTION public.format_inr(p_amount NUMERIC)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  v_neg BOOLEAN := p_amount < 0;
  v_abs NUMERIC := abs(round(coalesce(p_amount, 0), 2));
  v_int TEXT := trunc(v_abs)::bigint::text;
  v_frac INT := ((v_abs - trunc(v_abs)) * 100)::int;
  v_last3 TEXT;
  v_rest TEXT;
  v_out TEXT;
BEGIN
  IF length(v_int) > 3 THEN
    v_last3 := right(v_int, 3);
    v_rest := left(v_int, length(v_int) - 3);
    v_rest := regexp_replace(reverse(regexp_replace(reverse(v_rest), '(\d{2})(?=\d)', '\1,', 'g')), '^,', '');
    v_out := v_rest || ',' || v_last3;
  ELSE
    v_out := v_int;
  END IF;
  IF v_frac <> 0 THEN v_out := v_out || '.' || lpad(v_frac::text, 2, '0'); END IF;
  RETURN (CASE WHEN v_neg THEN '-' ELSE '' END) || '₹' || v_out;
END;
$$;

-- Role helpers ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_desk_role()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(public.my_role() IN ('owner', 'admin', 'staff'), false)
$$;

CREATE OR REPLACE FUNCTION public.my_trainer_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.id FROM public.trainers t
  WHERE t.user_id = auth.uid() AND public.my_role() = 'trainer'
  ORDER BY t.created_at LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.m1_require_role(p_roles TEXT[])
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.my_role();
BEGIN
  IF v_role IS NULL OR NOT (v_role = ANY (p_roles)) THEN
    RAISE EXCEPTION 'PERMISSION_DENIED' USING ERRCODE = '42501',
      DETAIL = 'This action is not available for your role.';
  END IF;
  RETURN v_role;
END;
$$;

REVOKE ALL ON FUNCTION public.m1_require_role(TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_now(), public.gym_timezone(), public.business_date(TIMESTAMPTZ),
  public.business_today(), public.business_day_start(DATE), public.is_cash_in(TEXT), public.financial_year(DATE),
  public.normalize_phone_e164(TEXT), public.mask_phone(TEXT), public.format_inr(NUMERIC),
  public.is_desk_role(), public.my_trainer_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.m1_require_role(TEXT[]) TO authenticated;

-- --------------------------------------------------------------------
-- 2. SCHEMA ADDITIONS
-- --------------------------------------------------------------------
-- 2a. memberships: renewal link, review state, price snapshot, revision
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS renewed_from_id UUID REFERENCES public.memberships(id) ON DELETE RESTRICT;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS confirmation_state TEXT;
UPDATE public.memberships SET confirmation_state = 'legacy_review' WHERE confirmation_state IS NULL;
ALTER TABLE public.memberships ALTER COLUMN confirmation_state SET DEFAULT 'confirmed';
ALTER TABLE public.memberships ALTER COLUMN confirmation_state SET NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'memberships_confirmation_state_check') THEN
    ALTER TABLE public.memberships ADD CONSTRAINT memberships_confirmation_state_check
      CHECK (confirmation_state IN ('confirmed', 'legacy_review'));
  END IF;
END $$;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS plan_name_snapshot TEXT;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS plan_price_snapshot NUMERIC(10, 2);
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS plan_duration_snapshot INT;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS balance_revision INT NOT NULL DEFAULT 0;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS created_by UUID;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.memberships ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

-- One non-cancelled successor per term
CREATE UNIQUE INDEX IF NOT EXISTS idx_memberships_one_successor
  ON public.memberships (renewed_from_id) WHERE renewed_from_id IS NOT NULL AND status <> 'cancelled';
CREATE INDEX IF NOT EXISTS idx_memberships_member_dates ON public.memberships (member_id, start_date, end_date);

-- 2b. payments: idempotency, actor, source, provider id, FY sequence
-- Some earlier installations lack the timestamp used by receipt writes and backfill.
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS actor_id UUID;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS collection_source TEXT;
UPDATE public.payments SET collection_source = 'legacy' WHERE collection_source IS NULL;
ALTER TABLE public.payments ALTER COLUMN collection_source SET DEFAULT 'desk';
ALTER TABLE public.payments ALTER COLUMN collection_source SET NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_collection_source_check') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_collection_source_check
      CHECK (collection_source IN ('desk', 'legacy', 'import', 'provider'));
  END IF;
END $$;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS provider_payment_id TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS financial_year TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS receipt_seq INT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS legacy_status TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency ON public.payments (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_id ON public.payments (collection_source, provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_membership ON public.payments (membership_id);
CREATE INDEX IF NOT EXISTS idx_payments_member ON public.payments (member_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status_paid_at ON public.payments (status, paid_at DESC, id);
CREATE INDEX IF NOT EXISTS idx_payments_actor ON public.payments (actor_id, paid_at DESC);

-- 2c. Protect money from cascading member deletes (archive instead)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname, c.conrelid::regclass AS tbl
    FROM pg_constraint c
    WHERE c.contype = 'f'
      AND c.confrelid = 'public.members'::regclass
      AND c.conrelid IN ('public.payments'::regclass, 'public.memberships'::regclass)
      AND c.confdeltype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE RESTRICT',
                   r.tbl, r.conname);
  END LOOP;
END $$;

-- 2d. Instalment schedule
CREATE TABLE IF NOT EXISTS public.instalments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE RESTRICT,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  ordinal INT NOT NULL CHECK (ordinal > 0),
  due_date DATE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  revision INT NOT NULL DEFAULT 1,
  needs_review BOOLEAN NOT NULL DEFAULT false,
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'superseded', 'waived')),
  source TEXT NOT NULL DEFAULT 'command' CHECK (source IN ('command', 'backfill')),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_instalments_active_ordinal ON public.instalments (membership_id, ordinal) WHERE state = 'active';
CREATE INDEX IF NOT EXISTS idx_instalments_due ON public.instalments (state, due_date);
CREATE INDEX IF NOT EXISTS idx_instalments_member ON public.instalments (member_id);

-- 2e. Allocations: one receipt -> one instalment of the same contract
CREATE TABLE IF NOT EXISTS public.payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  instalment_id UUID NOT NULL REFERENCES public.instalments(id) ON DELETE RESTRICT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (payment_id, instalment_id)
);
CREATE INDEX IF NOT EXISTS idx_allocations_instalment ON public.payment_allocations (instalment_id);

CREATE OR REPLACE FUNCTION public.check_payment_allocation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_pay public.payments%ROWTYPE;
  v_inst public.instalments%ROWTYPE;
  v_pay_total NUMERIC;
  v_inst_total NUMERIC;
BEGIN
  SELECT * INTO v_pay FROM public.payments WHERE id = NEW.payment_id;
  SELECT * INTO v_inst FROM public.instalments WHERE id = NEW.instalment_id;
  IF NOT public.is_cash_in(v_pay.status) THEN
    RAISE EXCEPTION 'ALLOCATION_INVALID' USING DETAIL = 'Only received money can be applied.';
  END IF;
  IF v_pay.member_id <> v_inst.member_id
     OR (v_pay.membership_id IS NOT NULL AND v_pay.membership_id <> v_inst.membership_id) THEN
    RAISE EXCEPTION 'ALLOCATION_INVALID' USING DETAIL = 'Receipt and instalment belong to different contracts.';
  END IF;
  IF v_inst.state <> 'active' THEN
    RAISE EXCEPTION 'ALLOCATION_INVALID' USING DETAIL = 'Instalment is not active.';
  END IF;
  SELECT coalesce(sum(amount), 0) INTO v_pay_total FROM public.payment_allocations WHERE payment_id = NEW.payment_id;
  SELECT coalesce(sum(amount), 0) INTO v_inst_total FROM public.payment_allocations WHERE instalment_id = NEW.instalment_id;
  IF v_pay_total > v_pay.amount THEN
    RAISE EXCEPTION 'ALLOCATION_INVALID' USING DETAIL = 'Applied more than the receipt amount.';
  END IF;
  IF v_inst_total > v_inst.amount THEN
    RAISE EXCEPTION 'ALLOCATION_INVALID' USING DETAIL = 'Applied more than the instalment amount.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_check_payment_allocation ON public.payment_allocations;
CREATE CONSTRAINT TRIGGER trg_check_payment_allocation
  AFTER INSERT OR UPDATE ON public.payment_allocations
  DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.check_payment_allocation();

-- 2f. Receipt numbering per scope + financial year
CREATE TABLE IF NOT EXISTS public.receipt_counters (
  scope TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  last_seq INT NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, financial_year)
);

-- 2g. Command log (idempotency)
CREATE TABLE IF NOT EXISTS public.command_log (
  operation TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'gym',
  request_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  response JSONB NOT NULL,
  actor_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (operation, scope, request_key)
);

-- 2h. Communication preferences (consent follows recipient + purpose)
CREATE TABLE IF NOT EXISTS public.communication_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'call')),
  purpose TEXT NOT NULL CHECK (purpose IN ('dues', 'renewal', 'receipt', 'marketing')),
  destination_e164 TEXT,
  destination_display TEXT,
  payer_verified BOOLEAN NOT NULL DEFAULT false,
  verified_at TIMESTAMPTZ,
  verified_by UUID,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'bn', 'hi')),
  opt_in_source TEXT,
  opt_in_at TIMESTAMPTZ,
  notice_version TEXT,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID,
  revoke_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (member_id, channel, purpose)
);

-- 2i. Follow-up tasks and contact history
CREATE TABLE IF NOT EXISTS public.follow_up_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('dues', 'renewal')),
  subject_type TEXT NOT NULL CHECK (subject_type IN ('instalment', 'membership')),
  subject_id UUID NOT NULL,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  assignee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'snoozed', 'promised', 'done', 'cancelled')),
  due_at TIMESTAMPTZ,
  snooze_until TIMESTAMPTZ,
  promise_date DATE,
  last_outcome TEXT,
  last_contact_at TIMESTAMPTZ,
  next_action TEXT,
  suppression_reason TEXT,
  revision INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_follow_up_one_open
  ON public.follow_up_tasks (kind, subject_id) WHERE state NOT IN ('done', 'cancelled');
CREATE INDEX IF NOT EXISTS idx_follow_up_member ON public.follow_up_tasks (member_id);

CREATE TABLE IF NOT EXISTS public.contact_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.follow_up_tasks(id) ON DELETE SET NULL,
  actor_id UUID,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'call', 'sms', 'in_person', 'other')),
  outcome TEXT NOT NULL CHECK (outcome IN ('chat_opened', 'contacted_manually', 'callback', 'promised', 'snoozed',
                                           'wrong_number', 'opt_out', 'note')),
  purpose TEXT CHECK (purpose IN ('dues', 'renewal')),
  template_key TEXT,
  template_version TEXT,
  language TEXT,
  balance_revision INT,
  notes TEXT,
  request_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_events_member ON public.contact_events (member_id, created_at DESC);

-- 2j. Append-only audit trail
CREATE TABLE IF NOT EXISTS public.audit_events (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  actor_id UUID,
  actor_role TEXT,
  subject_type TEXT,
  subject_id UUID,
  reason TEXT,
  request_key TEXT,
  before JSONB,
  after JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_subject ON public.audit_events (subject_type, subject_id);

CREATE OR REPLACE FUNCTION public.block_audit_changes()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_append_only ON public.audit_events;
CREATE TRIGGER trg_audit_append_only BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION public.block_audit_changes();

CREATE OR REPLACE FUNCTION public.write_audit(p_action TEXT, p_subject_type TEXT, p_subject_id UUID,
  p_before JSONB, p_after JSONB, p_reason TEXT DEFAULT NULL, p_request_key TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.audit_events (action, actor_id, actor_role, subject_type, subject_id, reason, request_key, before, after, created_at)
  VALUES (p_action, auth.uid(), public.my_role(), p_subject_type, p_subject_id, p_reason, p_request_key, p_before, p_after, public.app_now())
$$;
REVOKE ALL ON FUNCTION public.write_audit(TEXT, TEXT, UUID, JSONB, JSONB, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- 2k. Reconciliation exceptions (legacy and runtime)
CREATE TABLE IF NOT EXISTS public.reconciliation_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('orphan_payment', 'unallocated_receipt', 'legacy_refunded', 'unverified_zero_total',
                                     'duplicate_reference', 'overpayment', 'overlapping_terms', 'legacy_partially_paid',
                                     'unscheduled_balance')),
  subject_type TEXT NOT NULL,
  subject_id UUID NOT NULL,
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID,
  resolution TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_recon_exception_unique ON public.reconciliation_exceptions (kind, subject_id) WHERE state = 'open';

-- 2l. Trainer <-> member assignments (verified scope for trainers)
CREATE TABLE IF NOT EXISTS public.trainer_member_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  assigned_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_trainer_member_active ON public.trainer_member_assignments (trainer_id, member_id) WHERE ended_at IS NULL;

CREATE OR REPLACE FUNCTION public.is_assigned_member(p_member_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trainer_member_assignments a
    WHERE a.member_id = p_member_id AND a.ended_at IS NULL AND a.trainer_id = public.my_trainer_id()
  ) OR EXISTS (
    SELECT 1 FROM public.appointments ap
    WHERE ap.member_id = p_member_id AND ap.trainer_id = public.my_trainer_id()
  )
$$;
GRANT EXECUTE ON FUNCTION public.is_assigned_member(UUID) TO authenticated;

-- --------------------------------------------------------------------
-- 3. SHARED BALANCE DEFINITIONS (internal; exposed only through RPCs)
-- --------------------------------------------------------------------
-- One row per active instalment. Every surface (dashboard, bell, dues,
-- follow-ups, reminder preview, receipts) reads from here.
CREATE OR REPLACE FUNCTION public.m1_instalment_balances(p_as_of DATE)
RETURNS TABLE (
  instalment_id UUID, membership_id UUID, member_id UUID, ordinal INT, due_date DATE,
  amount NUMERIC, allocated NUMERIC, remaining NUMERIC, needs_review BOOLEAN,
  bucket TEXT, age_days INT, hold_reason TEXT, renewed BOOLEAN
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH alloc AS (
    SELECT a.instalment_id, sum(a.amount) AS allocated
    FROM public.payment_allocations a
    JOIN public.payments p ON p.id = a.payment_id
    WHERE public.is_cash_in(p.status)
    GROUP BY a.instalment_id
  ), base AS (
    SELECT i.id, i.membership_id, i.member_id, i.ordinal, i.due_date, i.amount,
           coalesce(al.allocated, 0) AS allocated,
           i.amount - coalesce(al.allocated, 0) AS remaining,
           (i.needs_review OR ms.confirmation_state <> 'confirmed') AS needs_review,
           EXISTS (SELECT 1 FROM public.memberships s
                   WHERE s.renewed_from_id = ms.id AND s.status <> 'cancelled') AS renewed
    FROM public.instalments i
    JOIN public.memberships ms ON ms.id = i.membership_id
    LEFT JOIN alloc al ON al.instalment_id = i.id
    WHERE i.state = 'active' AND ms.status <> 'cancelled'
  )
  SELECT b.id, b.membership_id, b.member_id, b.ordinal, b.due_date, b.amount, b.allocated, b.remaining,
         b.needs_review,
         CASE WHEN b.remaining <= 0 THEN 'paid'
              WHEN b.needs_review OR b.due_date IS NULL THEN 'undated'
              WHEN b.due_date < p_as_of THEN 'overdue'
              WHEN b.due_date = p_as_of THEN 'due_today'
              ELSE 'future' END,
         CASE WHEN b.due_date IS NOT NULL AND b.due_date < p_as_of THEN p_as_of - b.due_date ELSE 0 END,
         CASE
           WHEN b.remaining <= 0 THEN NULL
           WHEN b.needs_review OR b.due_date IS NULL THEN 'needs_review'
           WHEN EXISTS (SELECT 1 FROM public.reconciliation_exceptions e
                        WHERE e.member_id = b.member_id AND e.state = 'open') THEN 'reconciliation'
           WHEN EXISTS (SELECT 1 FROM public.follow_up_tasks t
                        WHERE t.kind = 'dues' AND t.subject_id = b.id AND t.state = 'promised'
                          AND t.promise_date >= p_as_of) THEN 'promised'
           WHEN EXISTS (SELECT 1 FROM public.follow_up_tasks t
                        WHERE t.kind = 'dues' AND t.subject_id = b.id AND t.state = 'snoozed'
                          AND t.snooze_until > public.app_now()) THEN 'snoozed'
           ELSE NULL
         END,
         b.renewed
  FROM base b
$$;

-- Contract-level totals (agreed total, received, outstanding)
CREATE OR REPLACE FUNCTION public.m1_contract_totals(p_membership_id UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'membership_id', ms.id,
    'member_id', ms.member_id,
    'agreed_total', ms.price_paid,
    'scheduled_total', coalesce((SELECT sum(i.amount) FROM public.instalments i
                                 WHERE i.membership_id = ms.id AND i.state = 'active'), 0),
    'received', coalesce((SELECT sum(a.amount) FROM public.payment_allocations a
                          JOIN public.payments p ON p.id = a.payment_id
                          JOIN public.instalments i ON i.id = a.instalment_id
                          WHERE i.membership_id = ms.id AND i.state = 'active' AND public.is_cash_in(p.status)), 0),
    'outstanding', coalesce((SELECT sum(greatest(b.remaining, 0))
                             FROM public.m1_instalment_balances(public.business_today()) b
                             WHERE b.membership_id = ms.id), 0),
    'balance_revision', ms.balance_revision,
    'confirmation_state', ms.confirmation_state,
    'has_schedule', EXISTS (SELECT 1 FROM public.instalments i WHERE i.membership_id = ms.id AND i.state = 'active')
  )
  FROM public.memberships ms WHERE ms.id = p_membership_id
$$;

REVOKE ALL ON FUNCTION public.m1_instalment_balances(DATE), public.m1_contract_totals(UUID) FROM PUBLIC, anon, authenticated;

-- --------------------------------------------------------------------
-- 4. IDEMPOTENCY AND RECEIPT NUMBERING
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.m1_idempotency_begin(p_operation TEXT, p_key TEXT, p_hash TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_row public.command_log%ROWTYPE;
BEGIN
  IF p_key IS NULL OR length(btrim(p_key)) < 8 OR length(p_key) > 120 THEN
    RAISE EXCEPTION 'REQUEST_KEY_REQUIRED' USING DETAIL = 'Each command needs a request key of 8 to 120 characters.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_operation || ':' || p_key, 0));
  SELECT * INTO v_row FROM public.command_log
  WHERE operation = p_operation AND scope = 'gym' AND request_key = p_key;
  IF FOUND THEN
    IF v_row.payload_hash <> p_hash THEN
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT' USING DETAIL = 'This request key was already used with different details.';
    END IF;
    RETURN v_row.response || jsonb_build_object('replayed', true);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.m1_idempotency_finish(p_operation TEXT, p_key TEXT, p_hash TEXT, p_response JSONB)
RETURNS JSONB LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.command_log (operation, scope, request_key, payload_hash, response, actor_id, created_at)
  VALUES (p_operation, 'gym', p_key, p_hash, p_response, auth.uid(), public.app_now())
  RETURNING response || jsonb_build_object('replayed', false)
$$;

CREATE OR REPLACE FUNCTION public.m1_next_receipt(p_paid_at TIMESTAMPTZ, OUT receipt_number TEXT, OUT fy TEXT, OUT seq INT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  fy := public.financial_year(public.business_date(p_paid_at));
  INSERT INTO public.receipt_counters AS rc (scope, financial_year, last_seq)
  VALUES ('gym', fy, 1)
  ON CONFLICT (scope, financial_year) DO UPDATE SET last_seq = rc.last_seq + 1
  RETURNING last_seq INTO seq;
  receipt_number := 'GYM-RCP-FY' || fy || '-' || lpad(seq::text, 6, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.m1_idempotency_begin(TEXT, TEXT, TEXT), public.m1_idempotency_finish(TEXT, TEXT, TEXT, JSONB),
  public.m1_next_receipt(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

-- --------------------------------------------------------------------
-- 5. POSTING A RECEIPT (internal; callers lock the contract first)
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.m1_post_payment(
  p_membership_id UUID, p_amount NUMERIC, p_method TEXT, p_reference TEXT, p_paid_at TIMESTAMPTZ,
  p_request_key TEXT, p_notes TEXT, p_instalment_ids UUID[]
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_ms public.memberships%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_gym public.gym_settings%ROWTYPE;
  v_plan_name TEXT;
  v_left NUMERIC := p_amount;
  v_take NUMERIC;
  v_inst RECORD;
  v_available NUMERIC := 0;
  v_received_before NUMERIC;
  v_outstanding_before NUMERIC;
  v_outstanding_after NUMERIC;
  v_receipt RECORD;
  v_payment_id UUID := gen_random_uuid();
  v_status TEXT;
  v_applied JSONB := '[]'::jsonb;
  v_paid_instalments UUID[] := '{}';
  v_touched UUID[] := '{}';
  v_snapshot JSONB;
  v_staff TEXT;
  v_today DATE := public.business_today();
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION 'AMOUNT_INVALID' USING DETAIL = 'Enter an amount above zero with at most two decimals.';
  END IF;
  IF p_method IS NULL OR p_method NOT IN ('cash', 'card', 'upi', 'bank_transfer', 'other') THEN
    RAISE EXCEPTION 'METHOD_INVALID' USING DETAIL = 'Choose cash, card, UPI, bank transfer or other.';
  END IF;
  IF p_paid_at > public.app_now() + interval '5 minutes' THEN
    RAISE EXCEPTION 'PAID_AT_INVALID' USING DETAIL = 'Payment time cannot be in the future.';
  END IF;
  IF nullif(btrim(p_reference), '') IS NOT NULL AND p_method <> 'cash' AND EXISTS (
       SELECT 1 FROM public.payments p
       WHERE lower(btrim(p.transaction_ref)) = lower(btrim(p_reference))
         AND p.payment_method = p_method AND public.is_cash_in(p.status)) THEN
    RAISE EXCEPTION 'DUPLICATE_REFERENCE' USING DETAIL = 'A receipt with this reference already exists.';
  END IF;

  SELECT * INTO v_ms FROM public.memberships WHERE id = p_membership_id;
  SELECT * INTO v_member FROM public.members WHERE id = v_ms.member_id;
  SELECT * INTO v_gym FROM public.gym_settings ORDER BY created_at LIMIT 1;
  v_plan_name := coalesce(v_ms.plan_name_snapshot, (SELECT name FROM public.membership_plans WHERE id = v_ms.plan_id));
  v_staff := (SELECT full_name FROM public.profiles WHERE id = auth.uid());

  -- Lock the target instalments in a stable order and check capacity
  FOR v_inst IN
    SELECT i.id FROM public.instalments i
    WHERE i.id = ANY (p_instalment_ids) ORDER BY i.id FOR UPDATE
  LOOP NULL; END LOOP;

  SELECT coalesce(sum(greatest(b.remaining, 0)), 0) INTO v_available
  FROM public.m1_instalment_balances(v_today) b
  WHERE b.instalment_id = ANY (p_instalment_ids) AND b.membership_id = p_membership_id;
  IF p_amount > v_available THEN
    RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE' USING DETAIL = format('Only %s is due on the selected instalment(s).', public.format_inr(v_available));
  END IF;

  v_received_before := (public.m1_contract_totals(p_membership_id) ->> 'received')::numeric;
  v_outstanding_before := (public.m1_contract_totals(p_membership_id) ->> 'outstanding')::numeric;
  v_outstanding_after := v_outstanding_before - p_amount;
  v_status := CASE WHEN v_outstanding_after <= 0 THEN 'completed' ELSE 'partial' END;

  SELECT * INTO v_receipt FROM public.m1_next_receipt(p_paid_at);

  INSERT INTO public.payments (id, membership_id, member_id, amount, payment_method, transaction_ref, receipt_number,
                               receipt_snapshot, notes, status, paid_at, idempotency_key, actor_id, collection_source,
                               financial_year, receipt_seq)
  VALUES (v_payment_id, v_ms.id, v_ms.member_id, p_amount, p_method, nullif(btrim(p_reference), ''), v_receipt.receipt_number,
          '{}'::jsonb, p_notes, v_status, p_paid_at, p_request_key, auth.uid(), 'desk', v_receipt.fy, v_receipt.seq);

  -- Allocate in the order the caller gave
  FOR v_inst IN
    SELECT b.instalment_id, b.ordinal, b.due_date, b.remaining, x.ord
    FROM unnest(p_instalment_ids) WITH ORDINALITY AS x(id, ord)
    JOIN public.m1_instalment_balances(v_today) b ON b.instalment_id = x.id
    ORDER BY x.ord
  LOOP
    EXIT WHEN v_left <= 0;
    CONTINUE WHEN v_inst.remaining <= 0;
    v_take := least(v_left, v_inst.remaining);
    INSERT INTO public.payment_allocations (payment_id, instalment_id, amount, created_by)
    VALUES (v_payment_id, v_inst.instalment_id, v_take, auth.uid());
    v_left := v_left - v_take;
    v_touched := v_touched || v_inst.instalment_id;
    IF v_inst.remaining - v_take <= 0 THEN v_paid_instalments := v_paid_instalments || v_inst.instalment_id; END IF;
    v_applied := v_applied || jsonb_build_object('instalment_id', v_inst.instalment_id, 'ordinal', v_inst.ordinal,
                   'due_date', v_inst.due_date, 'applied', v_take, 'remaining_after', v_inst.remaining - v_take);
  END LOOP;

  UPDATE public.memberships SET balance_revision = balance_revision + 1, updated_at = public.app_now()
  WHERE id = v_ms.id;

  v_snapshot := jsonb_build_object(
    'schema', 'gymos.receipt.v2',
    'receipt_number', v_receipt.receipt_number,
    'payment_date', p_paid_at,
    'business_date', public.business_date(p_paid_at),
    'currency', 'INR',
    'gym_info', jsonb_build_object('name', v_gym.name, 'phone', v_gym.phone, 'email', v_gym.email,
                                   'address', v_gym.address, 'logo_path', v_gym.logo_path),
    'member_info', jsonb_build_object('id', v_member.id, 'full_name', v_member.full_name,
                                      'member_code', v_member.member_code, 'phone', v_member.phone, 'email', v_member.email),
    'membership_info', jsonb_build_object('id', v_ms.id, 'plan_name', v_plan_name, 'start_date', v_ms.start_date,
                                          'end_date', v_ms.end_date,
                                          'plan_actual_price', coalesce(v_ms.plan_price_snapshot, v_ms.price_paid),
                                          'discount_amount', v_ms.discount_amount, 'final_contract_price', v_ms.price_paid),
    'payment_breakdown', jsonb_build_object(
        'plan_actual_price', coalesce(v_ms.plan_price_snapshot, v_ms.price_paid),
        'discount_amount', v_ms.discount_amount,
        'final_contract_price', v_ms.price_paid,
        'previously_paid', v_received_before,
        'amount_paid_now', p_amount,
        'total_paid_after', v_received_before + p_amount,
        'remaining_due', greatest(v_outstanding_after, 0),
        'payment_method', p_method,
        'transaction_ref', coalesce(nullif(btrim(p_reference), ''), '—'),
        'status', v_status),
    'instalments_applied', v_applied,
    'recorded_by', coalesce(v_staff, 'Authorized Staff')
  );
  -- The snapshot is written once, in the same transaction, and never edited later.
  UPDATE public.payments SET receipt_snapshot = v_snapshot WHERE id = v_payment_id;

  -- Close dues tasks for instalments now paid, bump the others so old drafts go stale
  UPDATE public.follow_up_tasks
     SET state = 'done', suppression_reason = 'paid', closed_at = public.app_now(),
         updated_at = public.app_now(), revision = revision + 1
   WHERE kind = 'dues' AND subject_id = ANY (v_paid_instalments) AND state NOT IN ('done', 'cancelled');
  UPDATE public.follow_up_tasks
     SET revision = revision + 1, updated_at = public.app_now()
   WHERE kind = 'dues' AND subject_id = ANY (v_touched) AND NOT (subject_id = ANY (v_paid_instalments))
     AND state NOT IN ('done', 'cancelled');

  PERFORM public.write_audit('payment.collected', 'payment', v_payment_id, NULL,
    jsonb_build_object('membership_id', v_ms.id, 'amount', p_amount, 'method', p_method,
                       'receipt_number', v_receipt.receipt_number, 'allocations', v_applied),
    NULL, p_request_key);

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'receipt_number', v_receipt.receipt_number,
    'amount', p_amount,
    'status', v_status,
    'paid_at', p_paid_at,
    'allocations', v_applied,
    'receipt_snapshot', v_snapshot
  );
END;
$$;
REVOKE ALL ON FUNCTION public.m1_post_payment(UUID, NUMERIC, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT, UUID[]) FROM PUBLIC, anon, authenticated;

-- --------------------------------------------------------------------
-- 6. COMMANDS: assign_or_renew, collect_payment, apply_unallocated_receipt
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_or_renew(
  p_request_key TEXT,
  p_member_id UUID,
  p_plan_id UUID,
  p_renewed_from_id UUID DEFAULT NULL,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL,
  p_agreed_total NUMERIC DEFAULT NULL,
  p_schedule JSONB DEFAULT NULL,
  p_initial_payment JSONB DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_op TEXT := CASE WHEN p_renewed_from_id IS NULL THEN 'assign_membership' ELSE 'renew_membership' END;
  v_hash TEXT;
  v_prior JSONB;
  v_today DATE := public.business_today();
  v_member public.members%ROWTYPE;
  v_plan public.membership_plans%ROWTYPE;
  v_pred public.memberships%ROWTYPE;
  v_start DATE;
  v_end DATE;
  v_total NUMERIC;
  v_discount NUMERIC;
  v_limit NUMERIC;
  v_ms_id UUID := gen_random_uuid();
  v_entry JSONB;
  v_sum NUMERIC := 0;
  v_ord INT := 0;
  v_ids UUID[] := '{}';
  v_inst_id UUID;
  v_pay_amount NUMERIC := coalesce((p_initial_payment ->> 'amount')::numeric, 0);
  v_pay_at TIMESTAMPTZ := coalesce((p_initial_payment ->> 'paid_at')::timestamptz, public.app_now());
  v_payment JSONB := NULL;
  v_response JSONB;
BEGIN
  v_hash := md5(jsonb_build_object('member', p_member_id, 'plan', p_plan_id, 'pred', p_renewed_from_id,
    'start', p_start_date, 'end', p_end_date, 'total', p_agreed_total, 'schedule', p_schedule,
    'payment', p_initial_payment, 'notes', p_notes)::text);
  v_prior := public.m1_idempotency_begin(v_op, p_request_key, v_hash);
  IF v_prior IS NOT NULL THEN RETURN v_prior; END IF;

  SELECT * INTO v_member FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND' USING DETAIL = 'Choose a member again.'; END IF;
  IF v_member.status = 'suspended' THEN
    RAISE EXCEPTION 'MEMBER_SUSPENDED' USING DETAIL = 'This member is suspended.';
  END IF;

  SELECT * INTO v_plan FROM public.membership_plans WHERE id = p_plan_id;
  IF NOT FOUND OR v_plan.status <> 'active' THEN
    RAISE EXCEPTION 'PLAN_INVALID' USING DETAIL = 'Choose an active plan.';
  END IF;

  IF p_renewed_from_id IS NOT NULL THEN
    SELECT * INTO v_pred FROM public.memberships WHERE id = p_renewed_from_id FOR UPDATE;
    IF NOT FOUND OR v_pred.member_id <> p_member_id THEN
      RAISE EXCEPTION 'PREDECESSOR_INVALID' USING DETAIL = 'The term being renewed belongs to someone else or no longer exists.';
    END IF;
    IF v_pred.status = 'cancelled' THEN
      RAISE EXCEPTION 'PREDECESSOR_INVALID' USING DETAIL = 'A cancelled term cannot be renewed.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.memberships s WHERE s.renewed_from_id = v_pred.id AND s.status <> 'cancelled') THEN
      RAISE EXCEPTION 'ALREADY_RENEWED' USING DETAIL = 'This term already has a renewal.';
    END IF;
  END IF;

  -- Dates: early renewal starts the day after the old end, a lapsed term starts today
  v_start := coalesce(p_start_date,
               CASE WHEN p_renewed_from_id IS NOT NULL AND v_pred.end_date >= v_today THEN v_pred.end_date + 1
                    ELSE v_today END);
  v_end := coalesce(p_end_date, v_start + v_plan.duration_days - 1);
  IF v_end < v_start THEN
    RAISE EXCEPTION 'DATES_INVALID' USING DETAIL = 'The end date is before the start date.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.memberships o
             WHERE o.member_id = p_member_id AND o.status <> 'cancelled'
               AND o.start_date <= v_end AND o.end_date >= v_start) THEN
    RAISE EXCEPTION 'OVERLAPPING_TERM' USING DETAIL = 'These dates overlap another term for this member. Renew the current term instead.';
  END IF;

  -- Agreed price and discount limits by role
  v_total := coalesce(p_agreed_total, v_plan.price);
  IF v_total < 0 OR v_total <> round(v_total, 2) THEN
    RAISE EXCEPTION 'AMOUNT_INVALID' USING DETAIL = 'Enter an agreed price of zero or more with at most two decimals.';
  END IF;
  v_discount := greatest(v_plan.price - v_total, 0);
  IF v_discount > 0 THEN
    SELECT admin_discount_limit_pct INTO v_limit FROM public.gym_operating_rules LIMIT 1;
    IF v_role = 'staff' OR (v_role = 'admin' AND v_discount > round(v_plan.price * coalesce(v_limit, 0) / 100, 2)) THEN
      RAISE EXCEPTION 'DISCOUNT_NEEDS_APPROVAL' USING DETAIL = 'This discount needs the owner''s approval.';
    END IF;
  END IF;

  INSERT INTO public.memberships (id, member_id, plan_id, start_date, end_date, price_paid, status, renewed_from_id,
                                  confirmation_state, plan_name_snapshot, plan_price_snapshot, plan_duration_snapshot,
                                  discount_amount, created_by, notes, created_at, updated_at)
  VALUES (v_ms_id, p_member_id, p_plan_id, v_start, v_end, v_total, 'active', p_renewed_from_id,
          'confirmed', v_plan.name, v_plan.price, v_plan.duration_days, v_discount, auth.uid(), p_notes,
          public.app_now(), public.app_now());

  -- Schedule: default is one instalment due today; a zero total has none
  IF v_total = 0 THEN
    IF p_schedule IS NOT NULL AND jsonb_array_length(p_schedule) > 0 THEN
      RAISE EXCEPTION 'SCHEDULE_MISMATCH' USING DETAIL = 'A free term has no instalments.';
    END IF;
  ELSE
    IF p_schedule IS NULL OR jsonb_typeof(p_schedule) <> 'array' OR jsonb_array_length(p_schedule) = 0 THEN
      p_schedule := jsonb_build_array(jsonb_build_object('due_date', v_today, 'amount', v_total));
    END IF;
    IF jsonb_array_length(p_schedule) > 24 THEN
      RAISE EXCEPTION 'SCHEDULE_MISMATCH' USING DETAIL = 'Use 24 instalments or fewer.';
    END IF;
    FOR v_entry IN
      SELECT e FROM jsonb_array_elements(p_schedule) WITH ORDINALITY AS x(e, n)
      ORDER BY (e ->> 'due_date')::date, n
    LOOP
      IF (v_entry ->> 'due_date') IS NULL OR (v_entry ->> 'amount') IS NULL
         OR (v_entry ->> 'amount')::numeric <= 0
         OR (v_entry ->> 'amount')::numeric <> round((v_entry ->> 'amount')::numeric, 2) THEN
        RAISE EXCEPTION 'SCHEDULE_MISMATCH' USING DETAIL = 'Every instalment needs a due date and an amount above zero.';
      END IF;
      v_ord := v_ord + 1;
      v_sum := v_sum + (v_entry ->> 'amount')::numeric;
      INSERT INTO public.instalments (membership_id, member_id, ordinal, due_date, amount, created_by)
      VALUES (v_ms_id, p_member_id, v_ord, (v_entry ->> 'due_date')::date, (v_entry ->> 'amount')::numeric, auth.uid())
      RETURNING id INTO v_inst_id;
      v_ids := v_ids || v_inst_id;
    END LOOP;
    IF v_sum <> v_total THEN
      RAISE EXCEPTION 'SCHEDULE_MISMATCH' USING DETAIL = format('Instalments add up to %s but the agreed price is %s.',
        public.format_inr(v_sum), public.format_inr(v_total));
    END IF;
  END IF;

  -- Optional first payment (zero is a deliberate unpaid start)
  IF v_pay_amount < 0 THEN
    RAISE EXCEPTION 'AMOUNT_INVALID' USING DETAIL = 'The first payment cannot be negative.';
  ELSIF v_pay_amount > 0 THEN
    IF v_pay_amount > v_total THEN
      RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE' USING DETAIL = 'The first payment is more than the agreed price.';
    END IF;
    v_payment := public.m1_post_payment(v_ms_id, v_pay_amount, p_initial_payment ->> 'method',
      p_initial_payment ->> 'reference', v_pay_at, p_request_key, p_initial_payment ->> 'notes', v_ids);
  END IF;

  -- A renewal stops expiry follow-ups for the replaced term
  IF p_renewed_from_id IS NOT NULL THEN
    UPDATE public.follow_up_tasks
       SET state = 'done', suppression_reason = 'renewed', closed_at = public.app_now(), updated_at = public.app_now()
     WHERE kind = 'renewal' AND subject_id = p_renewed_from_id AND state NOT IN ('done', 'cancelled');
  END IF;

  PERFORM public.write_audit(CASE WHEN p_renewed_from_id IS NULL THEN 'membership.assigned' ELSE 'membership.renewed' END,
    'membership', v_ms_id, NULL,
    jsonb_build_object('member_id', p_member_id, 'plan_id', p_plan_id, 'start_date', v_start, 'end_date', v_end,
                       'agreed_total', v_total, 'discount', v_discount, 'renewed_from_id', p_renewed_from_id,
                       'instalments', v_ord, 'initial_payment', v_pay_amount),
    NULL, p_request_key);

  v_response := jsonb_build_object(
    'membership_id', v_ms_id,
    'member_id', p_member_id,
    'start_date', v_start,
    'end_date', v_end,
    'agreed_total', v_total,
    'discount_amount', v_discount,
    'renewed_from_id', p_renewed_from_id,
    'instalments', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'ordinal', i.ordinal, 'due_date', i.due_date,
                                    'amount', i.amount) ORDER BY i.ordinal), '[]'::jsonb)
                    FROM public.instalments i WHERE i.membership_id = v_ms_id),
    'payment', v_payment,
    'balance', public.m1_contract_totals(v_ms_id)
  );
  RETURN public.m1_idempotency_finish(v_op, p_request_key, v_hash, v_response);
END;
$$;

CREATE OR REPLACE FUNCTION public.collect_payment(
  p_request_key TEXT,
  p_membership_id UUID,
  p_amount NUMERIC,
  p_method TEXT,
  p_instalment_id UUID DEFAULT NULL,
  p_paid_at TIMESTAMPTZ DEFAULT NULL,
  p_reference TEXT DEFAULT NULL,
  p_expected_revision INT DEFAULT NULL,
  p_split BOOLEAN DEFAULT false,
  p_notes TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_hash TEXT;
  v_prior JSONB;
  v_ms public.memberships%ROWTYPE;
  v_today DATE := public.business_today();
  v_ids UUID[];
  v_target RECORD;
  v_payment JSONB;
  v_response JSONB;
BEGIN
  v_hash := md5(jsonb_build_object('membership', p_membership_id, 'amount', p_amount, 'method', p_method,
    'instalment', p_instalment_id, 'paid_at', p_paid_at, 'reference', p_reference, 'split', p_split,
    'notes', p_notes)::text);
  v_prior := public.m1_idempotency_begin('collect_payment', p_request_key, v_hash);
  IF v_prior IS NOT NULL THEN RETURN v_prior; END IF;

  SELECT * INTO v_ms FROM public.memberships WHERE id = p_membership_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTRACT_NOT_FOUND' USING DETAIL = 'This term no longer exists. Choose it again.'; END IF;
  IF v_ms.status = 'cancelled' THEN RAISE EXCEPTION 'CONTRACT_CANCELLED' USING DETAIL = 'This term was cancelled.'; END IF;
  IF p_expected_revision IS NOT NULL AND p_expected_revision <> v_ms.balance_revision THEN
    RAISE EXCEPTION 'STALE_BALANCE' USING DETAIL = 'The balance changed since you opened it. Check the new amount and try again.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.instalments i WHERE i.membership_id = v_ms.id AND i.state = 'active') THEN
    RAISE EXCEPTION 'NO_SCHEDULE' USING DETAIL = 'This term has no balance to collect, or it is waiting for reconciliation.';
  END IF;

  IF p_instalment_id IS NOT NULL THEN
    SELECT * INTO v_target FROM public.m1_instalment_balances(v_today) b
    WHERE b.instalment_id = p_instalment_id AND b.membership_id = v_ms.id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'INSTALMENT_NOT_FOUND' USING DETAIL = 'That instalment is not part of this term. Choose it again.';
    END IF;
    IF v_target.remaining <= 0 THEN
      RAISE EXCEPTION 'NOTHING_DUE' USING DETAIL = 'That instalment is already paid.';
    END IF;
  END IF;

  SELECT array_agg(b.instalment_id ORDER BY (b.instalment_id = p_instalment_id) DESC, b.due_date NULLS LAST, b.ordinal)
    INTO v_ids
  FROM public.m1_instalment_balances(v_today) b
  WHERE b.membership_id = v_ms.id AND b.remaining > 0
    AND (p_split OR b.instalment_id = coalesce(p_instalment_id, b.instalment_id));
  IF v_ids IS NULL THEN
    RAISE EXCEPTION 'NOTHING_DUE' USING DETAIL = 'Nothing is due on this term.';
  END IF;
  IF NOT p_split THEN v_ids := v_ids[1:1]; END IF;

  v_payment := public.m1_post_payment(v_ms.id, p_amount, p_method, p_reference, coalesce(p_paid_at, public.app_now()),
                                      p_request_key, p_notes, v_ids);

  v_response := v_payment || jsonb_build_object(
    'membership_id', v_ms.id,
    'member_id', v_ms.member_id,
    'balance', public.m1_contract_totals(v_ms.id),
    'instalments', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', b.instalment_id, 'ordinal', b.ordinal,
                      'due_date', b.due_date, 'amount', b.amount, 'remaining', b.remaining, 'bucket', b.bucket)
                      ORDER BY b.ordinal), '[]'::jsonb)
                    FROM public.m1_instalment_balances(v_today) b WHERE b.membership_id = v_ms.id),
    'open_tasks', (SELECT count(*) FROM public.follow_up_tasks t
                   JOIN public.instalments i ON i.id = t.subject_id
                   WHERE t.kind = 'dues' AND i.membership_id = v_ms.id AND t.state NOT IN ('done', 'cancelled'))
  );
  RETURN public.m1_idempotency_finish('collect_payment', p_request_key, v_hash, v_response);
END;
$$;

-- Apply a confirmed receipt that is not yet linked to an instalment (owner/admin)
CREATE OR REPLACE FUNCTION public.apply_unallocated_receipt(
  p_request_key TEXT, p_payment_id UUID, p_instalment_id UUID, p_amount NUMERIC, p_reason TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
  v_hash TEXT := md5(jsonb_build_object('payment', p_payment_id, 'instalment', p_instalment_id, 'amount', p_amount)::text);
  v_prior JSONB;
  v_pay public.payments%ROWTYPE;
  v_inst public.instalments%ROWTYPE;
  v_unapplied NUMERIC;
  v_remaining NUMERIC;
  v_response JSONB;
BEGIN
  v_prior := public.m1_idempotency_begin('apply_unallocated_receipt', p_request_key, v_hash);
  IF v_prior IS NOT NULL THEN RETURN v_prior; END IF;

  SELECT * INTO v_inst FROM public.instalments WHERE id = p_instalment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'INSTALMENT_NOT_FOUND'; END IF;
  PERFORM 1 FROM public.memberships WHERE id = v_inst.membership_id FOR UPDATE;
  SELECT * INTO v_pay FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR NOT public.is_cash_in(v_pay.status) THEN
    RAISE EXCEPTION 'RECEIPT_INVALID' USING DETAIL = 'Only a confirmed receipt can be applied.';
  END IF;
  IF v_pay.member_id <> v_inst.member_id THEN
    RAISE EXCEPTION 'RECEIPT_INVALID' USING DETAIL = 'The receipt belongs to another member.';
  END IF;
  v_unapplied := v_pay.amount - coalesce((SELECT sum(amount) FROM public.payment_allocations WHERE payment_id = v_pay.id), 0);
  SELECT b.remaining INTO v_remaining FROM public.m1_instalment_balances(public.business_today()) b WHERE b.instalment_id = v_inst.id;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > v_unapplied OR p_amount > coalesce(v_remaining, 0) THEN
    RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE' USING DETAIL = format('Up to %s of this receipt can be applied here.',
      public.format_inr(least(v_unapplied, coalesce(v_remaining, 0))));
  END IF;

  INSERT INTO public.payment_allocations (payment_id, instalment_id, amount, created_by)
  VALUES (v_pay.id, v_inst.id, p_amount, auth.uid());
  UPDATE public.memberships SET balance_revision = balance_revision + 1, updated_at = public.app_now() WHERE id = v_inst.membership_id;

  IF v_unapplied - p_amount <= 0 THEN
    UPDATE public.reconciliation_exceptions
       SET state = 'resolved', resolved_at = public.app_now(), resolved_by = auth.uid(), resolution = 'applied'
     WHERE subject_id = v_pay.id AND kind IN ('unallocated_receipt', 'orphan_payment') AND state = 'open';
  END IF;
  IF coalesce(v_remaining, 0) - p_amount <= 0 THEN
    UPDATE public.follow_up_tasks SET state = 'done', suppression_reason = 'paid', closed_at = public.app_now(), updated_at = public.app_now()
     WHERE kind = 'dues' AND subject_id = v_inst.id AND state NOT IN ('done', 'cancelled');
  END IF;

  PERFORM public.write_audit('receipt.applied', 'payment', v_pay.id, NULL,
    jsonb_build_object('instalment_id', v_inst.id, 'amount', p_amount), p_reason, p_request_key);

  v_response := jsonb_build_object('payment_id', v_pay.id, 'instalment_id', v_inst.id, 'applied', p_amount,
    'unapplied_after', v_unapplied - p_amount, 'balance', public.m1_contract_totals(v_inst.membership_id));
  RETURN public.m1_idempotency_finish('apply_unallocated_receipt', p_request_key, v_hash, v_response);
END;
$$;

-- Fix a due date after review (owner/admin, audited)
CREATE OR REPLACE FUNCTION public.set_instalment_due_date(p_instalment_id UUID, p_due_date DATE, p_reason TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
  v_before public.instalments%ROWTYPE;
BEGIN
  IF p_due_date IS NULL OR nullif(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'REASON_REQUIRED' USING DETAIL = 'Give a due date and a reason.';
  END IF;
  SELECT * INTO v_before FROM public.instalments WHERE id = p_instalment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INSTALMENT_NOT_FOUND'; END IF;
  UPDATE public.instalments SET due_date = p_due_date, needs_review = false, revision = revision + 1, updated_at = public.app_now()
   WHERE id = p_instalment_id;
  UPDATE public.memberships SET balance_revision = balance_revision + 1 WHERE id = v_before.membership_id;
  PERFORM public.write_audit('instalment.due_date_changed', 'instalment', p_instalment_id,
    jsonb_build_object('due_date', v_before.due_date, 'needs_review', v_before.needs_review),
    jsonb_build_object('due_date', p_due_date, 'needs_review', false), p_reason, NULL);
  RETURN jsonb_build_object('instalment_id', p_instalment_id, 'due_date', p_due_date);
END;
$$;

-- Confirm a reviewed legacy term (owner/admin, audited)
CREATE OR REPLACE FUNCTION public.confirm_legacy_contract(p_membership_id UUID, p_reason TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
BEGIN
  IF nullif(btrim(p_reason), '') IS NULL THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  IF EXISTS (SELECT 1 FROM public.instalments WHERE membership_id = p_membership_id AND state = 'active'
             AND (due_date IS NULL OR needs_review)) THEN
    RAISE EXCEPTION 'REVIEW_INCOMPLETE' USING DETAIL = 'Give every instalment a due date first.';
  END IF;
  UPDATE public.memberships SET confirmation_state = 'confirmed', balance_revision = balance_revision + 1,
         updated_at = public.app_now()
   WHERE id = p_membership_id AND confirmation_state = 'legacy_review';
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTRACT_NOT_FOUND' USING DETAIL = 'No term waiting for review.'; END IF;
  PERFORM public.write_audit('membership.legacy_confirmed', 'membership', p_membership_id, NULL, NULL, p_reason, NULL);
  RETURN public.m1_contract_totals(p_membership_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_reconciliation_exception(p_exception_id UUID, p_resolution TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
BEGIN
  IF nullif(btrim(p_resolution), '') IS NULL THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  UPDATE public.reconciliation_exceptions
     SET state = 'resolved', resolved_at = public.app_now(), resolved_by = auth.uid(), resolution = p_resolution
   WHERE id = p_exception_id AND state = 'open';
  IF NOT FOUND THEN RAISE EXCEPTION 'EXCEPTION_NOT_FOUND'; END IF;
  PERFORM public.write_audit('reconciliation.resolved', 'reconciliation_exception', p_exception_id, NULL, NULL, p_resolution, NULL);
  RETURN jsonb_build_object('id', p_exception_id, 'state', 'resolved');
END;
$$;

-- --------------------------------------------------------------------
-- 7. READ CONTRACTS: dues, summaries, receipts, contracts, entitlement
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.m1_bucket_rank(p_bucket TEXT)
RETURNS INT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_bucket WHEN 'overdue' THEN 1 WHEN 'due_today' THEN 2 WHEN 'undated' THEN 3 WHEN 'future' THEN 4 ELSE 5 END
$$;

CREATE OR REPLACE FUNCTION public.list_dues(
  p_as_of DATE DEFAULT NULL,
  p_bucket TEXT DEFAULT NULL,       -- overdue | due_today | future | undated | actionable | followup | all
  p_search TEXT DEFAULT NULL,
  p_limit INT DEFAULT 50,
  p_cursor JSONB DEFAULT NULL,
  p_member_id UUID DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_as_of DATE := coalesce(p_as_of, public.business_today());
  v_limit INT := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_term TEXT := nullif(btrim(p_search), '');
  v_rows JSONB;
  v_total INT;
BEGIN
  IF p_bucket IS NOT NULL AND p_bucket NOT IN ('overdue', 'due_today', 'future', 'undated', 'actionable', 'followup', 'all') THEN
    RAISE EXCEPTION 'FILTER_INVALID';
  END IF;

  WITH b AS (
    SELECT b.*, public.m1_bucket_rank(b.bucket) AS rank
    FROM public.m1_instalment_balances(v_as_of) b
    JOIN public.members m ON m.id = b.member_id
    WHERE b.remaining > 0
      AND (p_member_id IS NULL OR b.member_id = p_member_id)
      AND (v_term IS NULL OR m.full_name ILIKE '%' || v_term || '%' OR m.member_code ILIKE '%' || v_term || '%'
           OR m.phone ILIKE '%' || v_term || '%')
      AND CASE coalesce(p_bucket, 'all')
            WHEN 'all' THEN true
            WHEN 'actionable' THEN b.bucket IN ('overdue', 'due_today') AND b.hold_reason IS NULL
            WHEN 'followup' THEN b.bucket IN ('overdue', 'due_today')
            ELSE b.bucket = p_bucket END
  ), counted AS (SELECT count(*)::int AS n FROM b),
  page AS (
    SELECT * FROM b
    WHERE p_cursor IS NULL
       OR (b.rank, -b.age_days, -b.remaining, b.instalment_id::text)
          > ((p_cursor ->> 'rank')::int, (p_cursor ->> 'neg_age')::int, (p_cursor ->> 'neg_remaining')::numeric, p_cursor ->> 'id')
    ORDER BY b.rank, -b.age_days, -b.remaining, b.instalment_id::text
    LIMIT v_limit + 1
  )
  SELECT (SELECT n FROM counted),
         coalesce(jsonb_agg(jsonb_build_object(
           'instalment_id', p.instalment_id, 'membership_id', p.membership_id, 'member_id', p.member_id,
           'member_name', m.full_name, 'member_code', m.member_code, 'phone', m.phone,
           'plan_name', coalesce(ms.plan_name_snapshot, pl.name), 'term_end', ms.end_date,
           'ordinal', p.ordinal, 'due_date', p.due_date, 'amount', p.amount, 'remaining', p.remaining,
           'bucket', p.bucket, 'age_days', p.age_days, 'hold_reason', p.hold_reason, 'renewed', p.renewed,
           'balance_revision', ms.balance_revision,
           'task_id', t.id, 'task_state', t.state, 'next_action', t.next_action, 'promise_date', t.promise_date,
           'snooze_until', t.snooze_until, 'assignee_name', ap.full_name,
           'last_contact_at', lc.created_at, 'last_outcome', lc.outcome,
           'sort', jsonb_build_object('rank', p.rank, 'neg_age', -p.age_days, 'neg_remaining', -p.remaining, 'id', p.instalment_id::text)
         ) ORDER BY p.rank, -p.age_days, -p.remaining, p.instalment_id::text), '[]'::jsonb)
    INTO v_total, v_rows
  FROM page p
  JOIN public.members m ON m.id = p.member_id
  JOIN public.memberships ms ON ms.id = p.membership_id
  LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
  LEFT JOIN public.follow_up_tasks t ON t.kind = 'dues' AND t.subject_id = p.instalment_id AND t.state NOT IN ('done', 'cancelled')
  LEFT JOIN public.profiles ap ON ap.id = t.assignee_id
  LEFT JOIN LATERAL (SELECT c.created_at, c.outcome FROM public.contact_events c
                     WHERE c.member_id = p.member_id ORDER BY c.created_at DESC LIMIT 1) lc ON true;

  RETURN jsonb_build_object(
    'as_of', v_as_of,
    'total_rows', coalesce(v_total, 0),
    'rows', CASE WHEN jsonb_array_length(v_rows) > v_limit
                 THEN (SELECT jsonb_agg(e ORDER BY n) FROM jsonb_array_elements(v_rows) WITH ORDINALITY x(e, n) WHERE n <= v_limit)
                 ELSE v_rows END,
    'next_cursor', CASE WHEN jsonb_array_length(v_rows) > v_limit THEN (v_rows -> (v_limit - 1)) -> 'sort' ELSE NULL END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.m1_dues_summary(p_as_of DATE)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH b AS (SELECT * FROM public.m1_instalment_balances(p_as_of) WHERE remaining > 0)
  SELECT jsonb_build_object(
    'as_of', p_as_of,
    'outstanding', jsonb_build_object('amount', coalesce(sum(remaining), 0), 'instalments', count(*), 'people', count(DISTINCT member_id)),
    'overdue', jsonb_build_object('amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'overdue'), 0),
                                  'instalments', count(*) FILTER (WHERE bucket = 'overdue'),
                                  'people', count(DISTINCT member_id) FILTER (WHERE bucket = 'overdue')),
    'due_today', jsonb_build_object('amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'due_today'), 0),
                                    'instalments', count(*) FILTER (WHERE bucket = 'due_today'),
                                    'people', count(DISTINCT member_id) FILTER (WHERE bucket = 'due_today')),
    'future', jsonb_build_object('amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'future'), 0),
                                 'instalments', count(*) FILTER (WHERE bucket = 'future'),
                                 'people', count(DISTINCT member_id) FILTER (WHERE bucket = 'future')),
    'undated', jsonb_build_object('amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'undated'), 0),
                                  'instalments', count(*) FILTER (WHERE bucket = 'undated'),
                                  'people', count(DISTINCT member_id) FILTER (WHERE bucket = 'undated')),
    'actionable', jsonb_build_object(
        'amount', coalesce(sum(remaining) FILTER (WHERE bucket IN ('overdue', 'due_today') AND hold_reason IS NULL), 0),
        'instalments', count(*) FILTER (WHERE bucket IN ('overdue', 'due_today') AND hold_reason IS NULL),
        'people', count(DISTINCT member_id) FILTER (WHERE bucket IN ('overdue', 'due_today') AND hold_reason IS NULL)),
    'on_hold', jsonb_build_object(
        'amount', coalesce(sum(remaining) FILTER (WHERE bucket IN ('overdue', 'due_today') AND hold_reason IS NOT NULL), 0),
        'instalments', count(*) FILTER (WHERE bucket IN ('overdue', 'due_today') AND hold_reason IS NOT NULL)),
    'overdue_age', jsonb_build_array(
        jsonb_build_object('label', '1–7 days', 'from', 1, 'to', 7,
          'amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 1 AND 7), 0),
          'instalments', count(*) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 1 AND 7)),
        jsonb_build_object('label', '8–30 days', 'from', 8, 'to', 30,
          'amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 8 AND 30), 0),
          'instalments', count(*) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 8 AND 30)),
        jsonb_build_object('label', '31–60 days', 'from', 31, 'to', 60,
          'amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 31 AND 60), 0),
          'instalments', count(*) FILTER (WHERE bucket = 'overdue' AND age_days BETWEEN 31 AND 60)),
        jsonb_build_object('label', '61+ days', 'from', 61, 'to', NULL,
          'amount', coalesce(sum(remaining) FILTER (WHERE bucket = 'overdue' AND age_days >= 61), 0),
          'instalments', count(*) FILTER (WHERE bucket = 'overdue' AND age_days >= 61)))
  ) FROM b
$$;
REVOKE ALL ON FUNCTION public.m1_dues_summary(DATE) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dues_summary(p_as_of DATE DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
BEGIN
  RETURN public.m1_dues_summary(coalesce(p_as_of, public.business_today()));
END;
$$;

-- Terms ending soon (or just lapsed) without an agreed successor
CREATE OR REPLACE FUNCTION public.m1_renewal_rows(p_as_of DATE, p_days INT, p_lapsed_days INT)
RETURNS TABLE (membership_id UUID, member_id UUID, end_date DATE, days_left INT, state TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ms.id, ms.member_id, ms.end_date, (ms.end_date - p_as_of)::int,
         CASE WHEN ms.end_date < p_as_of THEN 'lapsed' ELSE 'expiring' END
  FROM public.memberships ms
  JOIN public.members m ON m.id = ms.member_id
  WHERE ms.status NOT IN ('cancelled', 'pending')
    AND m.status <> 'inactive'
    AND ms.end_date BETWEEN p_as_of - p_lapsed_days AND p_as_of + p_days - 1
    AND NOT EXISTS (SELECT 1 FROM public.memberships s WHERE s.renewed_from_id = ms.id AND s.status <> 'cancelled')
    -- a later term for the same person also counts as a successor (legacy renewals had no link)
    AND NOT EXISTS (SELECT 1 FROM public.memberships s
                    WHERE s.member_id = ms.member_id AND s.id <> ms.id AND s.status <> 'cancelled'
                      AND s.start_date > ms.start_date AND s.end_date > ms.end_date)
$$;
REVOKE ALL ON FUNCTION public.m1_renewal_rows(DATE, INT, INT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_renewals(p_as_of DATE DEFAULT NULL, p_days INT DEFAULT 7, p_lapsed_days INT DEFAULT 7)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_as_of DATE := coalesce(p_as_of, public.business_today());
BEGIN
  RETURN jsonb_build_object('as_of', v_as_of, 'rows', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'membership_id', r.membership_id, 'member_id', r.member_id, 'member_name', m.full_name,
      'member_code', m.member_code, 'phone', m.phone,
      'plan_name', coalesce(ms.plan_name_snapshot, pl.name), 'plan_id', ms.plan_id,
      'start_date', ms.start_date, 'end_date', r.end_date, 'days_left', r.days_left, 'state', r.state,
      'outstanding', (public.m1_contract_totals(r.membership_id) ->> 'outstanding')::numeric,
      'task_id', t.id, 'task_state', t.state, 'next_action', t.next_action, 'snooze_until', t.snooze_until,
      'last_contact_at', lc.created_at, 'last_outcome', lc.outcome
    ) ORDER BY r.end_date, m.full_name)
    FROM public.m1_renewal_rows(v_as_of, greatest(coalesce(p_days, 7), 1), greatest(coalesce(p_lapsed_days, 7), 0)) r
    JOIN public.members m ON m.id = r.member_id
    JOIN public.memberships ms ON ms.id = r.membership_id
    LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
    LEFT JOIN public.follow_up_tasks t ON t.kind = 'renewal' AND t.subject_id = r.membership_id AND t.state NOT IN ('done', 'cancelled')
    LEFT JOIN LATERAL (SELECT c.created_at, c.outcome FROM public.contact_events c
                       WHERE c.member_id = r.member_id ORDER BY c.created_at DESC LIMIT 1) lc ON true
  ), '[]'::jsonb));
END;
$$;

-- Owner / admin money overview. Shares the definitions above.
CREATE OR REPLACE FUNCTION public.owner_summary(p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
  v_today DATE := public.business_today();
  v_from DATE := coalesce(p_from, date_trunc('month', v_today)::date);
  v_to DATE := coalesce(p_to, v_today);
  v_from_ts TIMESTAMPTZ;
  v_to_ts TIMESTAMPTZ;
  v_result JSONB;
BEGIN
  IF v_to < v_from THEN RAISE EXCEPTION 'FILTER_INVALID' USING DETAIL = 'The end of the range is before its start.'; END IF;
  v_from_ts := public.business_day_start(v_from);
  v_to_ts := public.business_day_start(v_to + 1);

  WITH pay AS (
    SELECT p.*, p.amount - coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.payment_id = p.id), 0) AS unapplied
    FROM public.payments p
    WHERE p.paid_at >= least(v_from_ts, public.business_day_start(v_today)) AND p.paid_at < greatest(v_to_ts, public.business_day_start(v_today + 1))
  )
  SELECT jsonb_build_object(
    'business_date', v_today,
    'range', jsonb_build_object('from', v_from, 'to', v_to, 'basis', 'collections by paid date, gym local time'),
    'today', jsonb_build_object(
       'gross', coalesce(sum(amount) FILTER (WHERE public.is_cash_in(status) AND paid_at >= public.business_day_start(v_today)
                                              AND paid_at < public.business_day_start(v_today + 1)), 0),
       'receipts', count(*) FILTER (WHERE public.is_cash_in(status) AND paid_at >= public.business_day_start(v_today)
                                    AND paid_at < public.business_day_start(v_today + 1))),
    'collections', jsonb_build_object(
       'gross', coalesce(sum(amount) FILTER (WHERE public.is_cash_in(status) AND paid_at >= v_from_ts AND paid_at < v_to_ts), 0),
       'refunds', 0,
       'net', coalesce(sum(amount) FILTER (WHERE public.is_cash_in(status) AND paid_at >= v_from_ts AND paid_at < v_to_ts), 0),
       'receipts', count(*) FILTER (WHERE public.is_cash_in(status) AND paid_at >= v_from_ts AND paid_at < v_to_ts),
       'unapplied', coalesce(sum(unapplied) FILTER (WHERE public.is_cash_in(status) AND paid_at >= v_from_ts AND paid_at < v_to_ts), 0),
       'excluded_pending_failed', count(*) FILTER (WHERE status IN ('pending', 'failed') AND paid_at >= v_from_ts AND paid_at < v_to_ts),
       'legacy_refunded_unreconciled', count(*) FILTER (WHERE status = 'refunded' AND paid_at >= v_from_ts AND paid_at < v_to_ts),
       'legacy_partially_paid_unmapped', count(*) FILTER (WHERE status = 'partially_paid' AND paid_at >= v_from_ts AND paid_at < v_to_ts)),
    'methods', coalesce((SELECT jsonb_agg(jsonb_build_object('method', x.payment_method, 'amount', x.amount, 'count', x.n) ORDER BY x.amount DESC)
                FROM (SELECT payment_method, sum(amount) AS amount, count(*) AS n FROM public.payments
                      WHERE public.is_cash_in(status) AND paid_at >= v_from_ts AND paid_at < v_to_ts
                      GROUP BY payment_method) x), '[]'::jsonb)
  ) INTO v_result FROM pay;

  RETURN v_result || jsonb_build_object(
    'dues', public.m1_dues_summary(v_today),
    'expiring', jsonb_build_object(
       'without_successor_7d', (SELECT count(*) FROM public.m1_renewal_rows(v_today, 7, 0)),
       'by_day', (SELECT jsonb_agg(jsonb_build_object('date', d::date,
                    'count', (SELECT count(*) FROM public.m1_renewal_rows(v_today, 7, 0) r WHERE r.end_date = d::date)) ORDER BY d)
                  FROM generate_series(v_today, v_today + 6, interval '1 day') d)),
    'inside_now', (SELECT count(*) FROM public.attendance_logs WHERE check_out_time IS NULL),
    'active_people', (SELECT count(DISTINCT ms.member_id) FROM public.memberships ms JOIN public.members m ON m.id = ms.member_id
                      WHERE ms.status NOT IN ('cancelled', 'pending') AND m.status = 'active'
                        AND ms.start_date <= v_today AND ms.end_date >= v_today),
    'exceptions_open', (SELECT count(*) FROM public.reconciliation_exceptions WHERE state = 'open'),
    'legacy_contracts_in_review', (SELECT count(*) FROM public.memberships WHERE confirmation_state = 'legacy_review' AND status <> 'cancelled')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.collection_series(p_from DATE, p_to DATE, p_grain TEXT DEFAULT 'day')
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
  v_tz TEXT := public.gym_timezone();
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 800 THEN
    RAISE EXCEPTION 'FILTER_INVALID' USING DETAIL = 'Choose a date range of up to about two years.';
  END IF;
  IF p_grain NOT IN ('day', 'month') THEN RAISE EXCEPTION 'FILTER_INVALID'; END IF;
  RETURN jsonb_build_object('from', p_from, 'to', p_to, 'grain', p_grain, 'rows', coalesce((
    SELECT jsonb_agg(jsonb_build_object('period', s.period, 'gross', coalesce(c.gross, 0), 'refunds', 0,
                                        'net', coalesce(c.gross, 0), 'receipts', coalesce(c.n, 0)) ORDER BY s.period)
    FROM (SELECT DISTINCT date_trunc(p_grain, d)::date AS period
          FROM generate_series(p_from, p_to, interval '1 day') d) s
    LEFT JOIN (
      SELECT date_trunc(p_grain, (p.paid_at AT TIME ZONE v_tz)::date)::date AS period, sum(p.amount) AS gross, count(*) AS n
      FROM public.payments p
      WHERE public.is_cash_in(p.status)
        AND p.paid_at >= public.business_day_start(p_from) AND p.paid_at < public.business_day_start(p_to + 1)
      GROUP BY 1
    ) c ON c.period = s.period
  ), '[]'::jsonb));
END;
$$;

-- Transactions with server totals. Staff see only their own receipts from today.
CREATE OR REPLACE FUNCTION public.list_receipts(
  p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_method TEXT DEFAULT NULL, p_status TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL, p_limit INT DEFAULT 50, p_cursor JSONB DEFAULT NULL, p_membership_id UUID DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_today DATE := public.business_today();
  v_from DATE := coalesce(p_from, date_trunc('month', v_today)::date);
  v_to DATE := coalesce(p_to, v_today);
  v_limit INT := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_term TEXT := nullif(btrim(p_search), '');
  v_own_only BOOLEAN := (v_role = 'staff' AND p_membership_id IS NULL);
  v_rows JSONB;
  v_totals JSONB;
BEGIN
  IF v_own_only THEN v_from := v_today; v_to := v_today; END IF;
  IF p_membership_id IS NOT NULL THEN v_from := '2000-01-01'; v_to := v_today + 1; END IF;

  WITH scoped AS (
    SELECT p.* FROM public.payments p
    WHERE p.paid_at >= public.business_day_start(v_from) AND p.paid_at < public.business_day_start(v_to + 1)
      AND (NOT v_own_only OR p.actor_id = auth.uid())
      AND (p_membership_id IS NULL OR p.membership_id = p_membership_id)
  ), filtered AS (
    SELECT s.* FROM scoped s
    LEFT JOIN public.members m ON m.id = s.member_id
    WHERE (p_method IS NULL OR s.payment_method = p_method)
      AND (p_status IS NULL OR s.status = p_status)
      AND (v_term IS NULL OR m.full_name ILIKE '%' || v_term || '%' OR m.member_code ILIKE '%' || v_term || '%'
           OR s.receipt_number ILIKE '%' || v_term || '%' OR s.transaction_ref ILIKE '%' || v_term || '%')
  )
  SELECT jsonb_build_object(
    'gross_in_range', (SELECT coalesce(sum(amount), 0) FROM scoped WHERE public.is_cash_in(status)),
    'receipts_in_range', (SELECT count(*) FROM scoped WHERE public.is_cash_in(status)),
    'filtered_subtotal', (SELECT coalesce(sum(amount), 0) FROM filtered WHERE public.is_cash_in(status)),
    'filtered_rows', (SELECT count(*) FROM filtered),
    'excluded', jsonb_build_object(
      'pending', (SELECT count(*) FROM filtered WHERE status = 'pending'),
      'failed', (SELECT count(*) FROM filtered WHERE status = 'failed'),
      'refunded_needs_reconciliation', (SELECT count(*) FROM filtered WHERE status = 'refunded'),
      'partially_paid_needs_reconciliation', (SELECT count(*) FROM filtered WHERE status = 'partially_paid'))
  ) INTO v_totals;

  WITH scoped AS (
    SELECT p.* FROM public.payments p
    WHERE p.paid_at >= public.business_day_start(v_from) AND p.paid_at < public.business_day_start(v_to + 1)
      AND (NOT v_own_only OR p.actor_id = auth.uid())
      AND (p_membership_id IS NULL OR p.membership_id = p_membership_id)
  ), page AS (
    SELECT s.* FROM scoped s
    LEFT JOIN public.members m ON m.id = s.member_id
    WHERE (p_method IS NULL OR s.payment_method = p_method)
      AND (p_status IS NULL OR s.status = p_status)
      AND (v_term IS NULL OR m.full_name ILIKE '%' || v_term || '%' OR m.member_code ILIKE '%' || v_term || '%'
           OR s.receipt_number ILIKE '%' || v_term || '%' OR s.transaction_ref ILIKE '%' || v_term || '%')
      AND (p_cursor IS NULL OR (s.paid_at, s.id::text) < ((p_cursor ->> 'paid_at')::timestamptz, p_cursor ->> 'id'))
    ORDER BY s.paid_at DESC, s.id::text DESC
    LIMIT v_limit + 1
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'receipt_number', p.receipt_number, 'paid_at', p.paid_at, 'business_date', public.business_date(p.paid_at),
    'member_id', p.member_id, 'member_name', m.full_name, 'member_code', m.member_code,
    'membership_id', p.membership_id, 'plan_name', coalesce(ms.plan_name_snapshot, pl.name),
    'amount', p.amount, 'payment_method', p.payment_method, 'status', p.status, 'is_cash_in', public.is_cash_in(p.status),
    'transaction_ref', p.transaction_ref, 'collection_source', p.collection_source, 'collector_name', pr.full_name,
    'unapplied', CASE WHEN public.is_cash_in(p.status)
                      THEN p.amount - coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.payment_id = p.id), 0)
                      ELSE 0 END,
    'exception', (SELECT e.kind FROM public.reconciliation_exceptions e WHERE e.subject_id = p.id AND e.state = 'open' LIMIT 1),
    'receipt_snapshot', p.receipt_snapshot,
    'sort', jsonb_build_object('paid_at', p.paid_at, 'id', p.id::text)
  ) ORDER BY p.paid_at DESC, p.id::text DESC), '[]'::jsonb) INTO v_rows
  FROM page p
  LEFT JOIN public.members m ON m.id = p.member_id
  LEFT JOIN public.memberships ms ON ms.id = p.membership_id
  LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
  LEFT JOIN public.profiles pr ON pr.id = p.actor_id;

  RETURN jsonb_build_object(
    'from', v_from, 'to', v_to, 'scope', CASE WHEN v_own_only THEN 'own_today' ELSE 'all' END,
    'totals', v_totals,
    'rows', CASE WHEN jsonb_array_length(v_rows) > v_limit
                 THEN (SELECT jsonb_agg(e ORDER BY n) FROM jsonb_array_elements(v_rows) WITH ORDINALITY x(e, n) WHERE n <= v_limit)
                 ELSE v_rows END,
    'next_cursor', CASE WHEN jsonb_array_length(v_rows) > v_limit THEN (v_rows -> (v_limit - 1)) -> 'sort' ELSE NULL END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_reconciliation_exceptions(p_state TEXT DEFAULT 'open', p_limit INT DEFAULT 100)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'subject_type', e.subject_type, 'subject_id', e.subject_id,
      'member_id', e.member_id, 'member_name', m.full_name, 'member_code', m.member_code, 'amount', e.amount,
      'details', e.details, 'state', e.state, 'created_at', e.created_at, 'resolution', e.resolution) ORDER BY e.created_at, e.id)
    FROM (SELECT * FROM public.reconciliation_exceptions
          WHERE p_state IS NULL OR state = p_state ORDER BY created_at, id
          LIMIT least(greatest(coalesce(p_limit, 100), 1), 500)) e
    LEFT JOIN public.members m ON m.id = e.member_id), '[]'::jsonb);
END;
$$;

-- Everything the collection dialog needs for one member
CREATE OR REPLACE FUNCTION public.member_contracts(p_member_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_today DATE := public.business_today();
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(public.m1_contract_totals(ms.id) || jsonb_build_object(
      'plan_id', ms.plan_id, 'plan_name', coalesce(ms.plan_name_snapshot, pl.name),
      'start_date', ms.start_date, 'end_date', ms.end_date, 'status', ms.status,
      'renewed_from_id', ms.renewed_from_id,
      'successor_id', (SELECT s.id FROM public.memberships s WHERE s.renewed_from_id = ms.id AND s.status <> 'cancelled' LIMIT 1),
      'term_state', CASE WHEN ms.status = 'cancelled' THEN 'cancelled'
                         WHEN ms.status = 'pending' THEN 'pending_activation'
                         WHEN ms.start_date > v_today THEN 'scheduled'
                         WHEN ms.end_date < v_today THEN 'ended'
                         ELSE 'current' END,
      'discount_amount', ms.discount_amount, 'plan_price_snapshot', ms.plan_price_snapshot,
      'instalments', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', b.instalment_id, 'ordinal', b.ordinal,
                         'due_date', b.due_date, 'amount', b.amount, 'remaining', b.remaining, 'bucket', b.bucket,
                         'hold_reason', b.hold_reason) ORDER BY b.ordinal), '[]'::jsonb)
                      FROM public.m1_instalment_balances(v_today) b WHERE b.membership_id = ms.id)
    ) ORDER BY ms.start_date DESC, ms.created_at DESC)
    FROM public.memberships ms
    LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
    WHERE ms.member_id = p_member_id), '[]'::jsonb);
END;
$$;

-- Calls, chats opened, promises and notes for one member's timeline (desk roles only; never "delivered")
CREATE OR REPLACE FUNCTION public.member_contact_history(p_member_id UUID, p_limit INT DEFAULT 100)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
             'id', c.id, 'at', c.created_at, 'outcome', c.outcome, 'channel', c.channel, 'purpose', c.purpose,
             'language', c.language, 'notes', c.notes, 'actor_name', pr.full_name,
             'promise_date', t.promise_date, 'snooze_until', t.snooze_until)
           ORDER BY c.created_at DESC)
    FROM (SELECT * FROM public.contact_events ce WHERE ce.member_id = p_member_id
          ORDER BY ce.created_at DESC LIMIT least(greatest(coalesce(p_limit, 100), 1), 500)) c
    LEFT JOIN public.profiles pr ON pr.id = c.actor_id
    LEFT JOIN public.follow_up_tasks t ON t.id = c.task_id), '[]'::jsonb);
END;
$$;

-- Check-in eligibility without money details for trainers
CREATE OR REPLACE FUNCTION public.member_entitlement(p_member_id UUID, p_on DATE DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff', 'trainer']);
  v_day DATE := coalesce(p_on, public.business_today());
  v_member public.members%ROWTYPE;
  v_current RECORD;
  v_next RECORD;
  v_last RECORD;
  v_unpaid NUMERIC := 0;
  v_policy TEXT;
  v_code TEXT;
BEGIN
  IF v_role = 'trainer' AND NOT public.is_assigned_member(p_member_id) THEN
    RAISE EXCEPTION 'PERMISSION_DENIED' USING ERRCODE = '42501', DETAIL = 'This member is not assigned to you.';
  END IF;
  SELECT * INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;
  SELECT unpaid_access INTO v_policy FROM public.gym_operating_rules LIMIT 1;

  SELECT ms.id, ms.start_date, ms.end_date, coalesce(ms.plan_name_snapshot, pl.name) AS plan_name INTO v_current
  FROM public.memberships ms LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
  WHERE ms.member_id = p_member_id AND ms.status NOT IN ('cancelled', 'pending')
    AND ms.start_date <= v_day AND ms.end_date >= v_day
  ORDER BY ms.end_date DESC LIMIT 1;

  SELECT ms.id, ms.start_date, ms.end_date, coalesce(ms.plan_name_snapshot, pl.name) AS plan_name INTO v_next
  FROM public.memberships ms LEFT JOIN public.membership_plans pl ON pl.id = ms.plan_id
  WHERE ms.member_id = p_member_id AND ms.status NOT IN ('cancelled') AND ms.start_date > v_day
  ORDER BY ms.start_date LIMIT 1;

  SELECT ms.id, ms.end_date, ms.status INTO v_last FROM public.memberships ms
  WHERE ms.member_id = p_member_id ORDER BY ms.end_date DESC LIMIT 1;

  IF v_current.id IS NOT NULL THEN
    SELECT coalesce(sum(b.remaining), 0) INTO v_unpaid FROM public.m1_instalment_balances(v_day) b
    WHERE b.membership_id = v_current.id AND b.bucket IN ('overdue', 'due_today');
  END IF;

  v_code := CASE
    WHEN v_member.status <> 'active' THEN 'ACCOUNT_' || upper(v_member.status)
    WHEN v_current.id IS NOT NULL AND v_unpaid > 0 AND v_policy = 'block' THEN 'UNPAID_BLOCK'
    WHEN v_current.id IS NOT NULL THEN 'ELIGIBLE'
    WHEN v_next.id IS NOT NULL THEN 'NOT_STARTED'
    WHEN v_last.id IS NULL THEN 'NO_MEMBERSHIP'
    WHEN v_last.status = 'cancelled' THEN 'CANCELLED'
    WHEN v_last.status = 'pending' THEN 'PENDING_ACTIVATION'
    ELSE 'EXPIRED' END;

  RETURN jsonb_build_object(
    'member_id', p_member_id, 'on', v_day, 'eligible', v_code = 'ELIGIBLE', 'code', v_code,
    'current_term', CASE WHEN v_current.id IS NULL THEN NULL ELSE jsonb_build_object('id', v_current.id,
                      'plan_name', v_current.plan_name, 'start_date', v_current.start_date, 'end_date', v_current.end_date) END,
    'next_term', CASE WHEN v_next.id IS NULL THEN NULL ELSE jsonb_build_object('id', v_next.id,
                      'plan_name', v_next.plan_name, 'start_date', v_next.start_date, 'end_date', v_next.end_date) END,
    'last_end_date', v_last.end_date,
    'unpaid_warning', v_unpaid > 0 AND coalesce(v_policy, 'warn') <> 'allow',
    'unpaid_amount', CASE WHEN v_role IN ('owner', 'admin', 'staff') THEN v_unpaid ELSE NULL END
  );
END;
$$;

-- Non-financial counts for every signed-in role
CREATE OR REPLACE FUNCTION public.operations_summary()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff', 'trainer']);
  v_today DATE := public.business_today();
BEGIN
  RETURN jsonb_build_object(
    'business_date', v_today,
    'inside_now', (SELECT count(*) FROM public.attendance_logs WHERE check_out_time IS NULL),
    'visits_today', (SELECT count(*) FROM public.attendance_logs
                     WHERE check_in_time >= public.business_day_start(v_today) AND check_in_time < public.business_day_start(v_today + 1)),
    'unique_visitors_today', (SELECT count(DISTINCT member_id) FROM public.attendance_logs
                     WHERE check_in_time >= public.business_day_start(v_today) AND check_in_time < public.business_day_start(v_today + 1)),
    'active_people', (SELECT count(DISTINCT ms.member_id) FROM public.memberships ms JOIN public.members m ON m.id = ms.member_id
                      WHERE ms.status NOT IN ('cancelled', 'pending') AND m.status = 'active'
                        AND ms.start_date <= v_today AND ms.end_date >= v_today),
    'expiring_without_successor_7d', CASE WHEN v_role = 'trainer' THEN NULL
                                          ELSE (SELECT count(*) FROM public.m1_renewal_rows(v_today, 7, 0)) END
  );
END;
$$;

-- --------------------------------------------------------------------
-- 8. FOLLOW-UPS, CONSENT AND MANUAL REMINDER PREVIEW
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.url_encode(p_text TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  v_bytes BYTEA := convert_to(coalesce(p_text, ''), 'UTF8');
  v_out TEXT := '';
  v_b INT;
  i INT;
BEGIN
  FOR i IN 0 .. length(v_bytes) - 1 LOOP
    v_b := get_byte(v_bytes, i);
    IF (v_b BETWEEN 48 AND 57) OR (v_b BETWEEN 65 AND 90) OR (v_b BETWEEN 97 AND 122) OR v_b IN (45, 46, 95, 126) THEN
      v_out := v_out || chr(v_b);
    ELSE
      v_out := v_out || '%' || upper(lpad(to_hex(v_b), 2, '0'));
    END IF;
  END LOOP;
  RETURN v_out;
END;
$$;

-- Draft templates (version m1-draft-1). Review wording with the gym before live use.
CREATE OR REPLACE FUNCTION public.m1_template(p_key TEXT, p_language TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_key || ':' || p_language
    WHEN 'dues:en' THEN 'Hi {first_name}, {gym_name} has a balance of {amount} for the instalment dated {due_date}. If you have already paid, please reply so our desk can check.'
    WHEN 'dues:bn' THEN 'নমস্কার {first_name}, {gym_name}-এ {due_date} তারিখের কিস্তিতে {amount} বাকি আছে। পেমেন্ট করে থাকলে এই মেসেজে জানাবেন, আমরা মিলিয়ে নেব।'
    WHEN 'dues:hi' THEN 'नमस्ते {first_name}, {gym_name} में {due_date} की किस्त के {amount} बाकी हैं। अगर आपने भुगतान कर दिया है तो कृपया जवाब दें, हम जाँच कर लेंगे।'
    WHEN 'callback:en' THEN 'Hi {first_name}, this is {gym_name}. Please call or visit our front desk when convenient.'
    WHEN 'callback:bn' THEN 'নমস্কার {first_name}, {gym_name} থেকে বলছি। সুবিধামতো আমাদের ফ্রন্ট ডেস্কে একবার ফোন করবেন বা আসবেন।'
    WHEN 'callback:hi' THEN 'नमस्ते {first_name}, {gym_name} से संदेश। सुविधा अनुसार कृपया हमारे फ्रंट डेस्क पर कॉल करें या आएँ।'
    WHEN 'renewal:en' THEN 'Hi {first_name}, your {plan} at {gym_name} is valid through {end_date}. Would you like the front desk to help you renew?'
    WHEN 'renewal:bn' THEN 'নমস্কার {first_name}, {gym_name}-এ আপনার {plan} {end_date} পর্যন্ত চালু আছে। রিনিউ করতে ফ্রন্ট ডেস্কের সাহায্য চাইলে জানাবেন?'
    WHEN 'renewal:hi' THEN 'नमस्ते {first_name}, {gym_name} में आपका {plan} {end_date} तक मान्य है। क्या आप चाहेंगे कि फ्रंट डेस्क रिन्यू करने में मदद करे?'
  END
$$;

CREATE OR REPLACE FUNCTION public.m1_render(p_template TEXT, p_vars JSONB)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE v_out TEXT := p_template; k TEXT; v TEXT;
BEGIN
  FOR k, v IN SELECT key, value FROM jsonb_each_text(p_vars) LOOP
    v_out := replace(v_out, '{' || k || '}', coalesce(v, ''));
  END LOOP;
  RETURN v_out;
END;
$$;

-- Record consent for a purpose on the member's current number (desk staff)
CREATE OR REPLACE FUNCTION public.set_communication_preference(
  p_member_id UUID, p_purpose TEXT, p_language TEXT DEFAULT 'en', p_channel TEXT DEFAULT 'whatsapp',
  p_payer_verified BOOLEAN DEFAULT false, p_opt_in_source TEXT DEFAULT NULL, p_notice_version TEXT DEFAULT 'm1-v1'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_member public.members%ROWTYPE;
  v_e164 TEXT;
  v_before JSONB;
  v_row public.communication_preferences%ROWTYPE;
BEGIN
  IF nullif(btrim(p_opt_in_source), '') IS NULL THEN
    RAISE EXCEPTION 'CONSENT_SOURCE_REQUIRED' USING DETAIL = 'Say how the member agreed, for example "Asked at the desk".';
  END IF;
  IF p_purpose NOT IN ('dues', 'renewal', 'receipt', 'marketing') OR p_channel NOT IN ('whatsapp', 'sms', 'call')
     OR p_language NOT IN ('en', 'bn', 'hi') THEN
    RAISE EXCEPTION 'FILTER_INVALID';
  END IF;
  SELECT * INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;
  v_e164 := public.normalize_phone_e164(v_member.phone);
  IF v_e164 IS NULL THEN
    RAISE EXCEPTION 'INVALID_PHONE' USING DETAIL = 'Fix the member''s phone number first.';
  END IF;
  SELECT to_jsonb(c) INTO v_before FROM public.communication_preferences c
   WHERE member_id = p_member_id AND channel = p_channel AND purpose = p_purpose;

  INSERT INTO public.communication_preferences AS c (member_id, channel, purpose, destination_e164, destination_display,
    payer_verified, verified_at, verified_by, language, opt_in_source, opt_in_at, notice_version, revoked_at, revoked_by, revoke_reason)
  VALUES (p_member_id, p_channel, p_purpose, v_e164, v_member.phone, coalesce(p_payer_verified, false), public.app_now(), auth.uid(),
          p_language, p_opt_in_source, public.app_now(), p_notice_version, NULL, NULL, NULL)
  ON CONFLICT (member_id, channel, purpose) DO UPDATE SET
    destination_e164 = EXCLUDED.destination_e164, destination_display = EXCLUDED.destination_display,
    payer_verified = EXCLUDED.payer_verified, verified_at = EXCLUDED.verified_at, verified_by = EXCLUDED.verified_by,
    language = EXCLUDED.language, opt_in_source = EXCLUDED.opt_in_source, opt_in_at = EXCLUDED.opt_in_at,
    notice_version = EXCLUDED.notice_version, revoked_at = NULL, revoked_by = NULL, revoke_reason = NULL,
    updated_at = public.app_now()
  RETURNING * INTO v_row;

  PERFORM public.write_audit('consent.granted', 'member', p_member_id, v_before - 'destination_e164' - 'destination_display',
    jsonb_build_object('channel', p_channel, 'purpose', p_purpose, 'language', p_language, 'payer_verified', v_row.payer_verified,
                       'source', p_opt_in_source, 'destination', public.mask_phone(v_e164)), NULL, NULL);
  RETURN jsonb_build_object('id', v_row.id, 'purpose', v_row.purpose, 'channel', v_row.channel, 'language', v_row.language,
    'payer_verified', v_row.payer_verified, 'destination_masked', public.mask_phone(v_row.destination_e164));
END;
$$;

-- Manual reminder preview. Re-reads the live balance every time.
CREATE OR REPLACE FUNCTION public.reminder_preview(p_kind TEXT, p_subject_id UUID, p_language TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_today DATE := public.business_today();
  v_now TIMESTAMPTZ := public.app_now();
  v_tz TEXT := public.gym_timezone();
  v_rules public.gym_operating_rules%ROWTYPE;
  v_gym public.gym_settings%ROWTYPE;
  v_bal RECORD;
  v_ms public.memberships%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_pref public.communication_preferences%ROWTYPE;
  v_has_pref BOOLEAN;
  v_e164 TEXT;
  v_lang TEXT;
  v_blocks JSONB := '[]'::jsonb;
  v_template TEXT;
  v_text TEXT;
  v_generic BOOLEAN := false;
  v_local_time TIME;
  v_next_allowed TIMESTAMPTZ;
  v_last RECORD;
  v_task public.follow_up_tasks%ROWTYPE;
  v_plan TEXT;
BEGIN
  IF p_kind NOT IN ('dues', 'renewal') THEN RAISE EXCEPTION 'FILTER_INVALID'; END IF;
  SELECT * INTO v_rules FROM public.gym_operating_rules LIMIT 1;
  SELECT * INTO v_gym FROM public.gym_settings ORDER BY created_at LIMIT 1;

  IF p_kind = 'dues' THEN
    SELECT * INTO v_bal FROM public.m1_instalment_balances(v_today) b WHERE b.instalment_id = p_subject_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'INSTALMENT_NOT_FOUND'; END IF;
    SELECT * INTO v_ms FROM public.memberships WHERE id = v_bal.membership_id;
  ELSE
    SELECT * INTO v_ms FROM public.memberships WHERE id = p_subject_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'CONTRACT_NOT_FOUND'; END IF;
    SELECT NULL::numeric AS remaining, NULL::date AS due_date, NULL::int AS ordinal, NULL::text AS bucket,
           NULL::text AS hold_reason INTO v_bal;
  END IF;
  SELECT * INTO v_member FROM public.members WHERE id = v_ms.member_id;
  v_plan := coalesce(v_ms.plan_name_snapshot, (SELECT name FROM public.membership_plans WHERE id = v_ms.plan_id));
  SELECT * INTO v_pref FROM public.communication_preferences
   WHERE member_id = v_member.id AND channel = 'whatsapp' AND purpose = p_kind;
  v_has_pref := FOUND;
  v_e164 := public.normalize_phone_e164(v_member.phone);
  v_lang := coalesce(p_language, CASE WHEN v_has_pref THEN v_pref.language END, 'en');
  IF v_lang NOT IN ('en', 'bn', 'hi') THEN v_lang := 'en'; END IF;
  SELECT * INTO v_task FROM public.follow_up_tasks
   WHERE kind = p_kind AND subject_id = p_subject_id AND state NOT IN ('done', 'cancelled') LIMIT 1;

  -- Subject checks
  IF p_kind = 'dues' THEN
    IF v_bal.remaining <= 0 THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'NOTHING_DUE', 'message', 'Nothing is due on this instalment.');
    ELSIF v_bal.bucket = 'undated' THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'NEEDS_REVIEW', 'message', 'This instalment needs a due date before any reminder.');
    ELSIF v_bal.hold_reason = 'reconciliation' THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'RECONCILIATION', 'message', 'This member has a payment waiting for review.');
    ELSIF v_bal.hold_reason = 'promised' THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'PROMISED', 'message', format('Promised to pay by %s.', to_char(v_task.promise_date, 'DD Mon YYYY')));
    ELSIF v_bal.hold_reason = 'snoozed' THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'SNOOZED', 'message', 'Follow-up is snoozed.');
    END IF;
  ELSE
    IF v_ms.status = 'cancelled' OR EXISTS (SELECT 1 FROM public.memberships s WHERE s.renewed_from_id = v_ms.id AND s.status <> 'cancelled')
       OR EXISTS (SELECT 1 FROM public.memberships s WHERE s.member_id = v_ms.member_id AND s.id <> v_ms.id
                  AND s.status <> 'cancelled' AND s.start_date > v_ms.start_date AND s.end_date > v_ms.end_date) THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'ALREADY_RENEWED', 'message', 'This term already has a renewal.');
    END IF;
    IF v_task.state = 'snoozed' AND v_task.snooze_until > v_now THEN
      v_blocks := v_blocks || jsonb_build_object('code', 'SNOOZED', 'message', 'Follow-up is snoozed.');
    END IF;
  END IF;

  -- Recipient and consent
  IF v_e164 IS NULL THEN
    v_blocks := v_blocks || jsonb_build_object('code', 'INVALID_PHONE', 'message', 'The phone number is blank or not valid.');
  END IF;
  IF v_has_pref AND v_pref.revoked_at IS NOT NULL THEN
    v_blocks := v_blocks || jsonb_build_object('code', 'OPTED_OUT', 'message', 'The member asked not to receive these messages.');
  ELSIF NOT v_has_pref THEN
    v_blocks := v_blocks || jsonb_build_object('code', 'NO_CONSENT', 'message', 'Record the member''s consent first.');
  ELSIF v_e164 IS NOT NULL AND v_pref.destination_e164 IS DISTINCT FROM v_e164 THEN
    v_blocks := v_blocks || jsonb_build_object('code', 'NUMBER_CHANGED', 'message', 'The phone number changed. Confirm consent again.');
  END IF;
  IF v_has_pref AND NOT v_pref.payer_verified THEN v_generic := true; END IF;

  -- Gym identity must be real before anything leaves the desk
  IF v_gym.name IS NULL OR btrim(v_gym.name) = '' OR v_gym.name IN ('My Gym Organization', 'GymOS Fitness Club') THEN
    v_blocks := v_blocks || jsonb_build_object('code', 'GYM_NAME_UNVERIFIED', 'message', 'Set the gym''s real name in Settings first.');
  END IF;

  -- Window and daily limit (one proactive nudge per person per day)
  v_local_time := (v_now AT TIME ZONE v_tz)::time;
  IF v_local_time < v_rules.outreach_start OR v_local_time >= v_rules.outreach_end THEN
    v_next_allowed := ((CASE WHEN v_local_time < v_rules.outreach_start THEN v_today ELSE v_today + 1 END)::timestamp
                       + v_rules.outreach_start) AT TIME ZONE v_tz;
    v_blocks := v_blocks || jsonb_build_object('code', 'OUTSIDE_WINDOW', 'message', 'Reminders go out between '
      || to_char(v_rules.outreach_start, 'HH12:MI AM') || ' and ' || to_char(v_rules.outreach_end, 'HH12:MI AM') || '.');
  END IF;
  SELECT c.created_at, c.outcome, c.channel INTO v_last FROM public.contact_events c
   WHERE c.member_id = v_member.id ORDER BY c.created_at DESC LIMIT 1;
  IF EXISTS (SELECT 1 FROM public.contact_events c WHERE c.member_id = v_member.id AND c.outcome = 'chat_opened'
             AND c.created_at >= public.business_day_start(v_today)) THEN
    v_next_allowed := greatest(v_next_allowed, (((v_today + 1)::timestamp + v_rules.outreach_start) AT TIME ZONE v_tz));
    v_blocks := v_blocks || jsonb_build_object('code', 'DAILY_LIMIT', 'message', 'This person already got a reminder today.');
  END IF;

  -- Text
  IF p_kind = 'dues' THEN
    v_template := CASE WHEN v_generic THEN 'callback' ELSE 'dues' END;
  ELSE
    v_template := CASE WHEN v_generic THEN 'callback' ELSE 'renewal' END;
  END IF;
  v_text := public.m1_render(public.m1_template(v_template, v_lang), jsonb_build_object(
    'first_name', split_part(btrim(v_member.full_name), ' ', 1),
    'gym_name', v_gym.name,
    'amount', CASE WHEN p_kind = 'dues' THEN public.format_inr(v_bal.remaining) END,
    'due_date', CASE WHEN p_kind = 'dues' THEN to_char(v_bal.due_date, 'DD Mon YYYY') END,
    'plan', v_plan,
    'end_date', to_char(v_ms.end_date, 'DD Mon YYYY')));
  v_text := v_text || E'\n\n' || CASE v_lang WHEN 'bn' THEN v_rules.opt_out_text_bn WHEN 'hi' THEN v_rules.opt_out_text_hi
                                             ELSE v_rules.opt_out_text_en END;

  RETURN jsonb_build_object(
    'kind', p_kind,
    'subject_id', p_subject_id,
    'member_id', v_member.id,
    'membership_id', v_ms.id,
    'can_open', jsonb_array_length(v_blocks) = 0,
    'blocks', v_blocks,
    'recipient', jsonb_build_object('name', v_member.full_name, 'destination_masked', public.mask_phone(v_e164),
                                    'payer_verified', coalesce(v_pref.payer_verified, false)),
    'consent', CASE WHEN NOT v_has_pref THEN jsonb_build_object('state', 'none')
                    ELSE jsonb_build_object('state', CASE WHEN v_pref.revoked_at IS NOT NULL THEN 'revoked' ELSE 'granted' END,
                                            'source', v_pref.opt_in_source, 'at', v_pref.opt_in_at,
                                            'revoked_at', v_pref.revoked_at) END,
    'gym_name', v_gym.name,
    'language', v_lang,
    'template_key', v_template,
    'template_version', 'm1-draft-1',
    'discloses_balance', NOT v_generic AND p_kind = 'dues',
    'text', v_text,
    'amount', CASE WHEN p_kind = 'dues' AND NOT v_generic THEN v_bal.remaining END,
    'remaining', CASE WHEN p_kind = 'dues' THEN v_bal.remaining END,
    'due_date', CASE WHEN p_kind = 'dues' THEN v_bal.due_date END,
    'ordinal', CASE WHEN p_kind = 'dues' THEN v_bal.ordinal END,
    'end_date', v_ms.end_date,
    'plan_name', v_plan,
    'balance_revision', v_ms.balance_revision,
    'task_revision', v_task.revision,
    'last_contact', CASE WHEN v_last.created_at IS NULL THEN NULL
                         ELSE jsonb_build_object('at', v_last.created_at, 'outcome', v_last.outcome, 'channel', v_last.channel) END,
    'next_allowed_at', v_next_allowed,
    'wa_url', CASE WHEN jsonb_array_length(v_blocks) = 0
                   THEN 'https://wa.me/' || substr(v_e164, 2) || '?text=' || public.url_encode(v_text) END,
    'generated_at', v_now
  );
END;
$$;

-- Log what staff did. Opening a chat is never counted as delivery.
CREATE OR REPLACE FUNCTION public.log_contact(
  p_request_key TEXT,
  p_kind TEXT,
  p_subject_id UUID,
  p_outcome TEXT,
  p_channel TEXT DEFAULT 'whatsapp',
  p_notes TEXT DEFAULT NULL,
  p_promise_date DATE DEFAULT NULL,
  p_snooze_until TIMESTAMPTZ DEFAULT NULL,
  p_callback_at TIMESTAMPTZ DEFAULT NULL,
  p_balance_revision INT DEFAULT NULL,
  p_language TEXT DEFAULT NULL,
  p_template_key TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin', 'staff']);
  v_existing public.contact_events%ROWTYPE;
  v_member_id UUID;
  v_ms public.memberships%ROWTYPE;
  v_task public.follow_up_tasks%ROWTYPE;
  v_now TIMESTAMPTZ := public.app_now();
  v_event_id UUID;
BEGIN
  IF p_request_key IS NULL OR length(btrim(p_request_key)) < 8 THEN RAISE EXCEPTION 'REQUEST_KEY_REQUIRED'; END IF;
  SELECT * INTO v_existing FROM public.contact_events WHERE request_key = p_request_key;
  IF FOUND THEN
    RETURN jsonb_build_object('event_id', v_existing.id, 'task_id', v_existing.task_id, 'replayed', true);
  END IF;
  IF p_kind NOT IN ('dues', 'renewal') OR p_outcome NOT IN ('chat_opened', 'contacted_manually', 'callback', 'promised',
       'snoozed', 'wrong_number', 'opt_out', 'note') OR p_channel NOT IN ('whatsapp', 'call', 'sms', 'in_person', 'other') THEN
    RAISE EXCEPTION 'FILTER_INVALID';
  END IF;

  IF p_kind = 'dues' THEN
    SELECT ms.* INTO v_ms FROM public.instalments i JOIN public.memberships ms ON ms.id = i.membership_id WHERE i.id = p_subject_id;
  ELSE
    SELECT * INTO v_ms FROM public.memberships WHERE id = p_subject_id;
  END IF;
  IF v_ms.id IS NULL THEN RAISE EXCEPTION 'SUBJECT_NOT_FOUND'; END IF;
  v_member_id := v_ms.member_id;
  PERFORM 1 FROM public.memberships WHERE id = v_ms.id FOR UPDATE;

  IF p_outcome = 'chat_opened' AND p_balance_revision IS NOT NULL
     AND p_balance_revision <> (SELECT balance_revision FROM public.memberships WHERE id = v_ms.id) THEN
    RAISE EXCEPTION 'STALE_DRAFT' USING DETAIL = 'The balance changed since this draft was made. Open a fresh preview.';
  END IF;
  IF p_outcome = 'promised' AND (p_promise_date IS NULL OR p_promise_date < public.business_today()) THEN
    RAISE EXCEPTION 'DATE_INVALID' USING DETAIL = 'Choose a promise date from today onwards.';
  END IF;
  IF p_outcome = 'snoozed' AND (p_snooze_until IS NULL OR p_snooze_until <= v_now) THEN
    RAISE EXCEPTION 'DATE_INVALID' USING DETAIL = 'Choose a snooze time in the future.';
  END IF;

  INSERT INTO public.follow_up_tasks (kind, subject_type, subject_id, member_id, assignee_id, state, due_at)
  VALUES (p_kind, CASE WHEN p_kind = 'dues' THEN 'instalment' ELSE 'membership' END, p_subject_id, v_member_id, auth.uid(), 'open', v_now)
  ON CONFLICT (kind, subject_id) WHERE state NOT IN ('done', 'cancelled') DO NOTHING;
  SELECT * INTO v_task FROM public.follow_up_tasks
   WHERE kind = p_kind AND subject_id = p_subject_id AND state NOT IN ('done', 'cancelled') FOR UPDATE;

  INSERT INTO public.contact_events (member_id, task_id, actor_id, channel, outcome, purpose, template_key, template_version,
                                     language, balance_revision, notes, request_key, created_at)
  VALUES (v_member_id, v_task.id, auth.uid(), p_channel, p_outcome, p_kind, p_template_key,
          CASE WHEN p_template_key IS NOT NULL THEN 'm1-draft-1' END, p_language, p_balance_revision, p_notes, p_request_key, v_now)
  RETURNING id INTO v_event_id;

  UPDATE public.follow_up_tasks SET
    last_outcome = p_outcome,
    last_contact_at = v_now,
    state = CASE p_outcome WHEN 'promised' THEN 'promised' WHEN 'snoozed' THEN 'snoozed'
                           WHEN 'callback' THEN 'open' WHEN 'wrong_number' THEN 'open' ELSE state END,
    promise_date = CASE WHEN p_outcome = 'promised' THEN p_promise_date ELSE promise_date END,
    snooze_until = CASE WHEN p_outcome = 'snoozed' THEN p_snooze_until ELSE snooze_until END,
    due_at = CASE WHEN p_outcome = 'callback' THEN coalesce(p_callback_at, v_now + interval '1 day')
                  WHEN p_outcome = 'promised' THEN public.business_day_start(p_promise_date + 1)
                  WHEN p_outcome = 'snoozed' THEN p_snooze_until ELSE due_at END,
    next_action = CASE p_outcome
                    WHEN 'chat_opened' THEN 'Check for a reply'
                    WHEN 'contacted_manually' THEN 'Check for payment'
                    WHEN 'callback' THEN 'Call back'
                    WHEN 'promised' THEN 'Check payment after the promised date'
                    WHEN 'snoozed' THEN 'Follow up after snooze'
                    WHEN 'wrong_number' THEN 'Update the phone number'
                    WHEN 'opt_out' THEN 'Call or speak at the desk only'
                    ELSE next_action END,
    suppression_reason = CASE WHEN p_outcome = 'opt_out' THEN 'opted_out'
                              WHEN p_outcome = 'wrong_number' THEN 'wrong_number' ELSE suppression_reason END,
    revision = revision + 1,
    updated_at = v_now
  WHERE id = v_task.id;

  IF p_outcome = 'wrong_number' THEN
    UPDATE public.communication_preferences SET payer_verified = false, verified_at = NULL, destination_e164 = NULL,
           updated_at = v_now WHERE member_id = v_member_id;
  END IF;
  IF p_outcome = 'opt_out' THEN
    INSERT INTO public.communication_preferences AS c (member_id, channel, purpose, language, opt_in_source, revoked_at, revoked_by, revoke_reason)
    SELECT v_member_id, ch, pu, coalesce(p_language, 'en'), 'none', v_now, auth.uid(), coalesce(p_notes, 'Opt-out recorded by staff')
    FROM unnest(ARRAY['whatsapp', 'sms']) ch, unnest(ARRAY['dues', 'renewal', 'marketing']) pu
    ON CONFLICT (member_id, channel, purpose) DO UPDATE
      SET revoked_at = v_now, revoked_by = auth.uid(), revoke_reason = coalesce(p_notes, 'Opt-out recorded by staff'), updated_at = v_now;
    PERFORM public.write_audit('consent.revoked', 'member', v_member_id, NULL,
      jsonb_build_object('channels', ARRAY['whatsapp', 'sms'], 'purposes', ARRAY['dues', 'renewal', 'marketing']), p_notes, p_request_key);
  END IF;

  RETURN jsonb_build_object('event_id', v_event_id, 'task_id', v_task.id, 'outcome', p_outcome,
    'task', (SELECT to_jsonb(t) FROM public.follow_up_tasks t WHERE t.id = v_task.id), 'replayed', false);
END;
$$;

-- Assign or end a trainer's coaching relationship with a member (owner/admin)
CREATE OR REPLACE FUNCTION public.set_trainer_assignment(p_trainer_id UUID, p_member_id UUID, p_active BOOLEAN DEFAULT true)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role TEXT := public.m1_require_role(ARRAY['owner', 'admin']);
BEGIN
  IF p_active THEN
    INSERT INTO public.trainer_member_assignments (trainer_id, member_id, assigned_by)
    VALUES (p_trainer_id, p_member_id, auth.uid())
    ON CONFLICT (trainer_id, member_id) WHERE ended_at IS NULL DO NOTHING;
  ELSE
    UPDATE public.trainer_member_assignments SET ended_at = public.app_now()
     WHERE trainer_id = p_trainer_id AND member_id = p_member_id AND ended_at IS NULL;
  END IF;
  PERFORM public.write_audit(CASE WHEN p_active THEN 'trainer.assigned' ELSE 'trainer.unassigned' END, 'member', p_member_id,
    NULL, jsonb_build_object('trainer_id', p_trainer_id), NULL, NULL);
  RETURN jsonb_build_object('trainer_id', p_trainer_id, 'member_id', p_member_id, 'active', p_active);
END;
$$;

-- --------------------------------------------------------------------
-- 9. LEGACY RECONCILIATION (read-only report + explicit, idempotent backfill)
-- --------------------------------------------------------------------
-- Callable by the database operator (SQL editor / service role) or an owner.
CREATE OR REPLACE FUNCTION public.m1_require_operator()
RETURNS VOID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL AND current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN; END IF;
  IF auth.uid() IS NULL AND session_user IN ('postgres', 'supabase_admin') THEN RETURN; END IF;
  PERFORM public.m1_require_role(ARRAY['owner']);
END;
$$;

CREATE OR REPLACE FUNCTION public.m1_reconciliation_report()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v JSONB;
BEGIN
  PERFORM public.m1_require_operator();
  WITH p AS (SELECT * FROM public.payments)
  SELECT jsonb_build_object(
    'generated_at', public.app_now(),
    'business_today', public.business_today(),
    'by_status_method_month', coalesce((
      SELECT jsonb_agg(jsonb_build_object('status', status, 'method', payment_method, 'month', month,
                                          'count', n, 'amount', amt) ORDER BY month, status, payment_method)
      FROM (SELECT status, payment_method, to_char(public.business_date(paid_at), 'YYYY-MM') AS month,
                   count(*) AS n, sum(amount) AS amt FROM p GROUP BY 1, 2, 3) s), '[]'::jsonb),
    'old_rule_completed_only', (SELECT coalesce(sum(amount), 0) FROM p WHERE status = 'completed'),
    'old_rule_completed_and_partial', (SELECT coalesce(sum(amount), 0) FROM p WHERE status IN ('completed', 'partial')),
    'old_rule_all_rows', (SELECT coalesce(sum(amount), 0) FROM p),
    'new_rule_cash_in', (SELECT coalesce(sum(amount), 0) FROM p
                         WHERE status IN ('completed', 'partial') OR coalesce(legacy_status, status) = 'partially_paid'),
    'partially_paid_rows', (SELECT count(*) FROM p WHERE status = 'partially_paid'),
    'refunded_rows', (SELECT count(*) FROM p WHERE status = 'refunded'),
    'refunded_amount', (SELECT coalesce(sum(amount), 0) FROM p WHERE status = 'refunded'),
    'receipts_without_contract', (SELECT count(*) FROM p WHERE membership_id IS NULL
                                  AND (public.is_cash_in(status) OR status = 'partially_paid')),
    'receipts_without_contract_amount', (SELECT coalesce(sum(amount), 0) FROM p WHERE membership_id IS NULL
                                  AND (public.is_cash_in(status) OR status = 'partially_paid')),
    'contracts_total', (SELECT count(*) FROM public.memberships),
    'contracts_in_review', (SELECT count(*) FROM public.memberships WHERE confirmation_state = 'legacy_review'),
    'contracts_without_schedule', (SELECT count(*) FROM public.memberships ms WHERE ms.status <> 'cancelled'
                                   AND NOT EXISTS (SELECT 1 FROM public.instalments i WHERE i.membership_id = ms.id)),
    'zero_total_contracts', (SELECT count(*) FROM public.memberships WHERE price_paid = 0 AND status <> 'cancelled'),
    'overpaid_contracts', (SELECT count(*) FROM (
        SELECT ms.id FROM public.memberships ms JOIN p ON p.membership_id = ms.id
        WHERE public.is_cash_in(p.status) OR p.status = 'partially_paid'
        GROUP BY ms.id, ms.price_paid HAVING sum(p.amount) > ms.price_paid) x),
    'duplicate_references', (SELECT count(*) FROM (
        SELECT transaction_ref FROM p WHERE payment_method <> 'cash' AND nullif(btrim(transaction_ref), '') IS NOT NULL
        GROUP BY payment_method, transaction_ref HAVING count(*) > 1) x),
    'overlapping_terms', (SELECT count(*) FROM public.memberships a JOIN public.memberships b
        ON a.member_id = b.member_id AND a.id < b.id AND a.status <> 'cancelled' AND b.status <> 'cancelled'
        AND a.start_date <= b.end_date AND b.start_date <= a.end_date),
    'renewed_status_rows', (SELECT count(*) FROM public.memberships WHERE status::text = 'renewed'),
    'open_exceptions', (SELECT count(*) FROM public.reconciliation_exceptions WHERE state = 'open'),
    'backfill_done', EXISTS (SELECT 1 FROM public.audit_events WHERE action = 'backfill.applied')
  ) INTO v;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION public.m1_apply_backfill(p_reason TEXT DEFAULT 'M1 legacy backfill')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_before JSONB;
  v_ms RECORD;
  v_pay RECORD;
  v_inst_id UUID;
  v_left NUMERIC;
  v_take NUMERIC;
  v_counts JSONB := '{}'::jsonb;
  n_status INT := 0; n_sched INT := 0; n_alloc INT := 0; n_exc INT := 0;
BEGIN
  PERFORM public.m1_require_operator();
  PERFORM pg_advisory_xact_lock(hashtextextended('m1_backfill', 0));
  v_before := public.m1_reconciliation_report();

  -- a) Legacy status mapping (original kept in legacy_status)
  UPDATE public.payments SET legacy_status = status, status = 'partial', updated_at = public.app_now()
   WHERE status = 'partially_paid';
  GET DIAGNOSTICS n_status = ROW_COUNT;

  -- b) One undated, needs-review instalment per legacy contract with a non-zero total
  FOR v_ms IN
    SELECT ms.* FROM public.memberships ms
    WHERE ms.status <> 'cancelled' AND ms.price_paid > 0
      AND NOT EXISTS (SELECT 1 FROM public.instalments i WHERE i.membership_id = ms.id)
    ORDER BY ms.created_at
  LOOP
    INSERT INTO public.instalments (membership_id, member_id, ordinal, due_date, amount, needs_review, source)
    VALUES (v_ms.id, v_ms.member_id, 1, NULL, v_ms.price_paid, v_ms.confirmation_state <> 'confirmed', 'backfill')
    RETURNING id INTO v_inst_id;
    n_sched := n_sched + 1;

    -- c) Apply that contract's linked receipts, oldest first
    v_left := v_ms.price_paid;
    FOR v_pay IN
      SELECT p.* FROM public.payments p
      WHERE p.membership_id = v_ms.id AND public.is_cash_in(p.status) AND p.member_id = v_ms.member_id
        AND NOT EXISTS (SELECT 1 FROM public.payment_allocations a WHERE a.payment_id = p.id)
      ORDER BY p.paid_at, p.created_at, p.id
    LOOP
      v_take := least(v_left, v_pay.amount);
      IF v_take > 0 THEN
        INSERT INTO public.payment_allocations (payment_id, instalment_id, amount) VALUES (v_pay.id, v_inst_id, v_take);
        v_left := v_left - v_take;
        n_alloc := n_alloc + 1;
      END IF;
      IF v_take < v_pay.amount THEN
        INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
        VALUES ('overpayment', 'payment', v_pay.id, v_pay.member_id, v_pay.amount - v_take,
                jsonb_build_object('membership_id', v_ms.id, 'receipt_number', v_pay.receipt_number))
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END LOOP;

  -- d) Exceptions for everything a person has to look at
  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
  SELECT 'unverified_zero_total', 'membership', ms.id, ms.member_id, 0, jsonb_build_object('plan_id', ms.plan_id)
  FROM public.memberships ms
  WHERE ms.status <> 'cancelled' AND ms.price_paid = 0 AND ms.confirmation_state <> 'confirmed'
  ON CONFLICT DO NOTHING;

  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
  SELECT 'unallocated_receipt', 'payment', p.id, p.member_id,
         p.amount - coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.payment_id = p.id), 0),
         jsonb_build_object('receipt_number', p.receipt_number, 'membership_id', p.membership_id)
  FROM public.payments p
  WHERE public.is_cash_in(p.status)
    AND p.amount > coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.payment_id = p.id), 0)
    AND (p.membership_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.instalments i WHERE i.membership_id = p.membership_id))
  ON CONFLICT DO NOTHING;

  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
  SELECT 'orphan_payment', 'payment', p.id, p.member_id, p.amount, jsonb_build_object('membership_id', p.membership_id)
  FROM public.payments p JOIN public.memberships ms ON ms.id = p.membership_id
  WHERE ms.member_id <> p.member_id
  ON CONFLICT DO NOTHING;

  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
  SELECT 'legacy_refunded', 'payment', p.id, p.member_id, p.amount, jsonb_build_object('receipt_number', p.receipt_number)
  FROM public.payments p WHERE p.status = 'refunded'
  ON CONFLICT DO NOTHING;

  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, amount, details)
  SELECT 'duplicate_reference', 'payment', d.id, d.member_id, d.amount,
         jsonb_build_object('method', d.payment_method, 'first_receipt', d.first_id)
  FROM (SELECT p.*, first_value(p.id) OVER w AS first_id, row_number() OVER w AS rn
        FROM public.payments p
        WHERE p.payment_method <> 'cash' AND nullif(btrim(p.transaction_ref), '') IS NOT NULL
        WINDOW w AS (PARTITION BY p.payment_method, btrim(p.transaction_ref) ORDER BY p.paid_at, p.id)) d
  WHERE d.rn > 1
  ON CONFLICT DO NOTHING;

  INSERT INTO public.reconciliation_exceptions (kind, subject_type, subject_id, member_id, details)
  SELECT DISTINCT ON (b.id) 'overlapping_terms', 'membership', b.id, b.member_id, jsonb_build_object('overlaps', a.id)
  FROM public.memberships a JOIN public.memberships b
    ON a.member_id = b.member_id AND a.id <> b.id AND a.status <> 'cancelled' AND b.status <> 'cancelled'
   AND a.start_date <= b.end_date AND b.start_date <= a.end_date
   AND (a.start_date, a.created_at, a.id) < (b.start_date, b.created_at, b.id)
  ON CONFLICT DO NOTHING;

  SELECT count(*) INTO n_exc FROM public.reconciliation_exceptions WHERE state = 'open';

  v_counts := jsonb_build_object('statuses_mapped', n_status, 'schedules_created', n_sched,
                                 'allocations_created', n_alloc, 'open_exceptions', n_exc);
  PERFORM public.write_audit('backfill.applied', 'system', NULL, v_before, v_counts, p_reason, NULL);
  RETURN jsonb_build_object('before', v_before, 'applied', v_counts, 'after', public.m1_reconciliation_report());
END;
$$;

-- --------------------------------------------------------------------
-- 10. ACCESS RULES (data boundary)
-- --------------------------------------------------------------------
-- 10a. Replace "any active account can manage" with a role matrix.
DROP POLICY IF EXISTS "Staff manage members" ON public.members;
DROP POLICY IF EXISTS "Staff manage membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "Staff manage memberships" ON public.memberships;
DROP POLICY IF EXISTS "Staff manage trainers" ON public.trainers;
DROP POLICY IF EXISTS "Staff manage appointments" ON public.appointments;
DROP POLICY IF EXISTS "Staff manage appointment_notifications" ON public.appointment_notifications;
DROP POLICY IF EXISTS "Staff manage enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Staff manage payments" ON public.payments;
DROP POLICY IF EXISTS "Staff manage attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Staff manage member_documents" ON public.member_documents;
DROP POLICY IF EXISTS "Staff manage trainer_attendance" ON public.trainer_attendance;
DROP POLICY IF EXISTS "Authenticated staff can manage all trainers" ON public.trainers;

-- Members: desk roles manage; trainers read members they coach
DROP POLICY IF EXISTS "Desk manage members" ON public.members;
CREATE POLICY "Desk manage members" ON public.members FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());
DROP POLICY IF EXISTS "Trainers read assigned members" ON public.members;
CREATE POLICY "Trainers read assigned members" ON public.members FOR SELECT TO authenticated
  USING (public.my_role() = 'trainer' AND public.is_assigned_member(id));

-- Plans: every active account reads; owner/admin change
DROP POLICY IF EXISTS "Staff read plans" ON public.membership_plans;
CREATE POLICY "Staff read plans" ON public.membership_plans FOR SELECT TO authenticated USING (public.is_gym_staff());
DROP POLICY IF EXISTS "Admins manage plans" ON public.membership_plans;
CREATE POLICY "Admins manage plans" ON public.membership_plans FOR ALL TO authenticated
  USING (public.is_gym_admin()) WITH CHECK (public.is_gym_admin());

-- Memberships: desk reads; changes only through commands. Owner/admin may edit notes-like fields.
DROP POLICY IF EXISTS "Desk read memberships" ON public.memberships;
CREATE POLICY "Desk read memberships" ON public.memberships FOR SELECT TO authenticated USING (public.is_desk_role());
REVOKE INSERT, DELETE, TRUNCATE ON public.memberships FROM authenticated;
REVOKE UPDATE ON public.memberships FROM authenticated;

-- Payments: owner/admin read all; staff read what they took today; no direct writes
DROP POLICY IF EXISTS "Admins read payments" ON public.payments;
CREATE POLICY "Admins read payments" ON public.payments FOR SELECT TO authenticated USING (public.is_gym_admin());
DROP POLICY IF EXISTS "Staff read own receipts today" ON public.payments;
CREATE POLICY "Staff read own receipts today" ON public.payments FOR SELECT TO authenticated
  USING (public.my_role() = 'staff' AND actor_id = auth.uid()
         AND paid_at >= public.business_day_start(public.business_today()));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payments FROM authenticated;

-- Trainers: every active account reads the team list; owner/admin manage; trainers update their own row
DROP POLICY IF EXISTS "Staff read trainers" ON public.trainers;
CREATE POLICY "Staff read trainers" ON public.trainers FOR SELECT TO authenticated USING (public.is_gym_staff());
DROP POLICY IF EXISTS "Admins manage trainers" ON public.trainers;
CREATE POLICY "Admins manage trainers" ON public.trainers FOR ALL TO authenticated
  USING (public.is_gym_admin()) WITH CHECK (public.is_gym_admin());

-- Appointments: desk manage; trainers manage their own
DROP POLICY IF EXISTS "Desk manage appointments" ON public.appointments;
CREATE POLICY "Desk manage appointments" ON public.appointments FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());
DROP POLICY IF EXISTS "Trainers manage own appointments" ON public.appointments;
CREATE POLICY "Trainers manage own appointments" ON public.appointments FOR ALL TO authenticated
  USING (public.my_role() = 'trainer' AND trainer_id = public.my_trainer_id())
  WITH CHECK (public.my_role() = 'trainer' AND trainer_id = public.my_trainer_id());
DROP POLICY IF EXISTS "Staff manage appointment_notifications" ON public.appointment_notifications;
CREATE POLICY "Staff manage appointment_notifications" ON public.appointment_notifications FOR ALL TO authenticated
  USING (public.is_gym_staff()) WITH CHECK (public.is_gym_staff());

-- Enquiries and documents: desk only
DROP POLICY IF EXISTS "Desk manage enquiries" ON public.enquiries;
CREATE POLICY "Desk manage enquiries" ON public.enquiries FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());
DROP POLICY IF EXISTS "Desk manage member_documents" ON public.member_documents;
CREATE POLICY "Desk manage member_documents" ON public.member_documents FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());

-- Attendance: desk manage; trainers read and record visits for members they coach
DROP POLICY IF EXISTS "Desk manage attendance" ON public.attendance_logs;
CREATE POLICY "Desk manage attendance" ON public.attendance_logs FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());
DROP POLICY IF EXISTS "Trainers read assigned attendance" ON public.attendance_logs;
CREATE POLICY "Trainers read assigned attendance" ON public.attendance_logs FOR SELECT TO authenticated
  USING (public.my_role() = 'trainer' AND public.is_assigned_member(member_id));

-- Trainer attendance: desk manage all; trainers see their own
DROP POLICY IF EXISTS "Desk manage trainer_attendance" ON public.trainer_attendance;
CREATE POLICY "Desk manage trainer_attendance" ON public.trainer_attendance FOR ALL TO authenticated
  USING (public.is_desk_role()) WITH CHECK (public.is_desk_role());
DROP POLICY IF EXISTS "Trainers read own trainer_attendance" ON public.trainer_attendance;
CREATE POLICY "Trainers read own trainer_attendance" ON public.trainer_attendance FOR SELECT TO authenticated
  USING (public.my_role() = 'trainer' AND trainer_id = public.my_trainer_id());

-- 10b. New tables: RLS on, nothing for anon, reads through RPCs only
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['instalments', 'payment_allocations', 'receipt_counters', 'command_log', 'communication_preferences',
                           'follow_up_tasks', 'contact_events', 'audit_events', 'reconciliation_exceptions',
                           'trainer_member_assignments']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
GRANT SELECT ON public.audit_events TO authenticated;
DROP POLICY IF EXISTS "Owners read audit" ON public.audit_events;
CREATE POLICY "Owners read audit" ON public.audit_events FOR SELECT TO authenticated USING (public.my_role() = 'owner');
GRANT SELECT ON public.trainer_member_assignments TO authenticated;
DROP POLICY IF EXISTS "Desk read trainer assignments" ON public.trainer_member_assignments;
CREATE POLICY "Desk read trainer assignments" ON public.trainer_member_assignments FOR SELECT TO authenticated
  USING (public.is_desk_role() OR trainer_id = public.my_trainer_id());

-- 10c. Storage: member photos and documents for desk roles only
DROP POLICY IF EXISTS "Staff manage member photos" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage member documents" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage member photos" ON storage.objects;
CREATE POLICY "Staff manage member photos" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'member-photos' AND public.is_desk_role())
  WITH CHECK (bucket_id = 'member-photos' AND public.is_desk_role());
DROP POLICY IF EXISTS "Staff manage member documents" ON storage.objects;
CREATE POLICY "Staff manage member documents" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'member-documents' AND public.is_desk_role())
  WITH CHECK (bucket_id = 'member-documents' AND public.is_desk_role());

-- 10d. Public website: only the safe trainer view, only while the website is on
DROP POLICY IF EXISTS "Public read website trainers" ON public.trainers;
DROP POLICY IF EXISTS "Public website can read public trainers" ON public.trainers;
REVOKE ALL ON public.trainers FROM anon;
CREATE OR REPLACE VIEW public.public_trainers AS
SELECT id, name, specialization, experience_years, tagline AS short_intro, tagline, bio, certifications, expertise,
       profile_photo, display_order
FROM public.trainers
WHERE show_on_website = TRUE AND status = 'active'
  AND EXISTS (SELECT 1 FROM public.gym_settings g WHERE g.is_website_enabled)
ORDER BY display_order ASC, name ASC;
GRANT SELECT ON public.public_trainers TO anon, authenticated;

DROP POLICY IF EXISTS "Public read public membership plans" ON public.membership_plans;
CREATE POLICY "Public read public membership plans" ON public.membership_plans FOR SELECT TO anon
  USING (is_public = true AND status = 'active' AND EXISTS (SELECT 1 FROM public.gym_settings g WHERE g.is_website_enabled));

CREATE TABLE IF NOT EXISTS public.public_enquiry_attempts (
  id BIGSERIAL PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_public_enquiry_attempts ON public.public_enquiry_attempts (phone_e164, created_at DESC);
ALTER TABLE public.public_enquiry_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_enquiry_attempts FROM anon, authenticated;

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
  v_phone TEXT := public.normalize_phone_e164(p_phone);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.gym_settings WHERE is_website_enabled) THEN
    RAISE EXCEPTION 'WEBSITE_DISABLED' USING DETAIL = 'Enquiries are closed right now.';
  END IF;
  IF nullif(btrim(p_name), '') IS NULL OR length(p_name) > 120 THEN
    RAISE EXCEPTION 'NAME_INVALID' USING DETAIL = 'Please enter your name.';
  END IF;
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'PHONE_INVALID' USING DETAIL = 'Please enter a valid phone number.';
  END IF;
  IF p_email IS NOT NULL AND btrim(p_email) <> '' AND p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'EMAIL_INVALID' USING DETAIL = 'Please enter a valid email address.';
  END IF;
  IF length(coalesce(p_message, '')) > 2000 THEN
    RAISE EXCEPTION 'MESSAGE_TOO_LONG' USING DETAIL = 'Please keep the message under 2,000 characters.';
  END IF;
  IF coalesce(p_preferred_contact_method, 'phone') NOT IN ('phone', 'email', 'whatsapp') THEN
    p_preferred_contact_method := 'phone';
  END IF;
  IF (SELECT count(*) FROM public.public_enquiry_attempts
      WHERE phone_e164 = v_phone AND created_at > public.app_now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'RATE_LIMITED' USING DETAIL = 'We already have your enquiry. Please try again later.';
  END IF;
  INSERT INTO public.public_enquiry_attempts (phone_e164, created_at) VALUES (v_phone, public.app_now());

  IF p_interested_plan_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.membership_plans
                   WHERE id = p_interested_plan_id AND is_public = true AND status = 'active') THEN
      RAISE EXCEPTION 'Selected membership plan is invalid or not publicly available.';
    END IF;
  END IF;

  INSERT INTO public.enquiries (name, phone, email, message, interested_plan_id, preferred_contact_method, status)
  VALUES (btrim(p_name), btrim(p_phone), nullif(btrim(p_email), ''), p_message, p_interested_plan_id,
          coalesce(p_preferred_contact_method, 'phone'), 'new')
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object('success', true, 'message', 'Enquiry submitted successfully', 'enquiry_id', v_new_id);
END;
$$;
GRANT EXECUTE ON FUNCTION public.submit_public_enquiry(TEXT, TEXT, TEXT, TEXT, UUID, TEXT) TO anon, authenticated;

-- 10e. Function grants: commands and reads for signed-in accounts (each checks role); nothing for anon
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'assign_or_renew', 'collect_payment', 'apply_unallocated_receipt', 'set_instalment_due_date',
      'confirm_legacy_contract', 'resolve_reconciliation_exception', 'list_dues', 'dues_summary', 'list_renewals',
      'owner_summary', 'collection_series', 'list_receipts', 'list_reconciliation_exceptions', 'member_contracts',
      'member_contact_history', 'member_entitlement', 'operations_summary', 'reminder_preview', 'log_contact', 'set_communication_preference',
      'set_trainer_assignment', 'm1_reconciliation_report', 'm1_apply_backfill', 'url_encode'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', r.sig);
  END LOOP;
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'm1_instalment_balances', 'm1_contract_totals', 'm1_post_payment', 'm1_bucket_rank', 'm1_dues_summary',
      'm1_renewal_rows', 'm1_require_operator', 'm1_template', 'm1_render', 'write_audit', 'check_payment_allocation'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
