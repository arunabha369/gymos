import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';

// Staff logins management (admin only)
const r = Router();
r.use(allow('admin'));
r.get('/', asyncH(async (req, res) => {
  const items = await User.find({ role: { $ne: 'member' } }).sort('name').populate('staff', 'name role');
  res.json({ items });
}));
r.post('/', asyncH(async (req, res) => {
  const { name, email, phone, role = 'staff', password, staff } = req.body;
  if (!password || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (role === 'member') throw new HttpError(400, 'Create members from the Members page');
  const u = await User.create({ name, email, phone, role, staff, password: await bcrypt.hash(password, 10) });
  res.status(201).json(u);
}));
r.put('/:id', asyncH(async (req, res) => {
  const { name, phone, role, active, password, staff } = req.body;
  const u = await User.findById(req.params.id);
  if (!u) throw new HttpError(404, 'Not found');
  if (String(u._id) === String(req.user._id) && (active === false || (role && role !== 'admin'))) throw new HttpError(400, 'You cannot disable or demote yourself');
  Object.assign(u, { ...(name && { name }), ...(phone !== undefined && { phone }), ...(role && { role }), ...(active !== undefined && { active }), ...(staff !== undefined && { staff: staff || null }) });
  if (password) u.password = await bcrypt.hash(password, 10);
  await u.save();
  res.json(u);
}));
r.delete('/:id', asyncH(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new HttpError(400, 'You cannot delete yourself');
  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));
export default r;
