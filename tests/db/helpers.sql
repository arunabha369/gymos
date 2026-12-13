-- Test helpers (local test database only). Synthetic data, fixed IST clock.
CREATE SCHEMA IF NOT EXISTS t;
GRANT USAGE ON SCHEMA t TO authenticated, anon;

CREATE TABLE IF NOT EXISTS t.users (name TEXT PRIMARY KEY, id UUID NOT NULL);
GRANT SELECT ON t.users TO authenticated, anon;

-- Sign in as a fixture user (the caller still runs SET ROLE authenticated)
CREATE OR REPLACE FUNCTION t.login(p_name TEXT) RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE v UUID;
BEGIN
  SELECT id INTO v FROM t.users WHERE name = p_name;
  IF v IS NULL THEN RAISE EXCEPTION 'unknown fixture user %', p_name; END IF;
  PERFORM set_config('request.jwt.claim.sub', v::text, false);
  RETURN v;
END;
$$;
CREATE OR REPLACE FUNCTION t.logout() RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', '', false)
$$;
CREATE OR REPLACE FUNCTION t.clock(p_at TIMESTAMPTZ) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('app.fixed_now', p_at::text, false)
$$;

CREATE OR REPLACE FUNCTION t.eq(p_actual ANYELEMENT, p_expected ANYELEMENT, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF p_actual IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION 'FAIL %: expected %, got %', p_label, p_expected, p_actual;
  END IF;
  RAISE NOTICE 'ok - %', p_label;
END;
$$;
CREATE OR REPLACE FUNCTION t.ok(p_cond BOOLEAN, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF p_cond IS NOT TRUE THEN RAISE EXCEPTION 'FAIL %', p_label; END IF;
  RAISE NOTICE 'ok - %', p_label;
END;
$$;
-- Run a statement and expect it to fail with a message containing p_code
CREATE OR REPLACE FUNCTION t.fails(p_sql TEXT, p_code TEXT, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF position(p_code IN SQLERRM) > 0 OR SQLSTATE = p_code THEN
      RAISE NOTICE 'ok - % (% )', p_label, SQLERRM;
      RETURN;
    END IF;
    RAISE EXCEPTION 'FAIL %: expected error %, got % (%)', p_label, p_code, SQLERRM, SQLSTATE;
  END;
  RAISE EXCEPTION 'FAIL %: expected error %, but it succeeded', p_label, p_code;
END;
$$;
CREATE OR REPLACE FUNCTION t.num(p JSONB, VARIADIC p_path TEXT[]) RETURNS NUMERIC LANGUAGE sql IMMUTABLE AS $$
  SELECT (p #>> p_path)::numeric
$$;
-- Store values between statements of one test
CREATE TABLE IF NOT EXISTS t.vars (k TEXT PRIMARY KEY, v JSONB);
GRANT ALL ON t.vars TO authenticated;
CREATE OR REPLACE FUNCTION t.put(p_k TEXT, p_v JSONB) RETURNS JSONB LANGUAGE sql AS $$
  INSERT INTO t.vars VALUES (p_k, p_v) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v RETURNING v
$$;
CREATE OR REPLACE FUNCTION t.get(p_k TEXT) RETURNS JSONB LANGUAGE sql STABLE AS $$ SELECT v FROM t.vars WHERE k = p_k $$;
CREATE OR REPLACE FUNCTION t.uuid(p_k TEXT, VARIADIC p_path TEXT[] DEFAULT '{}') RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT (CASE WHEN cardinality(p_path) = 0 THEN v #>> '{}' ELSE v #>> p_path END)::uuid FROM t.vars WHERE k = p_k
$$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA t TO authenticated, anon;
