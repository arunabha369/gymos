import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  Plan, Staff, WorkoutPlan, DietPlan, Assignment, Measurement, Lead, Equipment, Expense, Product,
  Locker, Announcement, Member, User,
} from '../models/index.js';
import { crudRouter } from '../utils/crud.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF, MANAGERS } from '../middleware/auth.js';
import { upload, saveUpload } from '../middleware/upload.js';
import { nextMemberCode, round2 } from '../utils/helpers.js';
import { createMembership } from '../utils/billing.js';

export const plans = crudRouter(Plan, { sort: 'type price', filters: ['type', 'active'], readRoles: ['admin', 'staff', 'trainer', 'member'], writeRoles: ['admin'] });

// ---- Staff ----
export const staff = Router();
staff.post('/:id/photo', allow(...MANAGERS), upload.single('photo'), asyncH(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Upload a PNG/JPG/WEBP under 3 MB');
  res.json(await Staff.findByIdAndUpdate(req.params.id, { photo: await saveUpload(req.file) }, { new: true }));
}));
staff.post('/:id/login', allow('admin'), asyncH(async (req, res) => {
  const s = await Staff.findById(req.params.id);
  if (!s?.email) throw new HttpError(400, 'Add an email to this staff member first');
  const role = s.role === 'trainer' ? 'trainer' : 'staff';
  const pwd = req.body.password;
  if (!pwd || pwd.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  let u = await User.findOne({ email: s.email.toLowerCase() });
  if (u && u.role === 'member') throw new HttpError(409, 'That email belongs to a member account');
  if (u) { u.password = await bcrypt.hash(pwd, 10); u.staff = s._id; await u.save(); }
  else u = await User.create({ name: s.name, email: s.email, phone: s.phone, role, staff: s._id, password: await bcrypt.hash(pwd, 10) });
  s.user = u._id; await s.save();
  res.json({ ok: true, email: u.email, role: u.role });
}));
staff.use('/', crudRouter(Staff, { searchFields: ['name', 'phone', 'email'], sort: 'name', filters: ['role', 'active'], writeRoles: ['admin'] }));

// ---- Training ----
export const workouts = crudRouter(WorkoutPlan, { searchFields: ['name', 'goal'], filters: ['level', 'goal'], writeRoles: STAFF, beforeSave: (b, req) => ({ ...b, createdBy: b.createdBy || req.user._id }) });
export const diets = crudRouter(DietPlan, { searchFields: ['name', 'goal'], filters: ['preference'], writeRoles: STAFF, beforeSave: (b, req) => ({ ...b, createdBy: b.createdBy || req.user._id }) });
export const assignments = crudRouter(Assignment, {
  searchFields: [], filters: ['member', 'kind', 'active'], writeRoles: STAFF,
  populate: [{ path: 'member', select: 'name memberCode photo' }, { path: 'workoutPlan', select: 'name' }, { path: 'dietPlan', select: 'name' }],
  beforeSave: async (b, req, id) => {
    if (!id && b.member && b.kind) await Assignment.updateMany({ member: b.member, kind: b.kind, active: true }, { $set: { active: false } });
    return { ...b, assignedBy: req.user._id };
  },
});
export const measurements = crudRouter(Measurement, {
  searchFields: [], filters: ['member'], writeRoles: STAFF, sort: 'date',
  beforeSave: (b) => {
    if (b.weight && b.height) b.bmi = round2(b.weight / ((b.height / 100) ** 2));
    return b;
  },
});

// ---- Leads / CRM ----
export const leads = Router();
leads.post('/:id/note', allow(...STAFF), asyncH(async (req, res) => {
  const l = await Lead.findById(req.params.id);
  if (!l) throw new HttpError(404, 'Lead not found');
  l.notes.push({ text: req.body.text, by: req.user.name });
  if (req.body.followUpDate) l.followUpDate = req.body.followUpDate;
  if (l.status === 'new') l.status = 'contacted';
  await l.save();
  res.json(l);
}));
leads.post('/:id/convert', allow(...MANAGERS), asyncH(async (req, res) => {
  const l = await Lead.findById(req.params.id);
  if (!l) throw new HttpError(404, 'Lead not found');
  if (l.convertedMember) throw new HttpError(409, 'Already converted');
  const m = await Member.create({ name: l.name, phone: l.phone, email: l.email || undefined, source: l.source, memberCode: await nextMemberCode(), gender: req.body.gender || 'male' });
  let out = {};
  if (req.body.planId) out = await createMembership({ memberId: m._id, planId: req.body.planId, payAmount: req.body.payAmount, mode: req.body.mode, includeAdmission: true, userId: req.user._id });
  l.status = 'converted'; l.convertedMember = m._id; await l.save();
  res.json({ lead: l, member: m, ...out });
}));
leads.use('/', crudRouter(Lead, { searchFields: ['name', 'phone', 'email'], filters: ['status', 'source', 'assignedTo'], writeRoles: STAFF, populate: { path: 'assignedTo', select: 'name' } }));

// ---- Operations ----
export const equipment = crudRouter(Equipment, { searchFields: ['name', 'brand', 'category'], filters: ['condition', 'category'], sort: 'name' });
export const expenses = crudRouter(Expense, { searchFields: ['title', 'vendor'], filters: ['category'], sort: '-date', readRoles: ['admin', 'staff'], beforeSave: (b, req) => ({ ...b, createdBy: req.user._id }) });
export const products = crudRouter(Product, { searchFields: ['name', 'sku', 'category'], filters: ['category', 'active'], sort: 'name' });

export const lockers = Router();
lockers.post('/:id/assign', allow(...MANAGERS), asyncH(async (req, res) => {
  const { member, months = 1 } = req.body;
  const l = await Locker.findById(req.params.id);
  if (!l) throw new HttpError(404, 'Locker not found');
  if (l.status === 'occupied') throw new HttpError(409, 'Locker is already occupied');
  const exp = new Date(); exp.setMonth(exp.getMonth() + Number(months));
  Object.assign(l, { member, assignedAt: new Date(), expiresAt: exp, status: 'occupied' });
  await l.save();
  res.json(await l.populate('member', 'name memberCode photo'));
}));
lockers.post('/:id/release', allow(...MANAGERS), asyncH(async (req, res) => {
  const l = await Locker.findByIdAndUpdate(req.params.id, { member: null, assignedAt: null, expiresAt: null, status: 'available' }, { new: true });
  res.json(l);
}));
lockers.use('/', crudRouter(Locker, { searchFields: ['number'], filters: ['status', 'size'], sort: 'number', populate: { path: 'member', select: 'name memberCode photo phone' } }));

export const announcements = crudRouter(Announcement, {
  searchFields: ['title'], sort: '-pinned -createdAt', readRoles: ['admin', 'staff', 'trainer', 'member'],
  populate: { path: 'createdBy', select: 'name' }, beforeSave: (b, req) => ({ ...b, createdBy: req.user._id }),
});
