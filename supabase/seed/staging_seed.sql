-- ====================================================================
-- GymOS staging seed: synthetic Indian gym data for a TEST project only
-- ====================================================================
-- Never run this on a database with real members. It refuses to run if
-- the members table already has rows that it did not create.
--
-- Prerequisites: schema.sql + 20261213_m1_collections.sql applied, and
-- staff accounts already created in auth.users (their profiles exist).
--
-- Usage (each call is short, so it fits hosted SQL time limits):
--   1. run this file (creates schema staging_seed and its functions)
--   2. SELECT staging_seed.setup(owner, admin, ARRAY[staff...], ARRAY[trainer users...]);
--   3. SELECT staging_seed.members_batch(1, 50); ... (51,100) ... up to 250
--   4. SELECT staging_seed.finish();
--   5. DROP SCHEMA staging_seed CASCADE;
--
-- Money goes through the real M1 commands (assign_or_renew, collect_payment)
-- with a back-dated clock, so receipts, instalments and balances are exactly
-- what the app would have produced. All names and phone numbers are made up.
-- ====================================================================

CREATE SCHEMA IF NOT EXISTS staging_seed;

CREATE TABLE IF NOT EXISTS staging_seed.cfg (k TEXT PRIMARY KEY, v TEXT NOT NULL);

CREATE OR REPLACE FUNCTION staging_seed.get(p TEXT) RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT v FROM staging_seed.cfg WHERE k = p
$$;

-- Deterministic pseudo-random number in [0,1) from a text key
CREATE OR REPLACE FUNCTION staging_seed.rnd(p_key TEXT) RETURNS DOUBLE PRECISION LANGUAGE sql IMMUTABLE AS $$
  SELECT ('x' || substr(md5(p_key), 1, 8))::bit(32)::bigint / 4294967296.0
$$;

