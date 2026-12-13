# GymOS M1 completion report

Branch: `feature/m1-collections` (based on `main` at `b7224ac`). Nothing was merged into `main`, nothing was promoted to production, and no SQL was run against any hosted Supabase project. All database work was tested on a local PostgreSQL 16 with synthetic data.

## 1. What M1 delivers

**M1a · numbers you can trust**
- One set of money rules, in the database and in `src/lib/money.js`: amounts are handled in paise, `completed` and `partial` count as money received, `pending` and `failed` never do, legacy `refunded` and `partially_paid` rows go to a "needs checking" queue instead of being guessed.
- One business day: Asia/Kolkata (`src/lib/businessDate.js`, `public.business_date()`). Every `new Date().toISOString().slice(0,10)` in the app was replaced, so a payment at 00:30 IST no longer lands on the previous day.
- Role matrix enforced at the data boundary (row level security plus role checks inside every command): owner, admin, staff (desk), trainer, inactive, anonymous. Trainers see only assigned members and no money. Desk sees its own receipts for today. Owner and admin see everything.
- Screens no longer write to the database when they are only being viewed.
- Additive migration only. Legacy rows are marked for review, never rewritten.

**M1b · safe money commands**
- `assign_or_renew`, `collect_payment`, `apply_unallocated_receipt`, `set_instalment_due_date`, `confirm_legacy_contract`, `resolve_reconciliation_exception`. Each runs in one transaction with a request key, so a double click or a retry never creates a second receipt, and a failed first payment never leaves a half renewal.
- Server-issued receipt numbers per financial year (`GYM-RCP-FY2026-27-000001`) with a frozen receipt snapshot that the existing receipt PDF reads.
- Every payment path in the app now goes through these commands: Record payment, Assign membership, Renew membership (including the first payment on renewal), member page.

**M1c · dues, follow-ups and the owner view**
- Dues buckets: overdue, due today, upcoming, needs a due date; "Due now" = overdue + due today without a hold.
- New `/follow-ups` page (owner, admin, desk): Due now, On hold, Renewals. Remind, Collect and Renew from each row. Callback, snooze, promised-to-pay (pauses nudges, never changes the due date), wrong number, opt-out.
- Manual WhatsApp reminder preview in English, Bengali and Hindi. It opens a `wa.me` chat with the draft and records "chat opened", never "delivered". Consent is required; an unverified or shared number only gets a callback text with no amount; outreach window 10:00–18:00 IST; one nudge per person per day; a draft made before a payment is refused as stale.
- Owner dashboard: four charts (how much came in, who owes money by age, how I was paid, who is about to lapse) plus "Collected this month" and "Due now" cards that open the follow-ups page. Dashboard, Payments, Reports and the notification bell read the same server figures.
- Payments page rebuilt on server totals: receipts with paging and visible errors (a failed load shows a retry, never ₹0), dues tab, and a "Needs checking" queue for admins.
- Check-in uses the server's entitlement answer, so a renewal that starts tomorrow does not let someone in today, and unpaid instalments show a warning at the desk.

## 2. Commands run and results (13 Dec 2026)

| Command | Result |
|---|---|
| `npm ci` | Clean install from the existing lockfile (run once at the start; no dependency was added or changed) |
| `npm run build` | `✓ built in 7.19s`, no errors |
| `npm run test:unit` (`node --test tests/unit/*.test.js`) | 19 tests, 19 passed |
| `npm run test:db` (`bash tests/db/run.sh`) | 17 tests, 17 passed, 259 checks |
| `npm test` | runs both of the above |

Database tests (local only; `run.sh` refuses any hosted database host):

| Test | Checks | Covers (GYMOS_BUILD.md acceptance suite) |
|---|---|---|
| 01 partial payments | 17 | ₹3,000: ₹1,000 → ₹800 UPI → ₹1,200 cash, three receipts, snapshots intact, task closes |
| 02 status totals | 13 | completed/partial counted, pending/failed excluded, method filter changes subtotal only |
| 03 unallocated receipt | 15 | ₹500 received once, applied to term B, no nudge before review |
| 04 complimentary | 10 | ₹0 contract, no reminder, history unchanged after a price edit |
| 05 concurrent collect | 5 | two desks pay ₹800 at the same moment: exactly one receipt; replay returns the original |
| 06 atomic renewal | 8 | failed first payment leaves no half renewal |
| 07 early renewal | 14 | term ends 31 Dec, renewal starts 1 Jan, access switches once |
| 08 IST dates | 14 | ₹10.50 at 18:29 UTC on 31 Mar and ₹20.25 at 18:30 UTC split across days, ₹30.75 total |
| 09 due buckets | 13 | overdue / today / future / undated; dashboard and bell agree |
| 10 roles | 46 | trainer, desk, inactive and anonymous blocked from restricted rows, money and exports |
| 11 reminders | 27 | Bengali preview, chat opened ≠ delivered, opt-out, unverified number, quiet hours |
| 12 receipt pages | 12 | many pages of receipts, stable paging, totals, refund exception visible |
| 13 fixtures | 14 | blank phone, invalid phone, waived amount, snooze, duplicate visit |
| 14 upgrade backfill | 18 | dry-run reconciliation report, then owner-approved backfill on legacy data |
| 15 upgrade from baseline | 11 | migration on top of the existing schema with old-style rows |
| 16 M1 demo | 15 | the demo below, end to end |
| 17 rollback rehearsal | 7 | rollback restores the pre-M1 access rules exactly, keeps all data, M1 can be applied again |

