-- Synthetic fixtures: no real people, phones or credentials.
-- Users: first insert becomes the owner through the app's own trigger.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('owner',    '00000000-0000-4000-8000-000000000001'::uuid, 'owner@example.test',    'Test Owner',    'owner',   true),
      ('admin',    '00000000-0000-4000-8000-000000000002'::uuid, 'admin@example.test',    'Test Admin',    'admin',   true),
      ('desk',     '00000000-0000-4000-8000-000000000003'::uuid, 'desk@example.test',     'Test Desk',     'staff',   true),
      ('desk2',    '00000000-0000-4000-8000-000000000004'::uuid, 'desk2@example.test',    'Test Desk Two', 'staff',   true),
      ('trainer',  '00000000-0000-4000-8000-000000000005'::uuid, 'trainer@example.test',  'Test Trainer',  'trainer', true),
      ('inactive', '00000000-0000-4000-8000-000000000006'::uuid, 'inactive@example.test', 'Test Inactive', 'staff',   false)
    ) AS v(name, id, email, full_name, role, active)
  LOOP
    INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (r.id, r.email, jsonb_build_object('full_name', r.full_name));
    UPDATE public.profiles SET role = r.role, is_active = r.active WHERE id = r.id;
    INSERT INTO t.users VALUES (r.name, r.id);
  END LOOP;
END $$;

UPDATE public.gym_settings SET name = 'Test Fitness Studio', phone = '+91 90000 00000', address = 'Test Street';
INSERT INTO public.gym_settings (name) SELECT 'Test Fitness Studio' WHERE NOT EXISTS (SELECT 1 FROM public.gym_settings);

INSERT INTO public.membership_plans (id, name, price, duration_days, status) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Quarterly Test', 3000, 90, 'active'),
  ('10000000-0000-4000-8000-000000000002', 'Monthly Test', 2000, 30, 'active'),
  ('10000000-0000-4000-8000-000000000003', 'Standard Test', 2500, 30, 'active'),
  ('10000000-0000-4000-8000-000000000004', 'Short Test', 800, 30, 'active');

INSERT INTO public.trainers (id, user_id, name, phone, email, show_on_website, status) VALUES
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'Test Trainer', '9000000099', 'trainer@example.test', true, 'active');

-- Members: valid Indian mobiles are synthetic (98000 000xx)
INSERT INTO public.members (id, member_code, full_name, phone, status) VALUES
  ('30000000-0000-4000-8000-000000000001', 'T-001', 'Asha Test', '9800000001', 'active'),
  ('30000000-0000-4000-8000-000000000002', 'T-002', 'Bikash Test', '9800000002', 'active'),
  ('30000000-0000-4000-8000-000000000003', 'T-003', 'Chandra Test', '9800000003', 'active'),
  ('30000000-0000-4000-8000-000000000004', 'T-004', 'Dipa Test', '9800000004', 'active'),
  ('30000000-0000-4000-8000-000000000005', 'T-005', 'Esha Test', '9800000005', 'active'),
  ('30000000-0000-4000-8000-000000000006', 'T-006', 'Farhan Test', ' ', 'active'),
  ('30000000-0000-4000-8000-000000000007', 'T-007', 'Gita Test', '12345', 'active'),
  ('30000000-0000-4000-8000-000000000008', 'T-008', 'Hari Test', '9800000008', 'active'),
  ('30000000-0000-4000-8000-000000000009', 'T-009', 'Indu Test', '9800000009', 'active');

-- Trainer coaches Asha only
INSERT INTO public.trainer_member_assignments (trainer_id, member_id)
VALUES ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001');
