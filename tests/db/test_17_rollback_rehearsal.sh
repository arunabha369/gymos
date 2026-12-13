#!/usr/bin/env bash
# 17: Rollback rehearsal. M1 -> money activity -> rollback -> same access rules as before M1,
# no data lost, old direct writes work, new commands refused -> M1 applied again cleanly.
set -euo pipefail
NEW_TABLES="'gym_operating_rules','instalments','payment_allocations','receipt_counters','command_log','communication_preferences','follow_up_tasks','contact_events','audit_events','reconciliation_exceptions','trainer_member_assignments','public_enquiry_attempts'"
Q="SELECT schemaname||'.'||tablename||'|'||policyname||'|'||cmd||'|'||array_to_string(roles,',')||'|'||coalesce(qual,'')||'|'||coalesce(with_check,'') FROM pg_policies WHERE schemaname IN ('public','storage') AND tablename NOT IN ($NEW_TABLES) ORDER BY 1"
G="SELECT table_name||' '||grantee||' '||privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND grantee IN ('anon','authenticated') AND table_name NOT IN ($NEW_TABLES) ORDER BY 1"
DB=gymos_rollback_rehearsal
P=(psql -X -q -v ON_ERROR_STOP=1 -d $DB)
psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB" >/dev/null 2>&1
trap 'psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" >/dev/null 2>&1' EXIT
"${P[@]}" -f tests/db/supabase_shim.sql -f supabase/schema.sql >/dev/null 2>&1
pre_p=$(psql -X -At -d $DB -c "$Q"); pre_g=$(psql -X -At -d $DB -c "$G")
"${P[@]}" -f supabase/migrations/20261213_m1_collections.sql -f tests/db/helpers.sql -f tests/db/fixtures.sql >/dev/null 2>&1
"${P[@]}" >/dev/null <<'SQL'
SELECT t.clock('2026-12-10 10:30+05:30'); SELECT t.login('desk'); SET ROLE authenticated;
SELECT public.assign_or_renew('t17-assign-0001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
  NULL, NULL, NULL, NULL, NULL, '{"amount": 1000, "method": "cash"}'::jsonb);
SQL
before=$(psql -X -At -d $DB -c "SELECT (SELECT count(*) FROM public.payments)||'/'||(SELECT count(*) FROM public.instalments)")
"${P[@]}" -f supabase/rollback/20261213_m1_collections_rollback.sql >/dev/null 2>&1
[ "$(psql -X -At -d $DB -c "$Q")" = "$pre_p" ] && echo "ok - access policies match the pre-M1 state" || echo "FAIL policies differ"
[ "$(psql -X -At -d $DB -c "$G")" = "$pre_g" ] && echo "ok - table grants match the pre-M1 state" || echo "FAIL grants differ"
after=$(psql -X -At -d $DB -c "SELECT (SELECT count(*) FROM public.payments)||'/'||(SELECT count(*) FROM public.instalments)")
[ "$before" = "$after" ] && [ "$before" != "0/0" ] && echo "ok - receipts and instalments kept ($after)" || echo "FAIL data changed $before -> $after"
"${P[@]}" >/dev/null 2>&1 <<'SQL' && echo "ok - old direct payment insert works again" || echo "FAIL direct insert"
SELECT t.login('desk'); SET ROLE authenticated;
INSERT INTO public.payments (member_id, amount, payment_method, status, paid_at) VALUES ('30000000-0000-4000-8000-000000000002', 500, 'cash', 'completed', now());
SQL
out=$(psql -X -q -d $DB -c "SELECT t.login('desk'); SET ROLE authenticated; SELECT public.list_dues();" 2>&1 || true)
grep -q "permission denied for function" <<<"$out" \
  && echo "ok - new commands are refused after rollback" || { echo "FAIL new commands still callable"; echo "$out" | tail -3; }
"${P[@]}" -f supabase/migrations/20261213_m1_collections.sql >/dev/null 2>&1 && echo "ok - M1 applies again after rollback" || echo "FAIL re-apply"
psql -X -q -d $DB -c "SELECT t.login('owner'); SET ROLE authenticated; SELECT public.owner_summary();" >/dev/null 2>&1 \
  && echo "ok - commands work again after roll-forward" || echo "FAIL roll-forward"
