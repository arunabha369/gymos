import { Membership, Payment, Plan, Member } from '../models/index.js';
import { addDuration, round2, nextInvoiceNo, refreshMemberStatus } from './helpers.js';
import { HttpError } from '../middleware/error.js';

/** Create a membership for a member and optionally record a payment against it. */
export async function createMembership({ memberId, planId, startDate, discount = 0, includeAdmission = false, payAmount = 0, mode = 'cash', reference, trainer, notes, userId }) {
  const [member, plan] = await Promise.all([Member.findById(memberId), Plan.findById(planId)]);
  if (!member) throw new HttpError(404, 'Member not found');
  if (!plan) throw new HttpError(404, 'Plan not found');
  const start = startDate ? new Date(startDate) : new Date();
  start.setHours(0, 0, 0, 0);
  const end = addDuration(start, plan.durationValue, plan.durationUnit);
  const admission = includeAdmission ? plan.admissionFee || 0 : 0;
  const base = Math.max(0, plan.price + admission - Number(discount || 0));
  const taxAmount = round2((base * (plan.taxPct || 0)) / 100);
  const total = round2(base + taxAmount);
  const pay = payAmount === 'full' ? total : Math.min(Number(payAmount) || 0, total);
  const now = new Date();
  const status = start > now ? 'upcoming' : end < now ? 'expired' : 'active';
  const ms = await Membership.create({
    member: member._id, plan: plan._id, planName: plan.name, startDate: start, endDate: end,
    price: plan.price, admissionFee: admission, discount: Number(discount) || 0, taxPct: plan.taxPct, taxAmount, total,
    paid: pay, due: round2(total - pay), status, trainer: trainer || member.trainer, createdBy: userId, notes,
  });
  let payment = null;
  if (pay > 0) payment = await recordPaymentDoc({ member, membership: ms, plan, amount: pay, mode, reference, userId });
  await refreshMemberStatus(member._id);
  return { membership: ms, payment };
}

async function recordPaymentDoc({ member, membership, plan, amount, mode, reference, userId, notes }) {
  const items = [{ description: `${membership.planName} membership (${fmt(membership.startDate)} – ${fmt(membership.endDate)})`, qty: 1, rate: membership.price, amount: membership.price }];
  if (membership.admissionFee) items.push({ description: 'Admission fee', qty: 1, rate: membership.admissionFee, amount: membership.admissionFee });
  return Payment.create({
    invoiceNo: await nextInvoiceNo(), member: member._id, membership: membership._id, items,
    subtotal: membership.price + (membership.admissionFee || 0), discount: membership.discount, taxPct: membership.taxPct,
    taxAmount: membership.taxAmount, invoiceTotal: membership.total, amount, mode, reference,
    category: plan?.type === 'pt' ? 'pt' : 'membership', receivedBy: userId, notes,
  });
}

/** Pay towards an existing membership's due. */
export async function payMembershipDue({ membershipId, amount, mode, reference, userId, notes }) {
  const ms = await Membership.findById(membershipId);
  if (!ms) throw new HttpError(404, 'Membership not found');
  const amt = round2(Number(amount));
  if (!(amt > 0)) throw new HttpError(400, 'Amount must be greater than 0');
  if (amt > ms.due + 0.01) throw new HttpError(400, `Amount exceeds due (₹${ms.due})`);
  ms.paid = round2(ms.paid + amt);
  ms.due = round2(ms.total - ms.paid);
  await ms.save();
  const member = await Member.findById(ms.member);
  const plan = await Plan.findById(ms.plan);
  return recordPaymentDoc({ member, membership: ms, plan, amount: amt, mode, reference, userId, notes });
}

const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
