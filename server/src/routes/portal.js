import { Router } from 'express';
import {
  Member, Membership, Payment, Attendance, Measurement, Assignment, Booking, Announcement,
} from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { round2, refreshMemberStatus } from '../utils/helpers.js';

// Member self-service
const r = Router();
r.use(allow('member'));
r.use((req, res, next) => (req.user.member ? next() : next(new HttpError(400, 'No member profile linked to this login'))));

r.get('/me', asyncH(async (req, res) => {
  const id = req.user.member;
  await refreshMemberStatus(id);
  const [member, memberships, payments, attendance, measurements, assignments, bookings, announcements] = await Promise.all([
    Member.findById(id).populate('trainer', 'name phone photo specializations').populate('currentMembership'),
    Membership.find({ member: id }).sort('-startDate'),
    Payment.find({ member: id }).sort('-date'),
    Attendance.find({ member: id }).sort('-checkIn').limit(120),
    Measurement.find({ member: id }).sort('date'),
    Assignment.find({ member: id, active: true }).populate('workoutPlan').populate('dietPlan'),
    Booking.find({ member: id, status: { $in: ['booked', 'waitlist'] } }).sort('date').populate({ path: 'gymClass', populate: { path: 'trainer', select: 'name' } }),
    Announcement.find({ audience: { $in: ['all', 'members'] } }).sort('-pinned -createdAt').limit(10),
  ]);
  // streak: consecutive days with a visit ending today/yesterday
  const days = new Set(attendance.map((a) => a.day));
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  let streak = 0; const d = new Date();
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  while (days.has(key(d))) { streak++; d.setDate(d.getDate() - 1); }
  const monthVisits = attendance.filter((a) => new Date(a.checkIn).getMonth() === new Date().getMonth() && new Date(a.checkIn).getFullYear() === new Date().getFullYear()).length;
  res.json({ member, memberships, payments, attendance, measurements, assignments, bookings: bookings.filter((b) => b.gymClass), announcements, stats: { streak, monthVisits, totalVisits: attendance.length } });
}));

r.post('/measurements', asyncH(async (req, res) => {
  const b = { ...req.body, member: req.user.member };
  if (b.weight && b.height) b.bmi = round2(b.weight / ((b.height / 100) ** 2));
  res.status(201).json(await Measurement.create(b));
}));

r.put('/profile', asyncH(async (req, res) => {
  const { phone, address, emergencyContact, goal } = req.body;
  const m = await Member.findByIdAndUpdate(req.user.member, { ...(phone && { phone }), ...(address !== undefined && { address }), ...(emergencyContact && { emergencyContact }), ...(goal && { goal }) }, { new: true });
  res.json(m);
}));

export default r;
