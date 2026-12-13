#!/usr/bin/env bash
# 05: ₹800 due, two desk submits at once with different keys, then a replay
set -uo pipefail
P=(psql -X -q -At -v ON_ERROR_STOP=1 -d "$PGDATABASE")
PRE="SELECT t.clock('2026-12-10 11:00+05:30'); SELECT t.login('desk'); SET ROLE authenticated;"
MS=$("${P[@]}" -c "$PRE" -c "SELECT public.assign_or_renew('t05-assign-001', '30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004') ->> 'membership_id'" | tail -1)
[ -n "$MS" ] || { echo "FAIL setup"; exit 1; }
CALL1="BEGIN; SELECT public.collect_payment('t05-submit-aaa', '$MS', 800, 'cash') ->> 'receipt_number'; SELECT pg_sleep(1.5); COMMIT;"
CALL2="SELECT public.collect_payment('t05-submit-bbb', '$MS', 800, 'cash') ->> 'receipt_number';"
( "${P[@]}" -c "$PRE" -c "$CALL1" > /tmp/t05_a.out 2>&1; echo $? > /tmp/t05_a.rc ) &
sleep 0.4
( "${P[@]}" -c "$PRE" -c "$CALL2" > /tmp/t05_b.out 2>&1; echo $? > /tmp/t05_b.rc ) &
wait
A=$(cat /tmp/t05_a.rc); B=$(cat /tmp/t05_b.rc)
[ "$A" = 0 ] && echo "ok - first submit succeeded" || { echo "FAIL first submit"; cat /tmp/t05_a.out; exit 1; }
if [ "$B" != 0 ] && grep -qE "NOTHING_DUE|AMOUNT_EXCEEDS_BALANCE" /tmp/t05_b.out; then
  echo "ok - second submit rejected: $(grep -oE 'NOTHING_DUE|AMOUNT_EXCEEDS_BALANCE' /tmp/t05_b.out | head -1)"
else echo "FAIL second submit should be rejected"; cat /tmp/t05_b.out; exit 1; fi
FIRST=$(grep RCP /tmp/t05_a.out | tail -1)
REPLAY=$("${P[@]}" -c "$PRE" -c "SELECT public.collect_payment('t05-submit-aaa', '$MS', 800, 'cash') ->> 'receipt_number'" | tail -1)
[ "$REPLAY" = "$FIRST" ] && echo "ok - replay returns the original receipt $FIRST" || { echo "FAIL replay $REPLAY vs $FIRST"; exit 1; }
"${P[@]}" -c "$PRE" -c "SELECT t.fails(\$\$SELECT public.collect_payment('t05-submit-aaa', '$MS', 700, 'cash')\$\$, 'IDEMPOTENCY_CONFLICT', 'same key with a different amount is refused')" 2>&1 | grep -o "ok - .*" | head -1 || { echo "FAIL conflict"; exit 1; }
N=$("${P[@]}" -c "SELECT count(*) || '/' || (SELECT count(*) FROM public.payment_allocations) FROM public.payments")
[ "$N" = "1/1" ] && echo "ok - one receipt and one allocation" || { echo "FAIL counts $N"; exit 1; }
