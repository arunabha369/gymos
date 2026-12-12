import { Counter, Setting, Member, Membership } from '../models/index.js';

export async function nextSeq(name) {
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
}
export async function getSettings() {
  let s = await Setting.findOne();
  if (!s) s = await Setting.create({});
  return s;
}
export async function nextInvoiceNo() {
  const s = await getSettings();
  const n = await nextSeq('invoice');
  const fy = new Date().getFullYear();
  return `${s.invoicePrefix}-${fy}-${String(n).padStart(5, '0')}`;
}
export async function nextMemberCode() {
  const s = await getSettings();
  const n = await nextSeq('member');
  return `${s.memberPrefix}${String(n).padStart(4, '0')}`;
}
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const endOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function addDuration(start, value, unit) {
  const d = new Date(start);
  if (unit === 'months') d.setMonth(d.getMonth() + Number(value));
  else d.setDate(d.getDate() + Number(value));
  d.setDate(d.getDate() - 1);
  d.setHours(23, 59, 59, 999);
  return d;
}
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Recompute a member's status from their memberships
export async function refreshMemberStatus(memberId) {
  const now = new Date();
  const ms = await Membership.find({ member: memberId, status: { $ne: 'cancelled' } }).sort({ endDate: -1 });
  let status = 'inactive', current = null, expiry = null;
  for (const m of ms) {
    let s = m.status;
    if (s !== 'frozen') {
      if (m.startDate > now) s = 'upcoming';
      else if (m.endDate < now) s = 'expired';
      else s = 'active';
      if (s !== m.status) { m.status = s; await m.save(); }
    }
  }
  const active = ms.find((m) => m.status === 'active');
  const frozen = ms.find((m) => m.status === 'frozen');
  const latest = ms[0];
  if (active) { status = 'active'; current = active; }
  else if (frozen) { status = 'frozen'; current = frozen; }
  else if (latest) { status = latest.status === 'upcoming' ? 'active' : 'expired'; current = latest; }
  if (current) expiry = current.endDate;
  await Member.findByIdAndUpdate(memberId, { status, currentMembership: current?._id || null, expiryDate: expiry });
  return status;
}

export const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
