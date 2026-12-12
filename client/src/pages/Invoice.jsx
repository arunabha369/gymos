import { Link, useParams, useNavigate } from 'react-router-dom';
import { Printer, ArrowLeft, MessageCircle, CheckCircle2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useApi } from '../lib/hooks';
import { fileUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Spinner, Button } from '../components/ui';
import { inr, date, title, whatsappLink } from '../lib/format';

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function words(n) {
  n = Math.floor(n);
  if (n < 20) return ones[n];
  if (n < 100) return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim();
  if (n < 1000) return `${ones[Math.floor(n / 100)]} Hundred ${words(n % 100)}`.trim();
  if (n < 100000) return `${words(Math.floor(n / 1000))} Thousand ${words(n % 1000)}`.trim();
  if (n < 10000000) return `${words(Math.floor(n / 100000))} Lakh ${words(n % 100000)}`.trim();
  return `${words(Math.floor(n / 10000000))} Crore ${words(n % 10000000)}`.trim();
}

export default function Invoice() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data, isLoading, error } = useApi(['invoice', id], `/payments/${id}`);
  if (isLoading) return <Spinner className="min-h-screen" />;
  if (error) return <div className="grid min-h-screen place-items-center text-center"><div><p className="font-semibold">{error.message}</p><button onClick={() => nav(-1)} className="btn-secondary mt-4">Go back</button></div></div>;
  const { payment: p, settings: s } = data;
  const ms = p.membership;
  const lines = p.items?.length ? p.items : ms ? [{ description: `${ms.planName} membership (${date(ms.startDate)} – ${date(ms.endDate)})`, qty: 1, rate: ms.price, amount: ms.price }] : [];
  const isPartial = ms && p.amount < p.invoiceTotal;
  const half = (p.taxAmount || 0) / 2;
  const back = user?.role === 'member' ? '/portal/billing' : '/billing';
  const msg = `Hi ${p.member?.name?.split(' ')[0] || ''}, thank you for your payment of ${inr(p.amount, 2)} to ${s.gymName}. Invoice ${p.invoiceNo} dated ${date(p.date)}.`;
  return (
    <div className="min-h-screen bg-ink-100 py-8 print:bg-white print:py-0 dark:bg-ink-950">
      <div className="no-print mx-auto mb-4 flex max-w-3xl flex-wrap items-center gap-2 px-4">
        <Link to={back} className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" />Back</Link>
        <div className="ml-auto flex gap-2">
          {p.member?.phone && user?.role !== 'member' && <a className="btn-secondary btn-sm" target="_blank" rel="noreferrer" href={whatsappLink(p.member.phone, msg)}><MessageCircle className="h-4 w-4" />Send on WhatsApp</a>}
          <Button size="sm" icon={Printer} onClick={() => window.print()}>Print / Save PDF</Button>
        </div>
      </div>
      <div className="print-area mx-auto max-w-3xl bg-white p-8 text-ink-900 shadow-soft sm:rounded-2xl sm:p-10 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-ink-200 pb-6">
          <div className="flex items-center gap-3">
            {s.logo ? <img src={fileUrl(s.logo)} className="h-14 w-14 rounded-xl object-cover" alt="" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-ink-900 font-display text-xl font-bold text-brand-400">{s.gymName?.[0]}</div>}
            <div><h1 className="font-display text-xl font-bold">{s.gymName}</h1><p className="text-sm text-ink-500">{s.address}</p><p className="text-sm text-ink-500">{[s.phone, s.email].filter(Boolean).join(' · ')}</p>{s.gstin && <p className="text-xs font-medium text-ink-600">GSTIN: {s.gstin}</p>}</div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">Tax invoice</p>
            <p className="font-display text-lg font-bold">{p.invoiceNo}</p>
            <p className="text-sm text-ink-500">{date(p.date, 'DD MMM YYYY, hh:mm A')}</p>
          </div>
        </div>
        <div className="grid gap-6 py-6 sm:grid-cols-2">
          <div><p className="text-xs font-semibold uppercase text-ink-400">Billed to</p>
            {p.member ? <><p className="mt-1 font-semibold">{p.member.name}</p><p className="text-sm text-ink-500">Member ID {p.member.memberCode}</p><p className="text-sm text-ink-500">{p.member.phone}</p>{p.member.address && <p className="text-sm text-ink-500">{p.member.address}</p>}</> : <p className="mt-1 font-semibold">Walk-in customer</p>}
          </div>
          <div className="sm:text-right"><p className="text-xs font-semibold uppercase text-ink-400">Payment</p><p className="mt-1 font-semibold">{title(p.mode)}{p.reference ? ` · ${p.reference}` : ''}</p><p className="text-sm text-ink-500">Received by {p.receivedBy?.name || '—'}</p>
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{isPartial ? 'Part payment received' : 'Paid'}</p></div>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="border-y border-ink-200 text-left text-xs uppercase text-ink-500"><th className="py-2">#</th><th className="py-2">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Rate</th><th className="py-2 text-right">Amount</th></tr></thead>
          <tbody>
            {lines.map((l, i) => <tr key={i} className="border-b border-ink-100"><td className="py-2.5 text-ink-400">{i + 1}</td><td className="py-2.5">{l.description}</td><td className="py-2.5 text-right">{l.qty}</td><td className="py-2.5 text-right">{inr(l.rate, 2)}</td><td className="py-2.5 text-right">{inr(l.amount, 2)}</td></tr>)}
          </tbody>
        </table>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xs text-sm">
            <p className="text-xs font-semibold uppercase text-ink-400">Amount in words</p>
            <p className="mt-1 font-medium">Rupees {words(p.amount) || 'Zero'} only</p>
            {s.upiId && <div className="mt-4 flex items-center gap-3"><QRCodeSVG value={`upi://pay?pa=${s.upiId}&pn=${encodeURIComponent(s.gymName)}&cu=INR`} size={72} /><p className="text-xs text-ink-500">Scan to pay by UPI<br /><b className="text-ink-700">{s.upiId}</b></p></div>}
          </div>
          <div className="w-full max-w-[280px] space-y-1.5 text-sm">
            <Row k="Subtotal" v={inr(p.subtotal, 2)} />
            {p.discount > 0 && <Row k="Discount" v={`− ${inr(p.discount, 2)}`} />}
            {p.taxAmount > 0 && <><Row k={`CGST @ ${p.taxPct / 2}%`} v={inr(half, 2)} /><Row k={`SGST @ ${p.taxPct / 2}%`} v={inr(half, 2)} /></>}
            <Row k="Invoice total" v={inr(p.invoiceTotal || p.amount, 2)} strong />
            {isPartial && <><Row k="Paid now" v={inr(p.amount, 2)} /><Row k="Balance due" v={inr(ms.due, 2)} /></>}
          </div>
        </div>
        <div className="mt-10 flex items-end justify-between border-t border-ink-200 pt-4 text-xs text-ink-400">
          <p>{s.invoiceFooter || 'Fees once paid are non-refundable and non-transferable. Thank you for training with us!'}</p>
          <p>Computer-generated invoice</p>
        </div>
      </div>
    </div>
  );
}
const Row = ({ k, v, strong }) => <div className={`flex justify-between ${strong ? 'border-t border-ink-200 pt-2 text-base font-bold' : 'text-ink-600'}`}><span>{k}</span><span>{v}</span></div>;
