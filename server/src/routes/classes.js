import { Router } from 'express';
import { GymClass, Booking, Member } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF, MANAGERS } from '../middleware/auth.js';
import { crudRouter } from '../utils/crud.js';
import { dayKey } from '../utils/helpers.js';

const r = Router();

// Expanded weekly schedule: ?start=YYYY-MM-DD (defaults to today), 7 days
r.get('/schedule', asyncH(async (req, res) => {
  const start = req.query.start ? new Date(req.query.start) : new Date();
  start.setHours(0, 0, 0, 0);
  const days = Number(req.query.days) || 7;
  const classes = await GymClass.find({ active: true }).populate('trainer', 'name photo');
  const dates = Array.from({ length: days }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const keys = dates.map(dayKey);
  const bookings = await Booking.find({ date: { $in: keys }, status: { $in: ['booked', 'waitlist', 'attended'] } });
  const myMember = req.user.role === 'member' ? String(req.user.member) : null;
  const sessions = [];
  for (const d of dates) {
    const key = dayKey(d);
    for (const c of classes.filter((c) => c.dayOfWeek === d.getDay())) {
      const bs = bookings.filter((b) => String(b.gymClass) === String(c._id) && b.date === key);
      const booked = bs.filter((b) => b.status !== 'waitlist').length;
      const mine = myMember ? bs.find((b) => String(b.member) === myMember) : null;
      sessions.push({ ...c.toObject(), date: key, booked, waitlist: bs.length - booked, spotsLeft: Math.max(0, c.capacity - booked), myBooking: mine ? { _id: mine._id, status: mine.status } : null });
    }
  }
  sessions.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  res.json({ sessions });
}));

r.get('/:id/roster', allow(...STAFF), asyncH(async (req, res) => {
  const items = await Booking.find({ gymClass: req.params.id, date: req.query.date, status: { $ne: 'cancelled' } }).sort('createdAt').populate('member', 'name phone memberCode photo');
  res.json({ items });
}));

// Book a session (member books self; staff passes member)
r.post('/:id/book', asyncH(async (req, res) => {
  const memberId = req.user.role === 'member' ? req.user.member : req.body.member;
  const { date } = req.body;
  if (!memberId || !date) throw new HttpError(400, 'Member and date are required');
  const [c, member] = await Promise.all([GymClass.findById(req.params.id), Member.findById(memberId)]);
  if (!c) throw new HttpError(404, 'Class not found');
  if (!member) throw new HttpError(404, 'Member not found');
  if (member.status !== 'active') throw new HttpError(403, 'An active membership is needed to book classes');
  if (new Date(`${date}T00:00:00`).getDay() !== c.dayOfWeek) throw new HttpError(400, 'This class does not run on that day');
  if (date < dayKey()) throw new HttpError(400, 'You cannot book a past session');
  const existing = await Booking.findOne({ gymClass: c._id, member: memberId, date, status: { $in: ['booked', 'waitlist'] } });
  if (existing) throw new HttpError(409, existing.status === 'waitlist' ? 'Already on the waitlist' : 'Already booked');
  const booked = await Booking.countDocuments({ gymClass: c._id, date, status: { $in: ['booked', 'attended'] } });
  const status = booked >= c.capacity ? 'waitlist' : 'booked';
  const b = await Booking.create({ gymClass: c._id, member: memberId, date, status });
  res.status(201).json(b);
}));

r.post('/bookings/:bid/cancel', asyncH(async (req, res) => {
  const b = await Booking.findById(req.params.bid);
  if (!b) throw new HttpError(404, 'Booking not found');
  if (req.user.role === 'member' && String(b.member) !== String(req.user.member)) throw new HttpError(403, 'Not your booking');
  const wasBooked = b.status === 'booked';
  b.status = 'cancelled'; await b.save();
  if (wasBooked) {
    const next = await Booking.findOne({ gymClass: b.gymClass, date: b.date, status: 'waitlist' }).sort('createdAt');
    if (next) { next.status = 'booked'; await next.save(); }
  }
  res.json(b);
}));

r.post('/bookings/:bid/status', allow(...STAFF), asyncH(async (req, res) => {
  const { status } = req.body;
  if (!['attended', 'no_show', 'booked'].includes(status)) throw new HttpError(400, 'Invalid status');
  const b = await Booking.findByIdAndUpdate(req.params.bid, { status }, { new: true });
  res.json(b);
}));

r.use('/', crudRouter(GymClass, { populate: { path: 'trainer', select: 'name photo' }, sort: 'dayOfWeek startTime', filters: ['dayOfWeek', 'trainer', 'active'], readRoles: ['admin', 'staff', 'trainer', 'member'], writeRoles: MANAGERS,
  afterDelete: (doc) => Booking.deleteMany({ gymClass: doc._id }) }));

export default r;
