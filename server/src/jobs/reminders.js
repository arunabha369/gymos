import cron from 'node-cron';
import { Member, Membership, Lead, Product, Equipment, Notification } from '../models/index.js';
import { getSettings, addDays, startOfDay, endOfDay, dayKey, refreshMemberStatus } from '../utils/helpers.js';

const STAFF_ROLES = ['admin', 'staff'];
async function notify(key, data) {
  try { await Notification.updateOne({ key }, { $setOnInsert: { key, forRoles: STAFF_ROLES, ...data } }, { upsert: true }); } catch { /* duplicate */ }
}

export async function runReminders() {
  const s = await getSettings();
  const today = dayKey();
  const now = new Date();
  // keep statuses fresh
  const stale = await Membership.find({ status: { $in: ['active', 'upcoming'] }, $or: [{ endDate: { $lt: now } }, { startDate: { $lte: now }, status: 'upcoming' }] }).select('member');
  for (const id of new Set(stale.map((m) => String(m.member)))) await refreshMemberStatus(id);

  const expiring = await Member.find({ status: 'active', expiryDate: { $gte: startOfDay(), $lte: endOfDay(addDays(now, s.reminderDays)) } });
  for (const m of expiring) {
    const days = Math.ceil((new Date(m.expiryDate) - now) / 86400000);
    await notify(`exp-${m._id}-${dayKey(m.expiryDate)}`, { type: 'expiry', title: 'Membership expiring', message: `${m.name}'s membership ends in ${days} day${days === 1 ? '' : 's'}.`, link: `/members/${m._id}` });
    if (m.user) await Notification.updateOne({ key: `exp-u-${m._id}-${dayKey(m.expiryDate)}` }, { $setOnInsert: { key: `exp-u-${m._id}-${dayKey(m.expiryDate)}`, user: m.user, type: 'expiry', title: 'Your membership is ending soon', message: `Your plan ends on ${new Date(m.expiryDate).toDateString()}. Renew at the front desk to keep training.`, link: '/portal' } }, { upsert: true });
  }
  const dues = await Membership.find({ due: { $gt: 0 }, status: { $in: ['active', 'expired'] } }).populate('member', 'name');
  for (const d of dues) if (d.member) await notify(`due-${d._id}-${today}`, { type: 'due', title: 'Payment pending', message: `${d.member.name} owes ₹${d.due.toLocaleString('en-IN')} on ${d.planName}.`, link: `/members/${d.member._id}` });

  const members = await Member.find({ dob: { $ne: null } }).select('name dob');
  for (const m of members) {
    const b = new Date(m.dob);
    if (b.getDate() === now.getDate() && b.getMonth() === now.getMonth()) await notify(`bday-${m._id}-${today}`, { type: 'birthday', title: 'Birthday today 🎂', message: `Wish ${m.name} a happy birthday!`, link: `/members/${m._id}` });
  }
  const follow = await Lead.find({ followUpDate: { $lte: endOfDay() }, status: { $nin: ['converted', 'lost'] } });
  for (const l of follow) await notify(`lead-${l._id}-${today}`, { type: 'followup', title: 'Lead follow-up due', message: `Follow up with ${l.name} (${l.phone}).`, link: '/leads' });

  const low = await Product.find({ active: true });
  for (const p of low.filter((p) => p.stock <= p.lowStockAt)) await notify(`stock-${p._id}-${today}`, { type: 'lowstock', title: 'Low stock', message: `${p.name}: only ${p.stock} left.`, link: '/store' });

  const svc = await Equipment.find({ nextService: { $lte: endOfDay(addDays(now, 3)) } });
  for (const e of svc) await notify(`svc-${e._id}-${dayKey(e.nextService)}`, { type: 'service', title: 'Equipment service due', message: `${e.name} is due for service on ${new Date(e.nextService).toDateString()}.`, link: '/equipment' });
}

export function scheduleReminders() {
  cron.schedule('0 7 * * *', () => runReminders().catch(console.error));
  setTimeout(() => runReminders().catch(console.error), 3000);
}
