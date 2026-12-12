import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { protect } from '../middleware/auth.js';

const r = Router();
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
const publicUser = (u) => ({ _id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, avatar: u.avatar, member: u.member, staff: u.staff });

r.post('/login', asyncH(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) throw new HttpError(401, 'Invalid email or password');
  if (!user.active) throw new HttpError(403, 'This account is disabled');
  user.lastLogin = new Date();
  await user.save();
  res.json({ token: sign(user), user: publicUser(user) });
}));

r.get('/me', protect, asyncH(async (req, res) => res.json(publicUser(req.user))));

r.put('/me', protect, asyncH(async (req, res) => {
  const { name, phone, avatar } = req.body;
  Object.assign(req.user, { ...(name && { name }), ...(phone && { phone }), ...(avatar !== undefined && { avatar }) });
  await req.user.save();
  res.json(publicUser(req.user));
}));

r.put('/password', protect, asyncH(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(currentPassword || '', user.password))) throw new HttpError(400, 'Current password is incorrect');
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ ok: true });
}));

export default r;