## 3. The ₹3,000 demo (test 16)

1. Desk assigns a 90-day ₹3,000 plan and takes ₹1,000 cash. The term shows ₹2,000 due; the owner's month total is ₹1,000.
2. The dues list shows ₹2,000 for the member. Consent is recorded at the desk; the Bengali preview reads ₹2,000 and can be opened.
3. Desk collects ₹800 by UPI. Balance ₹1,200. The next preview reads ₹1,200, and logging the old ₹2,000 draft as opened is refused as stale.
4. Desk collects ₹1,200 cash. Balance ₹0, the dues alert is gone, the reminder is blocked as "nothing due", and all three receipts are still listed.
5. The owner's total rose by exactly ₹2,000 across the two posts. No message was sent or logged.

## 4. Migrations, in order

Fresh install (empty project):
1. `supabase/schema.sql` (already contains `20261212_roles_security_trainer_attendance.sql`)
2. `supabase/migrations/20261213_m1_collections.sql`

Existing database (the live "Gym" project): run only `20261213_m1_collections.sql`, after a backup. **Never replay `schema.sql` on an existing database.** The migration is additive and safe to run more than once (verified).

Then, before real users see the new figures:
1. `SELECT public.m1_reconciliation_report();` — read only; lists legacy contracts and receipts that need a decision.
2. The owner reviews it, then runs `SELECT public.m1_apply_backfill('reason');` (owner only). Until then legacy contracts show as "in review" and are not nudged.

I have **not** run either step, or the migration, on the live database.

## 5. Rollback

`supabase/rollback/20261213_m1_collections_rollback.sql`, rehearsed in test 17:
- Revokes the new commands from the app, removes the M1 access policies and restores the 20261212 ones and table privileges exactly (verified by comparing the policy and grant lists before and after).
- Deletes no data. Receipts, instalments and follow-up history stay in their tables, unused.
- Must be paired with redeploying the pre-M1 frontend (`main`). Running the M1 migration again restores M1.

## 6. Not verified, and things to know

- **No browser test against a running Supabase stack.** The frontend builds and every screen is wired to commands that pass the database tests, but I did not click through the pages in a browser, and I did not open a generated receipt PDF. A walkthrough on a staging copy is the next check.
- **Vercel preview builds.** Pushing this branch made Vercel build preview links for it (production is still `b7224ac`). Those previews use the live "Gym" database, which does not have the M1 migration, so money screens there will show errors. Please don't use them with real members; member edits on a preview would reach live data.
- **Bengali and Hindi reminder texts** are first drafts and need a native speaker's review.
- **Reports page** charts still calculate partly in the browser from the receipt list (cash-in only, IST dates). The dashboard charts are fully server-side.
- **Refunds** are reported as ₹0 because the app has no refund command yet (M3 per the brief); legacy refunded rows go to the "Needs checking" queue.
- No automation, no payment provider, no outgoing messages. Leads, Inactive and Failed deliveries tabs are left for later milestones as the brief says.

## 7. Bugs in the existing app fixed along the way

- Dashboard used `navigate` without defining it, so its quick links threw an error.
- Member page passed the wrong props to Record payment, so it opened without the member.
- Renew dialog used the wrong id for the current membership.
- Dates were taken in UTC in about a dozen places, putting late-evening IST entries on the previous day.
- `formatCurrency` dropped paise (₹1,000.50 showed as ₹1,001).
- "Akarsh Gym" was hard-coded as a fallback name in receipts and reports; replaced with "Your gym".

## 8. Files

- Database: `supabase/migrations/20261213_m1_collections.sql`, `supabase/rollback/20261213_m1_collections_rollback.sql`
- Shared rules: `src/lib/money.js`, `src/lib/businessDate.js`, `src/lib/finance.js`
- Services: new `financeService.js`, `followUpService.js`; reworked `paymentService.js`, `membershipService.js`, `dashboardService.js`, `notificationService.js`, `reportService.js`, `attendanceService.js`
- Screens: new `FollowUps.jsx`, `ReminderPreviewDialog.jsx`, `OwnerCharts.jsx`; reworked `Payments.jsx`, `Dashboard.jsx`, `MemberDetails.jsx`, `Reports.jsx` and the payment, assign, renew and check-in dialogs
- Tests: `tests/db/*` (local Postgres runner, fixtures, 17 tests), `tests/unit/*` (19 tests); `npm test`, `npm run test:unit`, `npm run test:db`