CREATE OR REPLACE FUNCTION staging_seed.pick(p_arr TEXT[], p_key TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT p_arr[1 + floor(staging_seed.rnd(p_key) * array_length(p_arr, 1))::int]
$$;

-- Act as a staff user at a given IST moment
CREATE OR REPLACE FUNCTION staging_seed.act(p_user UUID, p_at TIMESTAMPTZ) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', p_user::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  PERFORM set_config('app.fixed_now', p_at::text, true);
END;
$$;

CREATE OR REPLACE FUNCTION staging_seed.at_ist(p_day DATE, p_hour DOUBLE PRECISION) RETURNS TIMESTAMPTZ LANGUAGE sql IMMUTABLE AS $$
  SELECT (p_day::timestamp + make_interval(secs => round(p_hour * 3600)::int)) AT TIME ZONE 'Asia/Kolkata'
$$;

CREATE OR REPLACE FUNCTION staging_seed.today() RETURNS DATE LANGUAGE sql STABLE AS $$
  SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date
$$;

CREATE OR REPLACE FUNCTION staging_seed.method(p_key TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN r < 0.55 THEN 'upi' WHEN r < 0.88 THEN 'cash' WHEN r < 0.96 THEN 'card' ELSE 'bank_transfer' END
  FROM (SELECT staging_seed.rnd(p_key) AS r) x
$$;

-- --------------------------------------------------------------------
-- 1. Gym, plans, staff roles, trainers, enquiries
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION staging_seed.setup(p_owner UUID, p_admin UUID, p_staff UUID[], p_trainer_users UUID[])
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_today DATE := staging_seed.today();
  v_tnames TEXT[] := ARRAY['Sourav Ghosh', 'Riya Sen', 'Aniket Chakraborty', 'Moumita Das', 'Rahul Singh',
                           'Payel Mukherjee', 'Imran Khan', 'Debjani Roy', 'Vikram Sharma', 'Tanmoy Paul'];
  v_spec TEXT[] := ARRAY['Strength and conditioning', 'Yoga and mobility', 'Fat loss', 'Functional training', 'Powerlifting',
                         'Zumba and dance fitness', 'Bodybuilding', 'Pilates', 'CrossFit style training', 'Senior fitness'];
  i INT;
  v_trainer UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM public.members) THEN
    RAISE EXCEPTION 'This database already has members. The staging seed only runs on an empty test project.';
  END IF;

  DELETE FROM staging_seed.cfg;
  INSERT INTO staging_seed.cfg VALUES ('owner', p_owner), ('admin', p_admin);
  FOR i IN 1 .. array_length(p_staff, 1) LOOP
    INSERT INTO staging_seed.cfg VALUES ('staff' || i, p_staff[i]);
  END LOOP;
  INSERT INTO staging_seed.cfg VALUES ('staff_count', array_length(p_staff, 1));

  UPDATE public.profiles SET role = 'owner', is_active = true WHERE id = p_owner;
  UPDATE public.profiles SET role = 'admin', is_active = true WHERE id = p_admin;
  UPDATE public.profiles SET role = 'staff', is_active = true WHERE id = ANY (p_staff);
  UPDATE public.profiles SET role = 'trainer', is_active = true WHERE id = ANY (p_trainer_users);

  UPDATE public.gym_settings SET name = 'Pulse Fitness Studio', phone = '+91 33 4000 1234',
    email = 'hello@pulsefitness.example', address = 'Sector V, Salt Lake, Kolkata 700091',
    opening_hours = 'Mon–Sat 6:00 AM – 10:00 PM, Sun 7:00 AM – 12:00 PM';
  INSERT INTO public.gym_settings (name, phone, address)
    SELECT 'Pulse Fitness Studio', '+91 33 4000 1234', 'Sector V, Salt Lake, Kolkata 700091'
    WHERE NOT EXISTS (SELECT 1 FROM public.gym_settings);

  INSERT INTO public.membership_plans (id, name, price, duration_days, description, is_public, display_order, status) VALUES
    ('a0000000-0000-4000-8000-000000000001', 'Monthly', 1500, 30, 'Full gym access for 30 days', true, 1, 'active'),
    ('a0000000-0000-4000-8000-000000000002', 'Quarterly', 4000, 90, 'Full gym access for 90 days', true, 2, 'active'),
    ('a0000000-0000-4000-8000-000000000003', 'Half-yearly', 7500, 180, 'Full gym access for 180 days', true, 3, 'active'),
    ('a0000000-0000-4000-8000-000000000004', 'Annual', 13000, 365, 'Full gym access for a year', true, 4, 'active'),
    ('a0000000-0000-4000-8000-000000000005', 'Student Monthly', 1200, 30, 'With a valid college ID', true, 5, 'active'),
    ('a0000000-0000-4000-8000-000000000006', 'Personal Training Monthly', 5000, 30, 'Gym access and 12 trainer sessions', true, 6, 'active')
  ON CONFLICT (id) DO NOTHING;

  FOR i IN 1 .. 10 LOOP
    v_trainer := ('b0000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid;
    INSERT INTO public.trainers (id, user_id, name, phone, email, gender, specialization, experience_years, joining_date,
                                 availability, show_on_website, display_order, status, bio)
    VALUES (v_trainer, CASE WHEN i <= coalesce(array_length(p_trainer_users, 1), 0) THEN p_trainer_users[i] END,
            v_tnames[i], '+91 70000 1' || lpad(i::text, 4, '0'),
            lower(replace(v_tnames[i], ' ', '.')) || '@pulsefitness.example',
            CASE WHEN i IN (2, 4, 6, 8) THEN 'female' ELSE 'male' END, v_spec[i], 2 + (i * 7) % 11,
            v_today - (200 + i * 40), CASE WHEN i % 2 = 0 THEN 'Mornings 6–11 AM' ELSE 'Evenings 4–9 PM' END,
            i <> 10, i, CASE WHEN i = 10 THEN 'inactive' ELSE 'active' END, 'Certified coach at Pulse Fitness Studio.');
    INSERT INTO staging_seed.cfg VALUES ('trainer' || i, v_trainer);
  END LOOP;

  RETURN jsonb_build_object('plans', 6, 'trainers', 10);
END;
$$;

-- --------------------------------------------------------------------
-- 2. Members with 12 months of terms, payments and visits
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION staging_seed.member_name(i INT) RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS $$
  WITH f AS (SELECT ARRAY[
    'Arnab','Sayan','Subhajit','Anirban','Koustav','Pritam','Arijit','Soumya','Dipanjan','Ritam','Rajdeep','Avik',
    'Sagnik','Kunal','Abhishek','Rohit','Aman','Karan','Vikram','Farhan','Imran','Sourav','Tathagata','Debayan',
    'Rahul','Aditya','Siddharth','Nilanjan','Shubham','Saptarshi'] AS m,
    ARRAY['Riya','Priyanka','Debjani','Ananya','Moumita','Ishita','Sneha','Ankita','Payel','Sudipta','Shreya','Tania',
    'Madhurima','Aditi','Swati','Nandini','Trisha','Neha','Pooja','Simran','Ayesha','Zoya','Rupsa','Sohini',
    'Arpita','Poulami','Srijita','Megha','Kriti','Oindrila'] AS w,
    ARRAY['Banerjee','Chatterjee','Mukherjee','Ganguly','Bose','Ghosh','Das','Dey','Sen','Roy','Saha','Paul','Mondal',
    'Sarkar','Bhattacharya','Chakraborty','Dutta','Majumdar','Biswas','Sharma','Gupta','Agarwal','Singh','Khan',
    'Ahmed','Jha','Verma','Pal','Nandi','Kar'] AS s)
  SELECT ARRAY[
    CASE WHEN staging_seed.rnd('g' || i) < 0.58 THEN m[1 + (i * 7) % 30] ELSE w[1 + (i * 11) % 30] END
      || ' ' || s[1 + (i * 13 + i / 30) % 30],
    CASE WHEN staging_seed.rnd('g' || i) < 0.58 THEN 'male' ELSE 'female' END]
  FROM f
$$;

CREATE OR REPLACE FUNCTION staging_seed.open_instalments(p_ms UUID)
RETURNS TABLE (id UUID, due_date DATE, remaining NUMERIC) LANGUAGE sql STABLE AS $$
  SELECT i.id, i.due_date, i.amount - coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.instalment_id = i.id), 0)
  FROM public.instalments i
  WHERE i.membership_id = p_ms AND i.state = 'active'
    AND i.amount - coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.instalment_id = i.id), 0) > 0
  ORDER BY i.due_date, i.ordinal
