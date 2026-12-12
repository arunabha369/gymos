# GymOS setup notes (Dec 12 update)

## What changed
- **Public gym website** at the app's main address (`/`) for visitors, when "Public Website" is on in Settings. It shows public plans, trainers marked "show on website", opening hours, address, phone and a join form. Form entries arrive in Enquiries. Staff can preview it at `/website` (link in Settings).
- **Staff roles are enforced.** Owner and Admin see everything; Desk Staff can't open Reports, Settings or Team; Trainers only see Dashboard (no revenue), Members, Attendance, Appointments and Profile.
- **Team & Roles page** (`/team`, owner/admin): approve new sign-ups, change roles, remove access, add a team member with a temporary password.
- **New sign-ups wait for approval.** The first account ever becomes the owner; everyone after that sees a "waiting for approval" screen until approved.
- **Forgot password** on the sign-in page, with a `/reset-password` page.
- **Database security:** every table now needs an approved staff account (before, any signed-in account could read and change everything). Only owner/admin can change gym settings and roles; the last owner can't be removed. `trainer_attendance` is now part of the schema and no longer open to the public.
- **CSV export** on Members, Payments and Attendance.
- **Faster first load:** pages load on demand (first download ~650 KB instead of 2.3 MB).

## Upgrading an existing Supabase project
1. Supabase > SQL Editor > run `supabase/migrations/20261212_roles_security_trainer_attendance.sql` once. It's safe to run again.
   Existing logins become approved Desk Staff, and the oldest login becomes the owner if there is none. Check Team & Roles afterwards.
2. Supabase > Authentication > URL Configuration: add `https://YOUR-DOMAIN/reset-password` (and `http://localhost:5173/reset-password` for local) to Redirect URLs, so reset emails work.
3. Optional: if "Allow new users to sign up" is off in Supabase Auth, "Add team member" can't create logins; invite people from the Supabase dashboard instead, then approve them in Team & Roles.

## New project
Run `supabase/schema.sql` (it now includes the migration), then sign up the owner account first.

## Run
```
npm ci
cp .env.example .env.local   # fill in your Supabase URL and anon key
npm run dev
```
