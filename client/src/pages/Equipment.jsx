import { Dumbbell, Wrench, AlertTriangle, CheckCircle2 } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { Badge, StatCard } from '../components/ui';
import { inr, date, daysLeft } from '../lib/format';

const COND = ['excellent', 'good', 'needs_service', 'out_of_order'];
export default function Equipment() {
  return (
    <CrudPage endpoint="/equipment" title="Equipment" singular="Equipment" icon={Dumbbell} subtitle="Track every machine, its condition and service schedule."
      defaults={{ condition: 'good', quantity: 1 }}
      filters={[{ name: 'condition', options: COND, placeholder: 'Any condition' }]}
      top={(items) => (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total machines" value={items.reduce((s, i) => s + (i.quantity || 1), 0)} icon={Dumbbell} />
          <StatCard label="Asset value" value={inr(items.reduce((s, i) => s + (i.cost || 0), 0))} icon={CheckCircle2} tone="teal" />
          <StatCard label="Need service" value={items.filter((i) => i.condition === 'needs_service').length} icon={Wrench} tone="amber" />
          <StatCard label="Service due ≤ 14 days" value={items.filter((i) => i.nextService && daysLeft(i.nextService) <= 14).length} icon={AlertTriangle} tone="rose" />
        </div>
      )}
      columns={[
        { label: 'Equipment', render: (e) => <div><p className="font-medium">{e.name}</p><p className="text-xs muted">{[e.brand, e.category].filter(Boolean).join(' · ')}</p></div> },
        { label: 'Qty', key: 'quantity' },
        { label: 'Condition', render: (e) => <Badge status={e.condition} /> },
        { label: 'Location', render: (e) => e.location || '—' },
        { label: 'Next service', render: (e) => { if (!e.nextService) return '—'; const d = daysLeft(e.nextService); return <span className={d < 0 ? 'text-rose-500 font-medium' : d <= 14 ? 'text-amber-600 font-medium' : ''}>{date(e.nextService)}</span>; } },
        { label: 'Cost', className: 'text-right', render: (e) => inr(e.cost) },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true }, { name: 'category', label: 'Category', placeholder: 'Cardio, Strength…' },
        { name: 'brand', label: 'Brand' }, { name: 'quantity', label: 'Quantity', type: 'number' },
        { name: 'condition', label: 'Condition', type: 'select', options: COND }, { name: 'location', label: 'Location / zone' },
        { name: 'purchaseDate', label: 'Purchase date', type: 'date' }, { name: 'cost', label: 'Cost (₹)', type: 'number' },
        { name: 'lastService', label: 'Last service', type: 'date' }, { name: 'nextService', label: 'Next service', type: 'date' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      csv={(e) => ({ name: e.name, category: e.category, brand: e.brand, quantity: e.quantity, condition: e.condition, nextService: date(e.nextService), cost: e.cost })}
    />
  );
}
