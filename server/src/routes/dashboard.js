import { Router } from 'express';
import {
  Member, Payment, Expense, Attendance, Membership, Lead, GymClass, Booking, Staff, Product, Equipment,
} from '../models/index.js';
import { asyncH } from '../middleware/error.js';
import { allow, STAFF } from '../middleware/auth.js';
import { startOfDay, endOfDay, addDays, dayKey } from '../utils/helpers.js';

const r = Router();
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const lastMonths = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - i)); return monthKey(d); });

r.get('/', allow(...STAFF), asyncH(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const yearAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const [
    totalMembers, active, expired, frozen, newThisMonth, newPrevMonth,
    payments12, expenses12, att30, todayAtt, expiring, dues, leads, todaysClasses, staffCount, members, lowStock, serviceDue,
  ] = await Promise.all([
    Member.countDocuments(), Member.countDocuments({ status: 'active' }), Member.countDocuments({ status: 'expired' }), Member.countDocuments({ status: 'frozen' }),
    Member.countDocuments({ joinDate: { $gte: monthStart } }), Member.countDocuments({ joinDate: { $gte: prevMonthStart, $lt: monthStart } }),
    Payment.find({ date: { $gte: yearAgo } }).select('amount date mode category').populate('member', 'name photo memberCode'),
    Expense.find({ date: { $gte: yearAgo } }).select('amount date category'),
    Attendance.find({ checkIn: { $gte: startOfDay(addDays(now, -29)) } }).select('checkIn day'),
    Attendance.find({ day: dayKey() }).sort('-checkIn').limit(8).populate('member', 'name photo memberCode'),
    Member.find({ status: 'active', expiryDate: { $gte: startOfDay(), $lte: endOfDay(addDays(now, 7)) } }).sort('expiryDate').limit(8).populate('currentMembership', 'planName'),
    Membership.find({ due: { $gt: 0 }, status: { $ne: 'cancelled' } }).select('due'),
    Lead.find().select('status createdAt'),
    GymClass.find({ dayOfWeek: now.getDay(), active: true }).sort('startTime').populate('trainer', 'name'),
    Staff.countDocuments({ active: true }),
    Member.find().select('joinDate gender dob name photo'),
    Product.find({ active: true }).select('name stock lowStockAt'),
    Equipment.countDocuments({ condition: { $in: ['needs_service', 'out_of_order'] } }),
  ]);
  const activeMs = await Membership.find({ status: 'active' }).select('planName');

  const months = lastMonths(12);
  const revenue = months.map((m) => ({ month: m, revenue: 0, expenses: 0 }));
  for (const p of payments12) { const x = revenue.find((r) => r.month === monthKey(new Date(p.date))); if (x) x.revenue += p.amount; }
  for (const e of expenses12) { const x = revenue.find((r) => r.month === monthKey(new Date(e.date))); if (x) x.expenses += e.amount; }
  revenue.forEach((r) => { r.profit = r.revenue - r.expenses; });
  const growth = months.map((m) => ({ month: m, joined: members.filter((x) => monthKey(new Date(x.joinDate)) === m).length }));

  const thisMonthRevenue = revenue[11].revenue, prevMonthRevenue = revenue[10].revenue;
  const todayRevenue = payments12.filter((p) => dayKey(p.date) === dayKey()).reduce((s, p) => s + p.amount, 0);

  const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(now, -13 + i)));
  const attendance = days.map((d) => ({ day: d, count: att30.filter((a) => a.day === d).length }));
  const peak = Array.from({ length: 18 }, (_, i) => ({ hour: i + 5, count: 0 }));
  for (const a of att30) { const h = new Date(a.checkIn).getHours(); const x = peak.find((p) => p.hour === h); if (x) x.count++; }

  const planMix = {};
  for (const m of activeMs) planMix[m.planName] = (planMix[m.planName] || 0) + 1;
  const modeMix = {};
  for (const p of payments12.filter((p) => new Date(p.date) >= monthStart)) modeMix[p.mode] = (modeMix[p.mode] || 0) + p.amount;
  const pipeline = ['new', 'contacted', 'trial', 'negotiation', 'converted', 'lost'].map((s) => ({ status: s, count: leads.filter((l) => l.status === s).length }));
  const birthdays = members.filter((m) => m.dob && new Date(m.dob).getDate() === now.getDate() && new Date(m.dob).getMonth() === now.getMonth());
  const recentPayments = [...payments12].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);

  const classesToday = await Promise.all(todaysClasses.map(async (c) => ({ ...c.toObject(), booked: await Booking.countDocuments({ gymClass: c._id, date: dayKey(), status: { $in: ['booked', 'attended'] } }) })));

  res.json({
    kpis: {
      totalMembers, active, expired, frozen, newThisMonth, newPrevMonth, staffCount,
      thisMonthRevenue, prevMonthRevenue, todayRevenue, todayCheckIns: await Attendance.countDocuments({ day: dayKey() }),
      totalDue: dues.reduce((s, d) => s + d.due, 0), openLeads: leads.filter((l) => !['converted', 'lost'].includes(l.status)).length,
      expiringSoon: expiring.length, lowStock: lowStock.filter((p) => p.stock <= p.lowStockAt).length, serviceDue,
      retention: totalMembers ? Math.round((active / Math.max(1, active + expired)) * 100) : 0,
    },
    revenue, growth, attendance, peak,
    planMix: Object.entries(planMix).map(([name, value]) => ({ name, value })),
    modeMix: Object.entries(modeMix).map(([name, value]) => ({ name, value })),
    pipeline, birthdays, recentPayments, todayAtt, expiring, classesToday,
    gender: ['male', 'female', 'other'].map((g) => ({ name: g, value: members.filter((m) => m.gender === g).length })),
  });
}));

r.get('/search', allow(...STAFF), asyncH(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ members: [], leads: [] });
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [members, leads, staff] = await Promise.all([
    Member.find({ $or: [{ name: rx }, { phone: rx }, { memberCode: rx }, { email: rx }] }).limit(6).select('name phone memberCode photo status'),
    Lead.find({ $or: [{ name: rx }, { phone: rx }] }).limit(4).select('name phone status'),
    Staff.find({ name: rx }).limit(3).select('name role photo'),
  ]);
  res.json({ members, leads, staff });
}));

export default r;
