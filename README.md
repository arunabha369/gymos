# GymOS

GymOS connects a gym’s public website to its staff dashboard. At **Fitness Studio in Kolkata**, visitors can compare plans and send an enquiry. The front desk can then follow up, enrol the member, check them in and collect payments.

**[Visit Fitness Studio](https://gymos-swart-ten.vercel.app/)** · [Compare memberships](https://gymos-swart-ten.vercel.app/membership) · [Staff sign-in](https://gymos-swart-ten.vercel.app/login)

## Owner demo

[Open the interactive demo](https://gymos-swart-ten.vercel.app/demo) on a phone or laptop. Tap **Share** to pass the link to a gym owner. Anyone with the link can explore 250 fictional members, payments, reminders and attendance without a staff account.

The demo runs from a separate static build under `/demo`. All reads use fictional records in the browser. Changes, contact actions and check-ins are disabled. The sample calendar moves with the current day in Kolkata. The public site and private staff dashboard keep their original routes.

`npm run build` builds both apps. To rebuild just the demo, run `npm run build:demo`. The optional `npm run demo:seed` regenerates the compressed fixtures from the synthetic SQL seed using in-memory PostgreSQL. Keep these files entirely fictional. They ship publicly with the demo.

## What each role can do

| Role | Daily work |
| --- | --- |
| Owner and admin | Review collections, overdue balances, payment methods and upcoming expiries. Open the records behind dashboard totals, manage staff access and publish plans. |
| Front desk | Respond to enquiries, scan QR codes for check-in, renew memberships, collect instalments and download PDF receipts. |
| Trainer | View assigned members, attendance and appointments. Financial records stay private. |

Staff can preview WhatsApp reminders in **English, বাংলা and हिन्दी**. GymOS checks consent and opens an eligible draft in WhatsApp. A staff member decides whether to send it.

## How a ₹3,000 membership works

When a member pays in parts, the dashboard counts only the money received. Each payment gets its own receipt and updates the selected instalment.

| Payment | Total collected | Balance due |
| --- | ---: | ---: |
| ₹1,000 cash at enrolment | ₹1,000 | ₹2,000 |
| ₹800 by UPI | ₹1,800 | ₹1,200 |
| ₹1,200 cash | ₹3,000 | ₹0 |

After the UPI payment, the old ₹2,000 reminder is out of date. A new draft shows ₹1,200. Once the balance reaches zero, the dues reminder disappears. The [database test](tests/db/test_16_m1_demo.sql) walks through this example using sample data.

## Run locally

GymOS uses React, Vite and Tailwind CSS with Supabase Auth, PostgreSQL and Storage. Each gym has its own Supabase project. Business dates use `Asia/Kolkata` and amounts are displayed in Indian rupees.

### 1. Install the app

Recommended tools are Node.js 24.12+, npm and Git.

```sh
git clone https://github.com/arunabha369/gymos.git
cd gymos
npm ci
cp .env.example .env.local
```

### 2. Set up a fresh Supabase project

Use an empty development project. In the SQL editor, run these files in order.

1. [Base schema and staff roles](supabase/schema.sql)
2. [Collections, instalments and follow-ups](supabase/migrations/20261213_m1_collections.sql)

Create the first user in Supabase Authentication before sharing the app. **The first account becomes the owner.** Approve later accounts in **Team & Roles**. For password resets, add `http://localhost:5173/reset-password` to the allowed redirect URLs.

For an existing database, back it up and check the [migration notes](docs/M1_REPORT.md#4-migrations-in-order) before applying any missing migrations. Do not replay the base schema on a populated project.

### 3. Connect and start

In `.env.local`, replace the values from [the example file](.env.example) with your development project’s URL and public anon key.

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Keep `.env.local` out of Git. Never put a service role key in a `VITE_` variable.

```sh
npm run dev
```

Open [staff sign-in](http://localhost:5173/login) with the owner account. In **Settings**, enter the gym details and enable the public website. Mark an active membership plan as public, then open [the membership page](http://localhost:5173/membership) to check it appears.

## Tests and deployment

| Command | Purpose |
| --- | --- |
| `npm run test:unit` | Check money calculations, dates, payment selection and other app logic. |
| `npm run test:db` | Run the [database suite](tests/db/run.sh) with Bash and `psql` against a disposable local PostgreSQL instance. |
| `npm test` | Run both suites. |
| `npm run build` | Build the production site in `dist/`. |
| `npm run preview` | Serve the built site locally. |

The database suite creates and drops test databases. It defaults to `PGHOST=/tmp/pg`, `PGPORT=54329` and `PGUSER=postgres`. Use a local test role with permission to create databases.

For Vercel, set the same two environment variables for each deployment environment. Point previews at a separate test project and add the deployed `/reset-password` URL to the corresponding Supabase redirect list. [vercel.json](vercel.json) configures the build and routes direct page visits through React Router.
