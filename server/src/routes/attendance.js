import { Router } from 'express';
import { Attendance, Member, Membership } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF } from '../middleware/auth.js';
import { dayKey, startOfDay, endOfDay, getSettings, refreshMemberStatus } from '../utils/helpers.js';

const r = Router();

export async function doCheckIn({ code, memberId, method = 'manual' }) {
  const member = memberId ? await Member.findById(memberId) : await Member.findOne({ memberCode: String(code || '').trim().toUpperCase() });
  if (!member) throw new HttpError(404, 'Member not found. Check the code and try again.');
  await refreshMemberStatus(member._id);
  const fresh = await Member.findById(member._id).populate('currentMembership', 'planName endDate due sessionsUsed');
  const settings = await getSettings();
  if (settings.blockExpiredCheckIn && fresh.status !== 'active') {
    const why = fresh.status === 'frozen' ? 'membership is frozen' : fresh.status === 'expired' ? 'membership has expired' : 'has no active membership';
    const e = new HttpError(403, `${fresh.name}'s ${why}.`); e.member = fresh; throw e;
  }
  const today = dayKey();
  const open = await Attendance.findOne({ member: member._id, day: today, checkOut: null });
  if (open) return { attendance: open, member: fresh, already: true };
  const a = await Attendance.create({ member: member._id, method, day: today });
  fresh.lastCheckIn = a.checkIn; await fresh.save();
  if (fresh.currentMembership) await Membership.findByIdAndUpdate(fresh.currentMembership._id, { $inc: { sessionsUsed: 1 } });
  return { attendance: a, member: fresh, already: false };
}

r.post('/checkin', allow(...STAFF), asyncH(async (req, res) => {
  try {
    res.status(201).json(await doCheckIn(req.body));
  } catch (e) {
    if (e.member) return res.status(e.status).json({ message: e.message, member: e.member });
    throw e;
  }
}));

r.post('/:id/checkout', allow(...STAFF), asyncH(async (req, res) => {
  const a = await Attendance.findByIdAndUpdate(req.params.id, { checkOut: new Date() }, { new: true });
  if (!a) throw new HttpError(404, 'Not found');
  res.json(a);
}));

r.get('/today', allow(...STAFF), asyncH(async (req, res) => {
  const items = await Attendance.find({ day: dayKey() }).sort('-checkIn').populate('member', 'name memberCode photo phone status');
  res.json({ items: items.filter((a) => a.member), inside: items.filter((a) => !a.checkOut && a.member).length });
}));

r.get('/', allow(...STAFF), asyncH(async (req, res) => {
  const from = req.query.from ? startOfDay(req.query.from) : startOfDay(new Date(Date.now() - 6 * 86400000));
  const to = req.query.to ? endOfDay(req.query.to) : endOfDay();
  const f = { checkIn: { $gte: from, $lte: to } };
  if (req.query.member) f.member = req.query.member;
  const items = await Attendance.find(f).sort('-checkIn').limit(1000).populate('member', 'name memberCode photo');
  const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0 }));
  const byDay = {};
  for (const a of items) { byHour[new Date(a.checkIn).getHours()].count++; byDay[a.day] = (byDay[a.day] || 0) + 1; }
  res.json({ items: items.filter((a) => a.member), byHour, byDay });
}));

r.delete('/:id', allow('admin', 'staff'), asyncH(async (req, res) => {
  await Attendance.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

export default r;
