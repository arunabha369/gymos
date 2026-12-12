import { Router } from 'express';
import { Payment, Expense, Attendance, Member, Membership, Staff } from '../models/index.js';
import { asyncH } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { startOfDay, endOfDay, dayKey, addDays } from '../utils/helpers.js';

const r = Router();
r.use(allow('admin', 'staff'));

const group = (arr, keyFn, valFn = () => 1) => {
  const o = {};
  for (const x of arr) { const k = keyFn(x) || 'other'; o[k] = (o[k] || 0) + valFn(x); }
  return Object.entries(o).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
};

r.get('/summary', asyncH(async (req, res) => {
  const from = req.query.from ? startOfDay(req.query.from) : startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const to = req.query.to ? endOfDay(req.query.to) : endOfDay();
  const [payments, expenses, attendance, newMembers, memberships, staff, expiredInRange] = await Promise.all([
    Payment.find({ date: { $gte: from, $lte: to } }).populate('member', 'name memberCode').populate('membership', 'planName trainer'),
    Expense.find({ date: { $gte: from, $lte: to } }),
    Attendance.find({ checkIn: { $gte: from, $lte: to } }).select('day checkIn member'),
    Member.find({ joinDate: { $gte: from, $lte: to } }).select('name memberCode joinDate source phone'),
    Membership.find({ createdAt: { $gte: from, $lte: to } }).select('planName total trainer member startDate'),
    Staff.find().select('name role commissionPct salary'),
    Membership.find({ endDate: { $gte: from, $lte: to }, status: { $in: ['expired', 'active'] } }).select('member endDate'),
  ]);
  const revenue = payments.reduce((s, p) => s + p.amount, 0);
  const tax = payments.reduce((s, p) => s + (p.invoiceTotal ? (p.taxAmount || 0) * (p.amount / p.invoiceTotal) : 0), 0);
  const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);

  // daily series
  const days = [];
  for (let d = new Date(from); d <= to && days.length < 370; d = addDays(d, 1)) days.push(dayKey(d));
  const daily = days.map((d) => ({
    day: d,
    revenue: payments.filter((p) => dayKey(p.date) === d).reduce((s, p) => s + p.amount, 0),
    expenses: expenses.filter((e) => dayKey(e.date) === d).reduce((s, e) => s + e.amount, 0),
    visits: attendance.filter((a) => a.day === d).length,
  }));

  // renewals: memberships ending in range that have a newer membership
  let renewed = 0;
  for (const e of expiredInRange) {
    const n = await Membership.countDocuments({ member: e.member, startDate: { $gt: e.endDate }, status: { $ne: 'cancelled' } });
    if (n) renewed++;
  }
  const trainers = staff.filter((s) => s.role === 'trainer').map((t) => {
    const ms = memberships.filter((m) => String(m.trainer) === String(t._id));
    const sales = ms.reduce((s, m) => s + (m.total || 0), 0);
    return { name: t.name, memberships: ms.length, sales, commission: Math.round((sales * (t.commissionPct || 0)) / 100) };
  });
  const uniqueVisitors = new Set(attendance.map((a) => String(a.member))).size;

  res.json({
    range: { from, to },
    totals: { revenue, tax: Math.round(tax), expenses: expenseTotal, profit: revenue - expenseTotal, invoices: payments.length, visits: attendance.length, uniqueVisitors, newMembers: newMembers.length, newMemberships: memberships.length, expiring: expiredInRange.length, renewed, renewalRate: expiredInRange.length ? Math.round((renewed / expiredInRange.length) * 100) : 0 },
    daily,
    byMode: group(payments, (p) => p.mode, (p) => p.amount),
    byCategory: group(payments, (p) => p.category, (p) => p.amount),
    byPlan: group(memberships, (m) => m.planName, (m) => m.total || 0),
    expensesByCategory: group(expenses, (e) => e.category, (e) => e.amount),
    sources: group(newMembers, (m) => m.source),
    trainers,
    payments: payments.map((p) => ({ invoiceNo: p.invoiceNo, date: p.date, member: p.member?.name, code: p.member?.memberCode, category: p.category, mode: p.mode, amount: p.amount })),
    newMembers,
  });
}));

export default r;
