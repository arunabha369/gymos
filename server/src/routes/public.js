import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Plan, GymClass, Lead, Staff, Notification } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { getSettings } from '../utils/helpers.js';

// Public website data (no login) + enquiry form
const r = Router();
r.get('/info', asyncH(async (req, res) => {
  const [s, plans, classes, trainers] = await Promise.all([
    getSettings(),
    Plan.find({ active: true }).sort('type price'),
    GymClass.find({ active: true }).sort('dayOfWeek startTime').populate('trainer', 'name'),
    Staff.find({ active: true, role: 'trainer' }).select('name photo specializations bio rating'),
  ]);
  const { gymName, tagline, logo, phone, email, address, openingHours, website } = s;
  res.json({ gym: { gymName, tagline, logo, phone, email, address, openingHours, website }, plans, classes, trainers });
}));

r.post('/enquiry', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), asyncH(async (req, res) => {
  const { name, phone, email, interest, message } = req.body;
  if (!name || !phone) throw new HttpError(400, 'Name and phone are required');
  if (!/^[0-9+\-\s]{8,15}$/.test(phone)) throw new HttpError(400, 'Please enter a valid phone number');
  const lead = await Lead.create({ name: String(name).slice(0, 80), phone, email, interest, source: 'website', notes: message ? [{ text: String(message).slice(0, 500), by: 'Website' }] : [] });
  await Notification.create({ forRoles: ['admin', 'staff'], type: 'followup', title: 'New website enquiry', message: `${lead.name} (${lead.phone}) is interested in ${interest || 'joining'}.`, link: '/leads' });
  res.status(201).json({ ok: true });
}));
export default r;
