# M1 staging verification (13 Dec 2026)

## Environment
- Database: Supabase project **gymos-staging** (ap-south-1, free plan). Schema, M1 migration and synthetic "Pulse Fitness Studio" data only. No customer data.
- Preview: Vercel branch preview for `feature/m1-collections`, using branch-only environment variables that point at gymos-staging.
- Isolation checked: the deployed bundle contains only the staging URL and key; the production build settings and the live Gym database were not changed. The preview's public page shows "Pulse Fitness Studio", which exists only in staging.
- Older previews of this branch, built before the change, still point at the live Gym database, which has no M1 migration. They sit behind Vercel's login.

## Synthetic data loaded
250 members, 10 trainers (one inactive), 5 desk staff, 17 test logins, 905 payments from Dec 2025 to Dec 2026, 14,061 visits, 100 enquiries, 320 trainer appointments, 450 expired, 171 running and 8 upcoming terms, 339 partial-payment rows, overdue balances and 9 logged follow-ups.
Known quirk: receipt numbers are not in date order, because members were seeded one after another with back-dated times.

## Checks run against staging (tests/staging/smoke.sql)
Every write is rolled back, so the data is unchanged.

| Action | Owner | Admin | Staff | Trainer |
|---|---|---|---|---|
| Owner dashboard summary | allowed | allowed | blocked | blocked |
| Dues list | allowed | allowed | allowed | blocked |
| Reminder preview | allowed | allowed | allowed | blocked |
| Collect payment | allowed | allowed | allowed | blocked |
| Operations summary | allowed | allowed | allowed | allowed |

- Reminder previews come out in English, Bengali and Hindi with the right name, amount and due date, and a STOP line. A member with a payment promise gets no WhatsApp link (`wa_url` empty), so nothing can be opened early. Nothing is ever sent.
- Partial payment of ₹1,000 on a ₹6,500 instalment leaves ₹5,500 and marks the payment partial; after rollback the balance is back to ₹6,500.
- Local suites on the same migration: 17 database tests and 19 unit tests pass; `npm run build` passes.

## Not yet checked
The signed-in screens in a browser (dashboard charts, PDF receipts, mobile layouts, role-based menus). These need someone signed in to the preview. The test logins are in a private file outside the repo, never in code or chat.

## Update, 13 Dec 2026 (afternoon): exact Collect target and remaining M1 items

**Collect now opens the exact membership and instalment.**
- The Collect buttons on Follow-ups and Payments pass the row's `membership_id` and `instalment_id` (from `list_dues`) to `RecordPaymentModal.jsx`, not just the member.
- The modal uses exactly those. It no longer falls back to the first member, the first membership (`list[0]`) or the oldest instalment when a target was given. A requested instalment is paid on its own (`split = false`).
- If the requested membership or instalment is gone or already paid, the modal says so, fills nothing in, and blocks Record payment until staff choose one themselves.
- The database already refuses a membership/instalment pair that doesn't belong together (`INSTALMENT_NOT_FOUND`, `CONTRACT_NOT_FOUND`), so the server stays the final check.
- Regression tests: `tests/db/test_18_exact_collect_target.sql` (a member with two memberships and open instalments in both, 13 checks) and `tests/unit/collectTarget.test.js` (11 tests).

**Remaining M1 items from GYMOS_BUILD.md finished:**
- `/payments` tabs and dues buckets are in the URL, e.g. `/payments?tab=dues&bucket=overdue` (brief 4.3 item 4).
- Dashboard cards open the exact list: Collected this month → receipts, Due now → dues "due now", Expiring soon → renewals, Today check-ins → attendance (4.3 item 8).
- Member page has one ordered timeline: joining, memberships and renewals, visits, payments, open due dates, calls, promises and notes, with filters (4.3 item 6). Calls and notes come from a new read-only RPC `member_contact_history` (owner, admin, desk only; trainers, inactive and anonymous refused, `test_19`, 10 checks). Applied to gymos-staging only.

**Results:** `npm run test:unit` 35/35, `npm run test:db` 19/19, `npm run build` clean.

**Staging members with two or three memberships that each owe money:** PF-0199, PF-0177, PF-0186, PF-0025, PF-0125 (synthetic).
