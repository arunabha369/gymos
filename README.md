# GymOS: gym management software

GymOS runs a whole gym from one app: front desk, memberships, billing with GST invoices, QR check-in, classes, personal training, leads, staff, reports, a member app and a public gym website. It is built on the MERN stack (MongoDB, Express, React, Node) and ships with a fully seeded demo gym, "Pulse Fitness, Salt Lake, Kolkata", so you can show every screen straight away.

## Features

**Dashboard**
- Today's revenue, check-ins, active members, dues, expiring memberships and new leads at a glance
- Revenue and attendance trend charts, busiest hours, plan mix, birthdays today and quick actions

**Members**
- Member list with search, filters (status, trainer), CSV export and photo upload
- Member profile: membership history, invoices, attendance, body measurements with progress charts, assigned workout and diet plans, notes, member QR card
- Add a member, assign a plan, take part or full payment and create an app login in one step
- Renew, upgrade, freeze and unfreeze memberships; auto-generated member IDs

**Front desk and check-in**
- Check-in by name search, member code or camera QR scan; blocks expired or frozen members with a clear message
- Full-screen self check-in kiosk (`/kiosk`) for a tablet at the entrance
- Today's log with check-out, attendance history, visits by day and by hour, CSV export

**Billing and money**
- GST tax invoices (CGST/SGST split), printable or saved as PDF, amount in words, UPI QR for payment, WhatsApp send
- Part payments, dues tracking and collection, payment modes (cash, UPI, card, bank transfer)
- Point-of-sale store for supplements and merchandise with stock, discounts and custom items
- Membership plans with duration, price, joining fee, GST, class access and PT sessions
- Expense tracking by category, profit and loss in reports

**Renewals and reminders**
- Expiring in 7, 15 or 30 days, pending dues, win-back list for expired members, birthdays today
- One-tap WhatsApp messages from editable templates (click-to-chat, no paid API needed)
- In-app notifications created every morning at 7 AM by a scheduled job

**Classes**
- Weekly timetable with trainers, rooms and capacity
- Bookings, waitlist, attendance marking and no-shows

**Training**
- Workout plan builder (days, exercises, sets, reps, rest) and diet plan builder (meals, items, calories and macros)
- Template library, duplicate, assign to one or many members

**Leads and sales**
- Drag-and-drop pipeline: new, contacted, trial, negotiation, converted, lost
- Follow-up dates, notes, call and WhatsApp buttons, convert a lead into a member with a plan
- Free-trial enquiries from the public website land here automatically

**Gym operations**
- Staff records with salary and commission, app logins and roles
- Lockers with assignment, rent period, overdue and maintenance status
- Equipment register with service dates and condition
- Announcements shown in the member app

**Reports**
- Revenue vs expenses, payment modes, sales by plan, lead sources, visits, trainer commissions
- Date presets and custom ranges, print and CSV export

**Member app** (`/portal`, works well on phones)
- Membership card with QR for check-in, days left, dues and expiry alerts, visit streak
- Book and cancel classes, see workout and diet plans, track measurements, view and print invoices

**Public gym website** (`/`)
- Hero, plans, class timetable, trainers, contact details and a free-trial enquiry form, all driven by Settings

**Settings**
- Gym profile and logo, GST number and rate, invoice prefix and footer, UPI ID, WhatsApp templates, check-in rules, team logins

**Everywhere**
- Light and dark mode, responsive layout, role-based access (admin, staff, trainer, member), INR formatting and Indian time zone by default

## Tech stack

- **Client:** React 19, Vite, Tailwind CSS, React Router, TanStack Query, Recharts, lucide icons, html5-qrcode
- **Server:** Node.js, Express 5, Mongoose, JWT auth, bcrypt, multer uploads, node-cron, helmet, rate limiting
- **Database:** MongoDB (local, or a free MongoDB Atlas cluster)

## Getting started

You need Node.js 20 or newer and MongoDB (local install, Docker, or a free Atlas cluster).

```bash
# 1. Install dependencies for server and client
npm run install:all

# 2. Configure the server
cp server/.env.example server/.env
#    then edit server/.env: set MONGO_URI and a long random JWT_SECRET

# 3. Load the demo gym (wipes the database named in MONGO_URI)
npm run seed

# 4. Run in development (two terminals)
npm run dev:server   # API on http://localhost:5000
npm run dev:client   # app on http://localhost:5173
```

### Demo logins

| Role    | Email             | Password   |
|---------|-------------------|------------|
| Admin   | admin@gym.com     | admin123   |
| Staff   | staff@gym.com     | staff123   |
| Trainer | trainer@gym.com   | trainer123 |
| Member  | member@gym.com    | member123  |

New members get an app login with their phone number as the default password.

### What each role sees

- **Admin:** everything, including Settings and deleting records
- **Staff (front desk):** members, check-in, billing, plans, store, expenses, staff, lockers, reports, reminders
- **Trainer:** members, check-in, classes, leads, workout and diet plans, equipment, announcements
- **Member:** the member app only

## Production

```bash
npm run build   # builds the client into client/dist
npm start       # serves the API and the built app on http://localhost:5000
```

The server serves `client/dist` when it exists, so one Node process runs the whole product.

### Deploying

- Create a free MongoDB Atlas cluster and copy its connection string into `MONGO_URI`.
- Deploy to any Node host (Render, Railway, a VPS). Build command: `npm run install:all && npm run build`. Start command: `npm start`.
- Set the environment variables from `server/.env.example` on the host. Set `CLIENT_URL` to your public URL.
- Uploaded photos are stored in `server/uploads`. On hosts with temporary disks, attach a persistent volume to that folder.
- To host the client separately, set `VITE_API_URL` in `client/.env` (see `client/.env.example`).

## Environment variables

| Variable      | Purpose                                         |
|---------------|-------------------------------------------------|
| `PORT`        | API port (default 5000)                         |
| `MONGO_URI`   | MongoDB connection string                       |
| `JWT_SECRET`  | Secret used to sign login tokens                |
| `JWT_EXPIRES` | Login lifetime, for example `7d`                |
| `CLIENT_URL`  | Allowed origin for the browser app              |
| `TZ`          | Time zone for dates and the 7 AM reminder job (default `Asia/Kolkata`) |

## Customising for a gym

Log in as admin and open **Settings**: gym name, logo, address, contact, GST number and rate, invoice prefix and footer, UPI ID, WhatsApp templates and check-in rules. The public website, invoices and member app pick these up automatically. Brand colours live in `client/tailwind.config.js`.

## Project structure

```
client/                React app
  src/pages/           Admin screens, kiosk, invoice, public site
  src/pages/portal/    Member app
  src/components/      Layout, forms, charts, shared UI
server/
  src/routes/          REST API (auth, members, billing, attendance, classes, reports, portal, public...)
  src/models/          Mongoose models
  src/jobs/            Daily reminder job
  src/seed/            Demo data
  uploads/             Uploaded photos
```

## Not included yet

- Online payment gateway (Razorpay, Stripe) for paying invoices from the member app
- Automatic SMS or WhatsApp sending through a paid API (today messages open WhatsApp with the text filled in)
- Biometric or turnstile hardware integration
- Multiple branches under one account
