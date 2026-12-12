import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { rateLimit } from 'express-rate-limit';
import { protect } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/error.js';
import auth from './routes/auth.js';
import users from './routes/users.js';
import members from './routes/members.js';
import memberships from './routes/memberships.js';
import payments from './routes/payments.js';
import attendance from './routes/attendance.js';
import classes from './routes/classes.js';
import notifications from './routes/notifications.js';
import dashboard from './routes/dashboard.js';
import reports from './routes/reports.js';
import portal from './routes/portal.js';
import publicRoutes from './routes/public.js';
import settings from './routes/settings.js';
import * as res from './routes/resources.js';
import { File } from './models/index.js';
import { runReminders } from './jobs/reminders.js';

const here = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL?.split(',') || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(here, '..', 'uploads'), { maxAge: '7d' }));

app.get('/api/health', (req, r) => r.json({ ok: true, time: new Date() }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }));
app.use('/api/auth', auth);
app.use('/api/public', publicRoutes);

// Uploaded images (photos, logo)
app.get('/api/files/:id', async (req, r, next) => {
  try {
    const f = /^[a-f0-9]{24}$/.test(req.params.id) && (await File.findById(req.params.id));
    if (!f) return r.status(404).end();
    r.set({ 'Content-Type': f.contentType, 'Cache-Control': 'public, max-age=604800, immutable' }).send(f.data);
  } catch (e) { next(e); }
});

// Daily reminders on serverless hosts (Vercel Cron calls this with CRON_SECRET)
app.get('/api/cron/reminders', async (req, r, next) => {
  if (!process.env.CRON_SECRET || req.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return r.status(401).json({ message: 'Unauthorized' });
  try { await runReminders(); r.json({ ok: true }); } catch (e) { next(e); }
});

app.use('/api', protect);
app.use('/api/users', users);
app.use('/api/members', members);
app.use('/api/memberships', memberships);
app.use('/api/payments', payments);
app.use('/api/attendance', attendance);
app.use('/api/classes', classes);
app.use('/api/notifications', notifications);
app.use('/api/dashboard', dashboard);
app.use('/api/reports', reports);
app.use('/api/portal', portal);
app.use('/api/settings', settings);
app.use('/api/plans', res.plans);
app.use('/api/staff', res.staff);
app.use('/api/workouts', res.workouts);
app.use('/api/diets', res.diets);
app.use('/api/assignments', res.assignments);
app.use('/api/measurements', res.measurements);
app.use('/api/leads', res.leads);
app.use('/api/equipment', res.equipment);
app.use('/api/expenses', res.expenses);
app.use('/api/products', res.products);
app.use('/api/lockers', res.lockers);
app.use('/api/announcements', res.announcements);
app.use('/api', notFound);

// Serve the built React app in production
const dist = path.join(here, '..', '..', 'client', 'dist');
if (!process.env.VERCEL && fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|uploads).*/, (req, r) => r.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);
export default app;
