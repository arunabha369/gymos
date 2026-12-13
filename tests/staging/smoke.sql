-- Staging smoke test for M1 (run on gymos-staging only, never on a customer database).
-- Checks the role matrix, reminder previews in en/bn/hi and partial-payment maths.
-- Every write is rolled back, so the staging data is left unchanged.
-- Usage: run the whole file in one session; it ends by selecting the results.
CREATE TEMP TABLE smoke(n serial, test text, result text);
DO $$
DECLARE
  u_owner uuid := 'e0000000-0000-4000-8000-000000000001';
  u_admin uuid := 'e0000000-0000-4000-8000-000000000002';
  u_staff uuid := 'e0000000-0000-4000-8000-000000000003';
  u_tr    uuid := 'e0000000-0000-4000-8000-000000000008';
  inst uuid; ms uuid;
  before_rem numeric; after_rem numeric; pay jsonb;
  who text; fn text;
BEGIN
  SELECT b.instalment_id, b.membership_id INTO inst, ms
    FROM public.m1_instalment_balances(current_date) b WHERE b.remaining > 1000 ORDER BY b.instalment_id LIMIT 1;
  FOREACH who IN ARRAY ARRAY['owner','admin','staff','trainer'] LOOP
    PERFORM set_config('request.jwt.claim.sub', (CASE who WHEN 'owner' THEN u_owner WHEN 'admin' THEN u_admin WHEN 'staff' THEN u_staff ELSE u_tr END)::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', current_setting('request.jwt.claim.sub'), 'role', 'authenticated')::text, true);
    FOREACH fn IN ARRAY ARRAY['owner_summary','list_dues','reminder_preview','collect_payment','operations_summary'] LOOP
      BEGIN
        IF fn = 'owner_summary' THEN PERFORM public.owner_summary(current_date - 30, current_date);
        ELSIF fn = 'list_dues' THEN PERFORM public.list_dues(current_date, 'overdue', NULL, 5, NULL, NULL);
        ELSIF fn = 'reminder_preview' THEN PERFORM public.reminder_preview('dues', inst, 'en');
        ELSIF fn = 'operations_summary' THEN PERFORM public.operations_summary();
        ELSE
          BEGIN
            PERFORM public.collect_payment('smoke-perm-' || who, ms, 1, 'cash', inst, now(), NULL, NULL, false, 'smoke');
            RAISE EXCEPTION 'SMOKE_ROLLBACK';
          EXCEPTION WHEN others THEN
            IF sqlerrm = 'SMOKE_ROLLBACK' THEN RAISE EXCEPTION 'ALLOWED_ROLLED_BACK'; ELSE RAISE; END IF;
          END;
        END IF;
        INSERT INTO smoke(test, result) VALUES (who || ' ' || fn, 'allowed');
      EXCEPTION WHEN others THEN
        INSERT INTO smoke(test, result) VALUES (who || ' ' || fn,
          CASE WHEN sqlerrm = 'ALLOWED_ROLLED_BACK' THEN 'allowed (rolled back)' ELSE 'blocked: ' || sqlerrm END);
      END;
    END LOOP;
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub', u_staff::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_staff, 'role', 'authenticated')::text, true);
  FOREACH fn IN ARRAY ARRAY['en','bn','hi'] LOOP
    INSERT INTO smoke(test, result) VALUES ('reminder ' || fn, public.reminder_preview('dues', inst, fn) ->> 'text');
  END LOOP;
  SELECT remaining INTO before_rem FROM public.m1_instalment_balances(current_date) WHERE instalment_id = inst;
  BEGIN
    pay := public.collect_payment('smoke-partial', ms, 1000, 'upi', inst, now(), 'SMOKE', NULL, false, 'smoke test');
    SELECT remaining INTO after_rem FROM public.m1_instalment_balances(current_date) WHERE instalment_id = inst;
    RAISE EXCEPTION 'SMOKE_ROLLBACK';
  EXCEPTION WHEN others THEN
    IF sqlerrm <> 'SMOKE_ROLLBACK' THEN INSERT INTO smoke(test, result) VALUES ('partial payment', 'error: ' || sqlerrm); END IF;
  END;
  INSERT INTO smoke(test, result) VALUES ('partial payment of 1000',
    'remaining before ' || before_rem || ', after ' || after_rem || ', status ' || coalesce(pay ->> 'status', '?'));
  INSERT INTO smoke(test, result) VALUES ('remaining after rollback',
    (SELECT remaining::text FROM public.m1_instalment_balances(current_date) WHERE instalment_id = inst));
END $$;
SELECT test, result FROM smoke ORDER BY n;
