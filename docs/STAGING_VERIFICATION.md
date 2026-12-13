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
