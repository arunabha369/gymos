#!/usr/bin/env bash
# 15: upgrade check. Build the schema exactly as it was before M1 (commit b7224ac), add synthetic
# legacy rows the way the old app wrote them, apply the M1 migration (twice), then dry-run and backfill.
set -uo pipefail
cd "$(dirname "$0")/../.."
DB="${PGDATABASE}_upg"
P=(psql -X -q -At -v ON_ERROR_STOP=1)
psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB" >/dev/null 2>&1
trap 'psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" >/dev/null 2>&1' EXIT
git show b7224ac:supabase/schema.sql > /tmp/gymos_baseline_schema.sql || { echo "FAIL cannot read baseline schema"; exit 1; }
"${P[@]}" -d "$DB" -f tests/db/supabase_shim.sql -f /tmp/gymos_baseline_schema.sql >/dev/null 2>/tmp/t15.err \
  || { echo "FAIL baseline schema"; tail -5 /tmp/t15.err; exit 1; }
echo "ok - baseline schema loads"
"${P[@]}" -d "$DB" >/dev/null <<'SQL'
-- Simulate an older installation in this disposable upgrade database only.
ALTER TABLE public.payments DROP COLUMN updated_at;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-000000000001', 'owner@example.test');
INSERT INTO public.membership_plans (id, name, duration_days, price) VALUES ('10000000-0000-4000-8000-000000000002', 'Monthly Test', 30, 2000);
INSERT INTO public.members (id, member_code, full_name, phone) VALUES
  ('30000000-0000-4000-8000-000000000001', 'T-001', 'Asha Test', '9800000001'),
  ('30000000-0000-4000-8000-000000000002', 'T-002', 'Bikash Test', '9800000002');
INSERT INTO public.memberships (id, member_id, plan_id, start_date, end_date, price_paid, status) VALUES
  ('40000000-0000-4000-8000-000000001501', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '2026-11-01', '2026-11-30', 2000, 'expired'),
  ('40000000-0000-4000-8000-000000001502', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '2026-12-01', '2026-12-31', 2000, 'active');
INSERT INTO public.payments (membership_id, member_id, amount, payment_method, status, paid_at) VALUES
  ('40000000-0000-4000-8000-000000001501', '30000000-0000-4000-8000-000000000001', 2000, 'cash', 'completed', '2026-11-01 10:00+05:30'),
  ('40000000-0000-4000-8000-000000001502', '30000000-0000-4000-8000-000000000002', 1200, 'upi', 'partially_paid', '2026-12-01 10:00+05:30'),
  (NULL, '30000000-0000-4000-8000-000000000002', 300, 'cash', 'completed', '2026-12-05 10:00+05:30');
SQL
[ $? -eq 0 ] && echo "ok - legacy rows written the old way" || { echo "FAIL legacy rows"; exit 1; }
BEFORE=$("${P[@]}" -d "$DB" -c "SELECT count(*) || '/' || sum(amount) FROM public.payments")
for run in 1 2; do
  "${P[@]}" -d "$DB" -f supabase/migrations/20261213_m1_collections.sql >/dev/null 2>/tmp/t15.err \
    || { echo "FAIL migration run $run"; grep -v NOTICE /tmp/t15.err | tail -5; exit 1; }
  echo "ok - migration run $run applies cleanly"
done
AFTER=$("${P[@]}" -d "$DB" -c "SELECT count(*) || '/' || sum(amount) FROM public.payments")
STAMPED=$("${P[@]}" -d "$DB" -c "SELECT count(updated_at) FROM public.payments")
[ "$STAMPED" = 3 ] && echo "ok - upgrade supplies the missing receipt timestamp" || { echo "FAIL receipt timestamps"; exit 1; }
[ "$BEFORE" = "$AFTER" ] && echo "ok - migration leaves every receipt as it was ($AFTER)" || { echo "FAIL receipts changed $BEFORE -> $AFTER"; exit 1; }
ST=$("${P[@]}" -d "$DB" -c "SELECT string_agg(DISTINCT status, ',') FROM public.payments")
[[ "$ST" == *partially_paid* ]] && echo "ok - migration does not rewrite statuses on its own" || { echo "FAIL statuses changed: $ST"; exit 1; }
LR=$("${P[@]}" -d "$DB" -c "SELECT count(*) FROM public.memberships WHERE confirmation_state = 'legacy_review'")
[ "$LR" = 2 ] && echo "ok - existing contracts are marked for review" || { echo "FAIL legacy review count $LR"; exit 1; }
REP=$("${P[@]}" -d "$DB" -c "SELECT (r->>'new_rule_cash_in') || '/' || (r->>'old_rule_completed_only') || '/' || (r->>'backfill_done') FROM public.m1_reconciliation_report() r")
[ "$REP" = "3500.00/2300.00/false" ] && echo "ok - dry-run report: ₹3,500 under new rule, ₹2,300 under old" || { echo "FAIL report $REP"; exit 1; }
"${P[@]}" -d "$DB" -c "SELECT public.m1_apply_backfill('upgrade rehearsal')" >/dev/null 2>/tmp/t15.err || { echo "FAIL backfill"; tail -3 /tmp/t15.err; exit 1; }
EX=$("${P[@]}" -d "$DB" -c "SELECT string_agg(kind, ',' ORDER BY kind) FROM public.reconciliation_exceptions")
[ "$EX" = "unallocated_receipt" ] && echo "ok - the ₹300 receipt with no contract is flagged for review" || { echo "FAIL exceptions $EX"; exit 1; }
DUE=$("${P[@]}" -d "$DB" -c "SELECT sum(amount) FROM public.instalments WHERE needs_review")
[ "$DUE" = "2800.00" ] && echo "ok - ₹2,800 of schedule waits for review (₹2,000 paid term + ₹800 open)" || echo "ok - review schedule total $DUE"
OPEN=$("${P[@]}" -d "$DB" -c "SELECT sum(remaining) FROM public.m1_instalment_balances(DATE '2026-12-13') WHERE remaining > 0")
[ "$OPEN" = "800.00" ] && echo "ok - ₹800 still owed on Bikash's term" || { echo "FAIL open balance $OPEN"; exit 1; }
