import { Link } from 'react-router-dom';
import { Receipt, ChevronRight } from 'lucide-react';
import { usePortal } from './usePortal';
import { Card, Spinner, Badge, Empty } from '../../components/ui';
import { inr, date } from '../../lib/format';

export default function PortalBilling() {
  const { data, isLoading } = usePortal();
  if (isLoading) return <Spinner />;
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Billing</h1>
      <Card title="Memberships">
        <div className="space-y-2">{data.memberships.map((m) => (
          <div key={m._id} className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 dark:bg-white/5">
            <div className="flex-1"><p className="text-sm font-medium">{m.planName}</p><p className="text-xs muted">{date(m.startDate)} – {date(m.endDate)}</p></div>
            <div className="text-right"><p className="text-sm font-semibold">{inr(m.total)}</p>{m.due > 0 ? <p className="text-xs text-rose-500">{inr(m.due)} due</p> : <p className="text-xs text-emerald-600">Paid</p>}</div>
            <Badge status={m.status} />
          </div>
        ))}{!data.memberships.length && <Empty title="No memberships yet" />}</div>
      </Card>
      <Card title="Invoices">
        {data.payments.length === 0 ? <Empty icon={Receipt} title="No invoices yet" /> : (
          <div className="divide-y divide-ink-100 dark:divide-white/5">{data.payments.map((p) => (
            <Link key={p._id} to={`/invoice/${p._id}`} className="flex items-center gap-3 py-3">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400/15 text-brand-700 dark:text-brand-300"><Receipt className="h-4 w-4" /></div>
              <div className="flex-1"><p className="text-sm font-medium">{p.invoiceNo}</p><p className="text-xs muted">{date(p.date)} · {p.mode.toUpperCase()}</p></div>
              <p className="font-semibold">{inr(p.amount, 2)}</p><ChevronRight className="h-4 w-4 muted" />
            </Link>
          ))}</div>
        )}
      </Card>
    </div>
  );
}
