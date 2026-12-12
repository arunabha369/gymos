import { Router } from 'express';
import { Payment, Membership, Product, Member } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF, MANAGERS } from '../middleware/auth.js';
import { payMembershipDue } from '../utils/billing.js';
import { nextInvoiceNo, round2, getSettings, escapeRegex } from '../utils/helpers.js';

const r = Router();

r.get('/', allow(...STAFF), asyncH(async (req, res) => {
  const { from, to, mode, category, member, q } = req.query;
  const f = {};
  if (from || to) { f.date = {}; if (from) f.date.$gte = new Date(from); if (to) { const t = new Date(to); t.setHours(23, 59, 59, 999); f.date.$lte = t; } }
  if (mode) f.mode = mode;
  if (category) f.category = category;
  if (member) f.member = member;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const ms = await Member.find({ $or: [{ name: rx }, { phone: rx }, { memberCode: rx }] }).select('_id');
    f.$or = [{ invoiceNo: rx }, { member: { $in: ms.map((m) => m._id) } }];
  }
  const items = await Payment.find(f).sort('-date').limit(Number(req.query.limit) || 300).populate('member', 'name phone memberCode photo');
  const total = items.reduce((s, p) => s + p.amount, 0);
  res.json({ items, total });
}));

r.get('/dues', allow(...STAFF), asyncH(async (req, res) => {
  const items = await Membership.find({ due: { $gt: 0 }, status: { $ne: 'cancelled' } }).sort('-due').populate('member', 'name phone memberCode photo');
  const list = items.filter((m) => m.member);
  res.json({ items: list, total: list.reduce((s, m) => s + m.due, 0) });
}));

r.get('/:id', asyncH(async (req, res) => {
  const p = await Payment.findById(req.params.id).populate('member').populate('membership').populate('receivedBy', 'name');
  if (!p) throw new HttpError(404, 'Invoice not found');
  if (req.user.role === 'member' && String(p.member?._id) !== String(req.user.member)) throw new HttpError(403, 'Not your invoice');
  res.json({ payment: p, settings: await getSettings() });
}));

// Pay a membership due
r.post('/due', allow(...MANAGERS), asyncH(async (req, res) => {
  const p = await payMembershipDue({ ...req.body, userId: req.user._id });
  res.status(201).json(p);
}));

// Misc sale (products, locker, PT etc.)
r.post('/', allow(...MANAGERS), asyncH(async (req, res) => {
  const { member, items = [], discount = 0, mode = 'cash', reference, category = 'other', notes, taxPct } = req.body;
  if (!items.length) throw new HttpError(400, 'Add at least one item');
  const lines = [];
  for (const it of items) {
    let { description, qty = 1, rate, product } = it;
    if (product) {
      const p = await Product.findById(product);
      if (!p) throw new HttpError(404, 'Product not found');
      if (p.stock < qty) throw new HttpError(400, `Only ${p.stock} of ${p.name} in stock`);
      p.stock -= qty; await p.save();
      description = description || p.name; rate = rate ?? p.price;
    }
    lines.push({ description, qty: Number(qty), rate: Number(rate), amount: round2(Number(qty) * Number(rate)) });
  }
  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const base = Math.max(0, subtotal - Number(discount));
  const tp = taxPct ?? (await getSettings()).defaultTaxPct;
  const taxAmount = round2((base * Number(tp)) / 100);
  const total = round2(base + taxAmount);
  const p = await Payment.create({
    invoiceNo: await nextInvoiceNo(), member: member || undefined, items: lines, subtotal, discount: Number(discount), taxPct: Number(tp),
    taxAmount, invoiceTotal: total, amount: total, mode, reference, category, notes, receivedBy: req.user._id,
  });
  res.status(201).json(p);
}));

r.delete('/:id', allow('admin'), asyncH(async (req, res) => {
  const p = await Payment.findByIdAndDelete(req.params.id);
  if (!p) throw new HttpError(404, 'Not found');
  if (p.membership) {
    const ms = await Membership.findById(p.membership);
    if (ms) { ms.paid = round2(Math.max(0, ms.paid - p.amount)); ms.due = round2(ms.total - ms.paid); await ms.save(); }
  }
  res.json({ ok: true });
}));

export default r;
