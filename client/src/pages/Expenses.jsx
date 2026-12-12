import { useMemo } from 'react';
import { Wallet, TrendingDown, CalendarDays } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { Badge, StatCard, Card } from '../components/ui';
import { Donut } from '../components/charts';
import { inr, date, title, dayjs } from '../lib/format';

const CATS = ['rent', 'salary', 'electricity', 'equipment', 'maintenance', 'marketing', 'supplies', 'water', 'internet', 'other'];
function Top({ items }) {
  const month = dayjs().format('YYYY-MM');
  const thisMonth = items.filter((e) => dayjs(e.date).format('YYYY-MM') === month);
  const byCat = useMemo(() => { const m = {}; thisMonth.forEach((e) => { m[e.category] = (m[e.category] || 0) + e.amount; }); return Object.entries(m).map(([k, v]) => ({ name: title(k), value: v })).sort((a, b) => b.value - a.value); }, [items]); // eslint-disable-line
  const total = thisMonth.reduce((s, e) => s + e.amount, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid gap-4">
        <StatCard label="This month" value={inr(total)} icon={TrendingDown} tone="rose" hint={dayjs().format('MMMM YYYY')} />
        <StatCard label="Last 12 months" value={inr(items.reduce((s, e) => s + e.amount, 0))} icon={CalendarDays} tone="amber" hint={`${items.length} entries`} />
      </div>
      <Card title="Where the money went this month" className="lg:col-span-2">{byCat.length ? <Donut data={byCat} money /> : <p className="py-10 text-center text-sm muted">No expenses this month yet</p>}</Card>
    </div>
  );
}
export default function Expenses() {
  return (
    <CrudPage endpoint="/expenses" title="Expenses" singular="Expense" icon={Wallet} subtitle="Rent, salaries, bills and every rupee going out."
      writeRoles={['admin', 'staff']} defaults={{ category: 'other', mode: 'upi', date: dayjs().format('YYYY-MM-DD') }}
      filters={[{ name: 'category', options: CATS, placeholder: 'All categories' }]}
      top={(items) => <Top items={items} />}
      columns={[
        { label: 'Date', render: (e) => date(e.date) },
        { label: 'Expense', render: (e) => <div><p className="font-medium">{e.title}</p>{e.vendor && <p className="text-xs muted">{e.vendor}</p>}</div> },
        { label: 'Category', render: (e) => <Badge tone="gray">{title(e.category)}</Badge> },
        { label: 'Mode', render: (e) => <span className="text-xs uppercase muted">{e.mode}</span> },
        { label: 'Amount', className: 'text-right', render: (e) => <span className="font-semibold">{inr(e.amount)}</span> },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
        { name: 'category', label: 'Category', type: 'select', options: CATS }, { name: 'date', label: 'Date', type: 'date' },
        { name: 'mode', label: 'Paid by', type: 'select', options: ['cash', 'upi', 'card', 'bank', 'cheque'] }, { name: 'vendor', label: 'Vendor / paid to' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      csv={(e) => ({ date: date(e.date), title: e.title, category: e.category, vendor: e.vendor, mode: e.mode, amount: e.amount })}
    />
  );
}