$$;

CREATE OR REPLACE FUNCTION staging_seed.members_batch(p_from INT, p_to INT)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_today DATE := staging_seed.today();
  v_owner UUID := staging_seed.get('owner')::uuid;
  v_nstaff INT := staging_seed.get('staff_count')::int;
  v_plans UUID[] := ARRAY['a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
                          'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004',
                          'a0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000006']::uuid[];
  i INT;
  k TEXT;
  v_member UUID;
  v_name TEXT[];
  v_join DATE;
  v_start DATE;
  v_plan_ix INT;
  v_plan public.membership_plans%ROWTYPE;
  v_total NUMERIC;
  v_sched JSONB;
  v_first NUMERIC;
  v_res JSONB;
  v_ms UUID;
  v_prev UUID;
  v_prev_end DATE;
  v_end DATE;
  v_term INT;
  v_desk UUID;
  v_inst RECORD;
  v_pay_day DATE;
  v_r DOUBLE PRECISION;
  v_style TEXT;
  v_terms INT := 0;
  v_pays INT := 0;
  v_visits INT := 0;
  d DATE;
  v_hour DOUBLE PRECISION;
  v_lang TEXT;
  v_stop BOOLEAN;
BEGIN
  FOR i IN p_from .. p_to LOOP
    k := 'm' || i;
    v_member := ('c0000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
    v_name := staging_seed.member_name(i);
    -- Join dates spread over the last 12 months, with a group joining recently
    v_join := v_today - CASE WHEN i % 9 = 0 THEN 3 + (i % 25) ELSE 30 + floor(staging_seed.rnd(k || 'join') * 335)::int END;
    -- Member style decides the story: loyal renewer, lapsed, instalment payer, late payer
    v_r := staging_seed.rnd(k || 'style');
    v_style := CASE WHEN v_r < 0.45 THEN 'loyal' WHEN v_r < 0.65 THEN 'lapsed' WHEN v_r < 0.85 THEN 'instalments'
                    ELSE 'late' END;

    INSERT INTO public.members (id, member_code, full_name, email, phone, gender, dob, emergency_contact, status, joined_date,
                                created_at, updated_at)
    VALUES (v_member, 'PF-' || lpad(i::text, 4, '0'), v_name[1],
            CASE WHEN i % 3 = 0 THEN NULL ELSE lower(replace(v_name[1], ' ', '.')) || i || '@mail.example' END,
            '+91 9' || lpad(((i * 7919) % 1000)::text, 3, '0') || '0 ' || lpad(((i * 104729) % 100000)::text, 5, '0'),
            v_name[2], v_today - (18 * 365 + floor(staging_seed.rnd(k || 'age') * 9000)::int),
            CASE WHEN i % 4 = 0 THEN NULL ELSE '+91 8' || lpad(((i * 31) % 10000)::text, 4, '0') || ' ' || lpad(((i * 977) % 100000)::text, 5, '0') END,
            'active', v_join, staging_seed.at_ist(v_join, 10), staging_seed.at_ist(v_join, 10));

    -- Terms
    v_start := v_join;
    v_prev := NULL;
    v_term := 0;
    v_stop := false;
    WHILE NOT v_stop AND v_start <= v_today + 7 LOOP
      v_term := v_term + 1;
      v_r := staging_seed.rnd(k || 'plan' || v_term);
      v_plan_ix := CASE WHEN i % 23 = 0 AND v_term = 1 THEN 4
                        WHEN v_r < 0.45 THEN 1 WHEN v_r < 0.70 THEN 2 WHEN v_r < 0.80 THEN 3 WHEN v_r < 0.84 THEN 4
                        WHEN v_r < 0.94 THEN 5 ELSE 6 END;
      SELECT * INTO v_plan FROM public.membership_plans WHERE id = v_plans[v_plan_ix];
      v_total := v_plan.price;
      -- A few owner-approved discounts and two complimentary terms
      IF i IN (17, 171) AND v_term = 1 THEN v_total := 0;
      ELSIF staging_seed.rnd(k || 'disc' || v_term) < 0.08 THEN v_total := round(v_plan.price * 0.9);
      END IF;

      -- Instalment plan for some members and the long plans
      IF v_total > 0 AND (v_style = 'instalments' OR v_plan_ix IN (3, 4)) THEN
        v_sched := jsonb_build_array(
          jsonb_build_object('due_date', v_start, 'amount', round(v_total / 2)),
          jsonb_build_object('due_date', v_start + CASE WHEN v_plan_ix IN (3, 4) THEN 45 ELSE 15 END, 'amount', v_total - round(v_total / 2)));
      ELSE
        v_sched := NULL;
      END IF;

      -- First payment at the desk on the start day
      v_r := staging_seed.rnd(k || 'first' || v_term);
      v_first := CASE
        WHEN v_total = 0 THEN 0
        WHEN v_sched IS NOT NULL THEN (v_sched -> 0 ->> 'amount')::numeric
        WHEN v_style = 'late' AND v_r < 0.6 THEN round(v_total * 0.4 / 100) * 100
        WHEN v_r < 0.06 THEN 0
        ELSE v_total END;
      IF v_start > v_today THEN v_first := 0; END IF;

      v_desk := staging_seed.get('staff' || (1 + (i + v_term) % v_nstaff))::uuid;
      v_hour := CASE WHEN staging_seed.rnd(k || 'h' || v_term) < 0.5 THEN 7 + staging_seed.rnd(k || 'hh' || v_term) * 4
                     ELSE 17 + staging_seed.rnd(k || 'hh' || v_term) * 4 END;
      -- Early renewals are taken a few days before the old term ends
      PERFORM staging_seed.act(CASE WHEN v_total < v_plan.price THEN v_owner ELSE v_desk END,
        staging_seed.at_ist(least(CASE WHEN v_prev IS NOT NULL AND v_prev_end >= v_start - 1 THEN v_prev_end - (i % 5) ELSE v_start END, v_today), v_hour));
      v_res := public.assign_or_renew('seed-' || k || '-t' || v_term, v_member, v_plan.id, v_prev,
        v_start, NULL, v_total, v_sched,
        CASE WHEN v_first > 0 THEN jsonb_build_object('amount', v_first, 'method', staging_seed.method(k || 'pm' || v_term),
          'reference', CASE WHEN staging_seed.method(k || 'pm' || v_term) = 'upi' THEN 'UPI' || lpad((i * 1000 + v_term)::text, 10, '0') END) END,
        NULL);
      v_ms := (v_res ->> 'membership_id')::uuid;
      v_end := (v_res ->> 'end_date')::date;
      v_terms := v_terms + 1;
      IF v_first > 0 THEN v_pays := v_pays + 1; END IF;

      -- Later instalments and balances: most are paid a few days after they fall due,
      -- late payers leave some overdue, the newest dues stay open
      FOR v_inst IN SELECT * FROM staging_seed.open_instalments(v_ms) LOOP
        v_pay_day := v_inst.due_date + floor(staging_seed.rnd(k || 'delay' || v_inst.id) *
                       CASE WHEN v_style = 'late' THEN 25 ELSE 6 END)::int;
        IF v_pay_day >= v_today THEN CONTINUE; END IF;
        IF v_style = 'late' AND staging_seed.rnd(k || 'skip' || v_inst.id) < 0.35 THEN CONTINUE; END IF;
        IF v_inst.due_date > v_today - 3 AND staging_seed.rnd(k || 'fresh' || v_inst.id) < 0.5 THEN CONTINUE; END IF;
        PERFORM staging_seed.act(staging_seed.get('staff' || (1 + (i + v_term + 1) % v_nstaff))::uuid,
          staging_seed.at_ist(v_pay_day, 8 + staging_seed.rnd(k || 'ph' || v_inst.id) * 12));
        -- Some pay in two parts
        IF staging_seed.rnd(k || 'split' || v_inst.id) < 0.25 AND v_inst.remaining >= 1000 THEN
          PERFORM public.collect_payment('seed-' || k || '-p' || v_inst.id || 'a', v_ms, round(v_inst.remaining * 0.6 / 100) * 100,
            staging_seed.method(k || 'pm' || v_inst.id), NULL, NULL, NULL, NULL, false, NULL);
          v_pays := v_pays + 1;
          IF v_pay_day + 7 < v_today AND staging_seed.rnd(k || 'rest' || v_inst.id) < 0.8 THEN
            PERFORM staging_seed.act(v_desk, staging_seed.at_ist(v_pay_day + 7, 18.5));
            PERFORM public.collect_payment('seed-' || k || '-p' || v_inst.id || 'b', v_ms,
              (SELECT o.remaining FROM staging_seed.open_instalments(v_ms) o WHERE o.id = v_inst.id),
              'cash', NULL, NULL, NULL, NULL, false, NULL);
            v_pays := v_pays + 1;
          END IF;
        ELSE
          PERFORM public.collect_payment('seed-' || k || '-p' || v_inst.id, v_ms, v_inst.remaining,
            staging_seed.method(k || 'pm' || v_inst.id), NULL, NULL,
            CASE WHEN staging_seed.method(k || 'pm' || v_inst.id) = 'upi' THEN 'UPI' || substr(md5(v_inst.id::text), 1, 10) END,
            NULL, false, NULL);
          v_pays := v_pays + 1;
        END IF;
      END LOOP;

      -- Visits while the term is running (none in the future)
      d := greatest(v_start, v_join);
      WHILE d <= least(v_end, v_today) LOOP
        v_r := (CASE WHEN extract(isodow FROM d) = 7 THEN 0.08 WHEN v_style = 'loyal' THEN 0.55 ELSE 0.38 END);
        IF staging_seed.rnd(k || 'v' || d) < v_r THEN
          v_hour := CASE WHEN (i % 3) = 0 THEN 6 + staging_seed.rnd(k || 'vh' || d) * 4 ELSE 16.5 + staging_seed.rnd(k || 'vh' || d) * 4.5 END;
          IF d < v_today OR staging_seed.at_ist(d, v_hour) < now() THEN
            INSERT INTO public.attendance_logs (member_id, membership_id, check_in_time, check_out_time, access_method, recorded_by,
                                                created_at, updated_at)
            VALUES (v_member, v_ms, staging_seed.at_ist(d, v_hour),
                    CASE WHEN d = v_today AND staging_seed.at_ist(d, v_hour + 1.2) > now() THEN NULL
                         ELSE staging_seed.at_ist(d, v_hour + 0.8 + staging_seed.rnd(k || 'vd' || d) * 0.9) END,
                    CASE WHEN staging_seed.rnd(k || 'vm' || d) < 0.7 THEN 'qr' ELSE 'manual' END, 'Front desk',
                    staging_seed.at_ist(d, v_hour), staging_seed.at_ist(d, v_hour));
            v_visits := v_visits + 1;
          END IF;
        END IF;
        d := d + 1;
      END LOOP;

      -- Next term: loyal members renew (often early), lapsed ones leave after a term or two,
      -- some come back after a break
      v_prev := v_ms;
      v_prev_end := v_end;
      v_r := staging_seed.rnd(k || 'next' || v_term);
      IF v_end >= v_today + 7 THEN
        v_stop := true;                                   -- current term runs past next week
      ELSIF v_end >= v_today THEN
        -- Ending within a week: about a third already renewed (upcoming term), the rest are follow-ups
        IF v_r < 0.35 THEN v_start := v_end + 1; ELSE v_stop := true; END IF;
      ELSIF v_style = 'lapsed' AND v_term >= 1 + (i % 2) THEN
        v_stop := true;
      ELSIF v_r < 0.75 THEN
        v_start := v_end + 1;                             -- renewed on time
      ELSIF v_r < 0.9 THEN
        v_start := v_end + 5 + floor(staging_seed.rnd(k || 'gap' || v_term) * 40)::int;   -- came back after a break
      ELSE
        v_stop := true;
      END IF;
    END LOOP;

    -- Members who stopped coming over two months ago are marked inactive
    IF v_prev_end < v_today - 60 THEN
      UPDATE public.members SET status = 'inactive' WHERE id = v_member;
    END IF;

    -- Reminder consent for most members, in the language they asked for
    IF staging_seed.rnd(k || 'consent') < 0.7 THEN
      v_lang := CASE WHEN staging_seed.rnd(k || 'lang') < 0.55 THEN 'bn' WHEN staging_seed.rnd(k || 'lang') < 0.85 THEN 'en' ELSE 'hi' END;
      PERFORM staging_seed.act(v_desk, staging_seed.at_ist(v_join, 11));
      PERFORM public.set_communication_preference(v_member, 'dues', v_lang, 'whatsapp', i % 12 <> 0, 'Asked at the desk when joining');
      PERFORM public.set_communication_preference(v_member, 'renewal', v_lang, 'whatsapp', i % 12 <> 0, 'Asked at the desk when joining');
    END IF;
  END LOOP;
  RETURN jsonb_build_object('members', p_to - p_from + 1, 'terms', v_terms, 'payments', v_pays, 'visits', v_visits);
END;
$$;

-- --------------------------------------------------------------------
-- 3. Trainers' days, assignments, appointments, enquiries, follow-ups
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION staging_seed.finish() RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_today DATE := staging_seed.today();
  v_owner UUID := staging_seed.get('owner')::uuid;
  v_desk UUID := staging_seed.get('staff1')::uuid;
  t INT;
  v_tr UUID;
  d DATE;
  n INT := 0;
  v_appts INT := 0;
  v_m UUID;
  v_slot INT;
  v_hour INT;
  r RECORD;
  v_enq INT := 0;
  v_names TEXT[] := ARRAY['Aritra Basu', 'Sharmistha Ghosh', 'Ujjwal Prasad', 'Rimjhim Saha', 'Faizan Ali', 'Kaberi Sen',
    'Joydeep Halder', 'Mitali Sarkar', 'Rohan Mehta', 'Bidisha Pal', 'Sandeep Yadav', 'Tiyasha Roy', 'Nikhil Agarwal',
    'Antara Dutta', 'Prosenjit Mondal', 'Sreemoyee Das', 'Gaurav Tiwari', 'Rituparna Bose', 'Asif Iqbal', 'Laboni Kar'];
  v_msgs TEXT[] := ARRAY['What are the monthly charges?', 'Do you have a ladies batch in the morning?',
    'Is personal training available on weekends?', 'Looking for a weight loss programme.', 'Student discount available?',
    'Can I take a trial session first?', 'What time do you open on Sundays?', 'Interested in the annual plan.',
    'Do you have a dietitian?', 'Need help with knee rehab exercises.'];
  v_status TEXT[] := ARRAY['new', 'contacted', 'followup', 'converted', 'closed'];
  v_inst RECORD;
BEGIN
  -- Trainer check-ins on working days over the last year
  FOR t IN 1 .. 10 LOOP
    v_tr := staging_seed.get('trainer' || t)::uuid;
    d := v_today - 330;
    WHILE d <= v_today LOOP
      IF extract(isodow FROM d) <> 7 AND staging_seed.rnd('ta' || t || d) < 0.9 AND (t <> 10 OR d > v_today - 120) THEN
        INSERT INTO public.trainer_attendance (trainer_id, attendance_date, check_in_time, check_out_time, duration,
                                               attendance_method, status, recorded_by)
        VALUES (v_tr, d, staging_seed.at_ist(d, CASE WHEN t % 2 = 0 THEN 5.75 ELSE 15.75 END),
                CASE WHEN d = v_today THEN NULL ELSE staging_seed.at_ist(d, CASE WHEN t % 2 = 0 THEN 11.1 ELSE 21.1 END) END,
                CASE WHEN d = v_today THEN NULL ELSE 321 END, CASE WHEN t % 3 = 0 THEN 'QR' ELSE 'manual' END,
                CASE WHEN d = v_today THEN 'inside' ELSE 'completed' END, 'Front desk');
        n := n + 1;
      END IF;
      d := d + 1;
    END LOOP;
  END LOOP;

  -- Trainer assignments (owner) for personal-training members and a spread of others
  PERFORM staging_seed.act(v_owner, now());
  FOR r IN SELECT m.id, row_number() OVER (ORDER BY m.member_code) AS rn FROM public.members m WHERE m.status = 'active' LOOP
    IF r.rn % 4 = 0 THEN
      PERFORM public.set_trainer_assignment(staging_seed.get('trainer' || (1 + (r.rn / 4) % 10))::uuid, r.id, true);
    END IF;
  END LOOP;

  -- Appointments: past (completed, no-show, cancelled) and the next two weeks (scheduled)
  FOR r IN SELECT a.trainer_id, a.member_id, row_number() OVER () AS rn FROM public.trainer_member_assignments a WHERE a.ended_at IS NULL LOOP
    FOR v_slot IN 0 .. 6 LOOP
      d := v_today - 60 + v_slot * 11 + (r.rn % 7)::int;
      IF extract(isodow FROM d) = 7 THEN d := d + 1; END IF;
      v_hour := CASE WHEN (r.rn % 2) = 0 THEN 7 + (v_slot % 3) ELSE 17 + (v_slot % 3) END;
      BEGIN
        INSERT INTO public.appointments (member_id, trainer_id, appointment_date, start_time, end_time, type, status, created_by)
        VALUES (r.member_id, r.trainer_id, d, make_time(v_hour, (r.rn % 2)::int * 30, 0), make_time(v_hour + 1, (r.rn % 2)::int * 30, 0),
                (ARRAY['personal_training', 'personal_training', 'consultation', 'diet_review'])[1 + (v_slot + r.rn::int) % 4],
                CASE WHEN d > v_today THEN 'scheduled'
                     WHEN d = v_today THEN 'scheduled'
                     WHEN staging_seed.rnd('ap' || r.rn || v_slot) < 0.8 THEN 'completed'
                     WHEN staging_seed.rnd('ap' || r.rn || v_slot) < 0.9 THEN 'no_show' ELSE 'cancelled' END,
                'Front desk');
        v_appts := v_appts + 1;
      EXCEPTION WHEN OTHERS THEN NULL;   -- skip a slot that clashes with another booking
      END;
    END LOOP;
  END LOOP;

  -- 100 enquiries over the last three months
  FOR t IN 1 .. 100 LOOP
    d := v_today - floor(staging_seed.rnd('enq' || t) * 90)::int;
    INSERT INTO public.enquiries (name, phone, email, message, interested_plan_id, preferred_contact_method, status, notes,
                                  created_at, updated_at)
    VALUES (v_names[1 + (t - 1) % 20] || CASE WHEN t > 20 THEN ' ' || chr(65 + (t / 20)) || '.' ELSE '' END,
            '+91 6' || lpad(((t * 7349) % 10000)::text, 4, '0') || ' ' || lpad(((t * 15731) % 100000)::text, 5, '0'),
            CASE WHEN t % 2 = 0 THEN 'lead' || t || '@mail.example' END,
            v_msgs[1 + t % 10],
            ('a0000000-0000-4000-8000-00000000000' || (1 + t % 6))::uuid,
            (ARRAY['phone', 'whatsapp', 'whatsapp', 'email'])[1 + t % 4],
            CASE WHEN d > v_today - 3 THEN 'new' ELSE v_status[1 + floor(staging_seed.rnd('es' || t) * 5)::int] END,
            CASE WHEN t % 5 = 0 THEN 'Called once, asked to visit on Saturday.' END,
            staging_seed.at_ist(d, 9 + staging_seed.rnd('eh' || t) * 11), staging_seed.at_ist(d, 9 + staging_seed.rnd('eh' || t) * 11));
    v_enq := v_enq + 1;
  END LOOP;

  -- Follow-up history on some overdue dues: promises, a snooze and a wrong number
  t := 0;
  FOR v_inst IN
    SELECT i.id, i.member_id, row_number() OVER (ORDER BY i.due_date) AS rn
    FROM public.instalments i
    WHERE i.due_date < v_today - 2
      AND i.amount > coalesce((SELECT sum(a.amount) FROM public.payment_allocations a WHERE a.instalment_id = i.id), 0)
    LIMIT 12
  LOOP
    t := t + 1;
    PERFORM staging_seed.act(v_desk, staging_seed.at_ist(v_today - 1, 12));
    BEGIN
      IF t <= 4 THEN
        PERFORM public.log_contact('seed-fu-' || v_inst.id, 'dues', v_inst.id, 'promised', 'call', 'Will pay at the weekend',
          v_today + 2 + t, NULL, NULL);
      ELSIF t <= 6 THEN
        PERFORM public.log_contact('seed-fu-' || v_inst.id, 'dues', v_inst.id, 'snoozed', 'call', 'Travelling this week',
          NULL, staging_seed.at_ist(v_today + 3, 10), NULL);
      ELSIF t = 7 THEN
        PERFORM public.log_contact('seed-fu-' || v_inst.id, 'dues', v_inst.id, 'wrong_number', 'call', 'Number belongs to someone else');
      ELSIF t <= 9 THEN
        PERFORM public.log_contact('seed-fu-' || v_inst.id, 'dues', v_inst.id, 'contacted_manually', 'call', 'Spoke at the desk');
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'follow-up % skipped: %', t, SQLERRM;
    END;
  END LOOP;

  PERFORM set_config('app.fixed_now', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  RETURN jsonb_build_object('trainer_days', n, 'appointments', v_appts, 'enquiries', v_enq);
END;
$$;
