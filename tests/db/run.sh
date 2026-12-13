#!/usr/bin/env bash
# Runs the database acceptance tests against a LOCAL Postgres (never a hosted project).
# Usage: PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres tests/db/run.sh [test-name-filter]
set -uo pipefail
cd "$(dirname "$0")/../.."
: "${PGHOST:=/tmp/pg}" "${PGPORT:=54329}" "${PGUSER:=postgres}"
export PGHOST PGPORT PGUSER
case "$PGHOST" in
  *supabase.co*|*supabase.com*|*pooler*) echo "Refusing to run tests against a hosted database: $PGHOST" >&2; exit 2;;
esac
FILTER="${1:-}"
BASE=gymos_test_base
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

psql -X -q -c "DROP DATABASE IF EXISTS $BASE" -c "CREATE DATABASE $BASE" >/dev/null 2>&1 || { echo "cannot create $BASE"; exit 2; }
EXTRA=()
grep -q "GymOS M1 · Collections" supabase/schema.sql || EXTRA=(-f supabase/migrations/20261213_m1_collections.sql)
if ! "${PSQL[@]}" -d $BASE -f tests/db/supabase_shim.sql -f supabase/schema.sql "${EXTRA[@]}" \
     -f tests/db/helpers.sql -f tests/db/fixtures.sql > /tmp/gymos_base.log 2>&1; then
  echo "Loading schema and fixtures failed:"; grep -v NOTICE /tmp/gymos_base.log | tail -20; exit 1
fi

pass=0; fail=0; failed=()
for f in tests/db/test_*.sql tests/db/test_*.sh; do
  [ -e "$f" ] || continue
  name=$(basename "$f"); name=${name%.*}
  [ -n "$FILTER" ] && [[ "$name" != *"$FILTER"* ]] && continue
  db="gymos_t_${name}"
  psql -X -q -c "DROP DATABASE IF EXISTS $db" -c "CREATE DATABASE $db TEMPLATE $BASE" >/dev/null 2>&1
  if [[ "$f" == *.sh ]]; then out=$(PGDATABASE=$db bash "$f" 2>&1); rc=$?
  else out=$("${PSQL[@]}" -d "$db" -f "$f" 2>&1); rc=$?; fi
  oks=$(grep -c "ok - " <<<"$out")
  if [ $rc -eq 0 ] && ! grep -qE "ERROR|^FAIL" <<<"$out"; then
    echo "PASS $name ($oks checks)"; pass=$((pass+1))
  else
    echo "FAIL $name ($oks checks passed before the failure)"; grep -E "ERROR|^FAIL|DETAIL|CONTEXT" <<<"$out" | head -8 | sed 's/^/    /'
    fail=$((fail+1)); failed+=("$name")
  fi
  [ -z "${KEEP_DB:-}" ] && psql -X -q -c "DROP DATABASE IF EXISTS $db" >/dev/null 2>&1
done
psql -X -q -c "DROP DATABASE IF EXISTS $BASE" >/dev/null 2>&1
echo "----"; echo "database tests: $pass passed, $fail failed"
[ $fail -eq 0 ]
