import { Router } from 'express';
import { Membership, Payment } from '../models/index.js';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow, STAFF, MANAGERS } from '../middleware/auth.js';
import { createMembership } from '../utils/billing.js';
import { refreshMemberStatus, addDays } from '../utils/helpers.js';

const r = Router();

r.get('/', allow(...STAFF), asyncH(async (req, res) => {
  const f = {};
  if (req.query.member) f.member = req.query.member;
  if (req.query.status) f.status = req.query.status;
  if (req.query.withDue === 'true') f.due = { $gt: 0 };
  const items = await Membership.find(f).sort('-createdAt').limit(500).populate('member', 'name phone memberCode photo').populate('plan', 'name color');
  res.json({ items: items.filter((m) => m.member) });
}));

// Assign a new plan / renew
r.post('/', allow(...MANAGERS), asyncH(async (req, res) => {
  const { member, plan, startDate, renew, ...rest } = req.body;
  let start = startDate;
  if (renew && !startDate) {
    const last = await Membership.findOne({ member, status: { $in: ['active', 'upcoming', 'frozen'] } }).sort('-endDate');
    start = last ? addDays(last.endDate, 1) : new Date();
  }
  const out = await createMembership({ memberId: member, planId: plan, startDate: start, ...rest, userId: req.user._id });
  res.status(201).json(out);
}));

r.post('/:id/freeze', allow(...MANAGERS), asyncH(async (req, res) => {
  const ms = await Membership.findById(req.params.id);
  if (!ms) throw new HttpError(404, 'Not found');
  if (ms.status !== 'active') throw new HttpError(400, 'Only an active membership can be frozen');
  ms.status = 'frozen';
  ms.freezes.push({ from: new Date(), reason: req.body.reason || '' });
  await ms.save();
  await refreshMemberStatus(ms.member);
  res.json(ms);
}));

r.post('/:id/unfreeze', allow(...MANAGERS), asyncH(async (req, res) => {
  const ms = await Membership.findById(req.params.id);
  if (!ms || ms.status !== 'frozen') throw new HttpError(400, 'This membership is not frozen');
  const fr = ms.freezes[ms.freezes.length - 1];
  fr.to = new Date();
  const days = Math.max(0, Math.ceil((fr.to - fr.from) / 86400000));
  ms.endDate = addDays(ms.endDate, days); // extend by frozen days
  ms.status = 'active';
  await ms.save();
  await refreshMemberStatus(ms.member);
  res.json({ membership: ms, extendedByDays: days });
}));

r.post('/:id/cancel', allow(...MANAGERS), asyncH(async (req, res) => {
  const ms = await Membership.findByIdAndUpdate(req.params.id, { status: 'cancelled', notes: req.body.reason }, { new: true });
  if (!ms) throw new HttpError(404, 'Not found');
  await refreshMemberStatus(ms.member);
  res.json(ms);
}));

r.delete('/:id', allow('admin'), asyncH(async (req, res) => {
  const ms = await Membership.findByIdAndDelete(req.params.id);
  if (!ms) throw new HttpError(404, 'Not found');
  await Payment.updateMany({ membership: ms._id }, { $set: { membership: null } });
  await refreshMemberStatus(ms.member);
  res.json({ ok: true });
}));

export default r;
