import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  Member, User, Membership, Payment, Attendance, Measurement, Assignment, Booking, Locker,
} from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF, MANAGERS } from '../middleware/auth.js';
import { upload, saveUpload } from '../middleware/upload.js';
import { nextMemberCode, refreshMemberStatus, escapeRegex, addDays } from '../utils/helpers.js';
import { createMembership } from '../utils/billing.js';

const r = Router();

r.get('/', allow(...STAFF), asyncH(async (req, res) => {
  const { q, status, trainer, gender, expiring, page = 1, limit = 50, sort = '-createdAt' } = req.query;
  const f = {};
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); f.$or = [{ name: rx }, { phone: rx }, { email: rx }, { memberCode: rx }]; }
  if (status) f.status = status;
  if (trainer) f.trainer = trainer;
  if (gender) f.gender = gender;
  if (expiring) f.expiryDate = { $gte: new Date(), $lte: addDays(new Date(), Number(expiring)) };
  if (req.user.role === 'trainer' && req.user.staff) f.trainer = req.user.staff;
  const lim = Math.min(500, Number(limit));
  const [items, total, counts] = await Promise.all([
    Member.find(f).sort(sort).skip((page - 1) * lim).limit(lim).populate('trainer', 'name').populate('currentMembership', 'planName endDate due status'),
    Member.countDocuments(f),
    Promise.all(['active', 'expired', 'frozen', 'inactive'].map((s) => Member.countDocuments({ status: s }))),
  ]);
  res.json({ items, total, page: Number(page), pages: Math.ceil(total / lim), counts: { active: counts[0], expired: counts[1], frozen: counts[2], inactive: counts[3] } });
}));

r.get('/lookup/:code', allow(...STAFF), asyncH(async (req, res) => {
  const m = await Member.findOne({ memberCode: req.params.code.toUpperCase() }).populate('currentMembership', 'planName endDate due');
  if (!m) throw new HttpError(404, 'No member with that code');
  res.json(m);
}));

r.get('/:id', allow(...STAFF), asyncH(async (req, res) => {
  const id = req.params.id;
  const member = await Member.findById(id).populate('trainer', 'name phone photo').populate('currentMembership');
  if (!member) throw new HttpError(404, 'Member not found');
  const [memberships, payments, attendance, measurements, assignments, bookings, locker, visits] = await Promise.all([
    Membership.find({ member: id }).sort('-startDate').populate('plan', 'name type color'),
    Payment.find({ member: id }).sort('-date'),
    Attendance.find({ member: id }).sort('-checkIn').limit(60),
    Measurement.find({ member: id }).sort('date'),
    Assignment.find({ member: id, active: true }).populate('workoutPlan').populate('dietPlan'),
    Booking.find({ member: id }).sort('-date').limit(20).populate({ path: 'gymClass', populate: { path: 'trainer', select: 'name' } }),
    Locker.findOne({ member: id }),
    Attendance.countDocuments({ member: id }),
  ]);
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
  const totalDue = memberships.filter((m) => m.status !== 'cancelled').reduce((s, m) => s + (m.due || 0), 0);
  res.json({ member, memberships, payments, attendance, measurements, assignments, bookings, locker, stats: { totalPaid, totalDue, visits } });
}));

r.post('/', allow(...MANAGERS), asyncH(async (req, res) => {
  const { planId, startDate, discount, payAmount, mode, reference, includeAdmission, createLogin, password, ...data } = req.body;
  if (!data.name || !data.phone) throw new HttpError(400, 'Name and phone are required');
  if (data.email) {
    const exists = await Member.findOne({ email: data.email.toLowerCase() });
    if (exists) throw new HttpError(409, 'A member with this email already exists');
  }
  if (!data.trainer) delete data.trainer;
  const member = await Member.create({ ...data, memberCode: await nextMemberCode() });
  if (createLogin && data.email) {
    const exists = await User.findOne({ email: data.email.toLowerCase() });
    if (!exists) {
      const u = await User.create({ name: data.name, email: data.email, phone: data.phone, role: 'member', member: member._id, password: await bcrypt.hash(password || data.phone, 10) });
      member.user = u._id;
      await member.save();
    }
  }
  let result = {};
  if (planId) result = await createMembership({ memberId: member._id, planId, startDate, discount, payAmount, mode, reference, includeAdmission, userId: req.user._id });
  res.status(201).json({ member: await Member.findById(member._id), ...result });
}));

r.put('/:id', allow(...MANAGERS), asyncH(async (req, res) => {
  const data = { ...req.body };
  delete data._id; delete data.memberCode; delete data.status; delete data.currentMembership; delete data.user;
  if (data.trainer === '') data.trainer = null;
  const m = await Member.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!m) throw new HttpError(404, 'Member not found');
  if (m.user) await User.findByIdAndUpdate(m.user, { name: m.name, phone: m.phone });
  res.json(m);
}));

r.post('/:id/photo', allow(...MANAGERS), upload.single('photo'), asyncH(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please upload a PNG, JPG or WEBP image under 3 MB');
  const m = await Member.findByIdAndUpdate(req.params.id, { photo: await saveUpload(req.file) }, { new: true });
  if (m?.user) await User.findByIdAndUpdate(m.user, { avatar: m.photo });
  res.json(m);
}));

r.post('/:id/login', allow(...MANAGERS), asyncH(async (req, res) => {
  const m = await Member.findById(req.params.id);
  if (!m) throw new HttpError(404, 'Member not found');
  if (!m.email) throw new HttpError(400, 'Add an email to this member first');
  const pwd = req.body.password || m.phone;
  let u = m.user ? await User.findById(m.user) : await User.findOne({ email: m.email });
  if (u && u.role !== 'member') throw new HttpError(409, 'That email belongs to a staff account');
  if (u) { u.password = await bcrypt.hash(pwd, 10); u.member = m._id; await u.save(); }
  else u = await User.create({ name: m.name, email: m.email, phone: m.phone, role: 'member', member: m._id, password: await bcrypt.hash(pwd, 10) });
  m.user = u._id; await m.save();
  res.json({ ok: true, email: u.email });
}));

r.delete('/:id', allow('admin'), asyncH(async (req, res) => {
  const m = await Member.findByIdAndDelete(req.params.id);
  if (!m) throw new HttpError(404, 'Member not found');
  await Promise.all([
    Membership.deleteMany({ member: m._id }), Attendance.deleteMany({ member: m._id }), Measurement.deleteMany({ member: m._id }),
    Assignment.deleteMany({ member: m._id }), Booking.deleteMany({ member: m._id }),
    Locker.updateMany({ member: m._id }, { $set: { member: null, status: 'available', assignedAt: null, expiresAt: null } }),
    m.user ? User.findByIdAndDelete(m.user) : null,
  ]);
  res.json({ ok: true });
}));

r.post('/:id/refresh', allow(...STAFF), asyncH(async (req, res) => res.json({ status: await refreshMemberStatus(req.params.id) })));

export default r;
