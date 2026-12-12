import { Router } from 'express';
import { Notification } from '../models/index.js';
import { asyncH } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { runReminders } from '../jobs/reminders.js';

const r = Router();
const mine = (u) => ({ $or: [{ user: u._id }, { forRoles: u.role }] });

r.get('/', asyncH(async (req, res) => {
  const items = await Notification.find(mine(req.user)).sort('-createdAt').limit(50);
  const out = items.map((n) => ({ ...n.toObject(), read: n.readBy.some((id) => String(id) === String(req.user._id)) }));
  res.json({ items: out, unread: out.filter((n) => !n.read).length });
}));
r.post('/read-all', asyncH(async (req, res) => {
  await Notification.updateMany(mine(req.user), { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}));
r.post('/:id/read', asyncH(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}));
r.post('/run', allow('admin', 'staff'), asyncH(async (req, res) => { await runReminders(); res.json({ ok: true }); }));
export default r;
