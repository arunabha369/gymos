import { useState } from 'react';
import { Package, ShoppingCart, AlertTriangle, IndianRupee } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { Badge, StatCard, Button } from '../components/ui';
import { SaleModal } from './Billing';
import { inr } from '../lib/format';

export default function Store() {
  const [sale, setSale] = useState(false);
  return (
    <>
      <CrudPage endpoint="/products" title="Store & inventory" singular="Product" icon={Package} subtitle="Supplements, merchandise and drinks with stock alerts."
        defaults={{ category: 'supplement', taxPct: 18, lowStockAt: 5, active: true }}
        filters={[{ name: 'category', options: ['supplement', 'beverage', 'merchandise', 'accessory', 'other'], placeholder: 'All categories' }]}
        top={(items) => (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Products" value={items.length} icon={Package} />
            <StatCard label="Stock value (cost)" value={inr(items.reduce((s, p) => s + p.cost * p.stock, 0))} icon={IndianRupee} tone="teal" />
            <StatCard label="Low stock" value={items.filter((p) => p.stock <= p.lowStockAt).length} icon={AlertTriangle} tone="amber" />
            <div className="card card-pad flex flex-col justify-center gap-2"><p className="text-xs font-medium uppercase muted">Point of sale</p><Button icon={ShoppingCart} onClick={() => setSale(true)}>Sell products</Button></div>
          </div>
        )}
        columns={[
          { label: 'Product', render: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs muted">{p.sku || p.category}</p></div> },
          { label: 'Category', render: (p) => <Badge tone="gray">{p.category}</Badge> },
          { label: 'Price', render: (p) => inr(p.price) },
          { label: 'Margin', render: (p) => (p.cost ? `${Math.round(((p.price - p.cost) / p.price) * 100)}%` : '—') },
          { label: 'Stock', render: (p) => <span className={p.stock <= p.lowStockAt ? 'font-semibold text-amber-600' : ''}>{p.stock}{p.stock <= p.lowStockAt && ' · low'}</span> },
        ]}
        fields={[
          { name: 'name', label: 'Name', required: true }, { name: 'category', label: 'Category', type: 'select', options: ['supplement', 'beverage', 'merchandise', 'accessory', 'other'] },
          { name: 'sku', label: 'SKU' }, { name: 'price', label: 'Selling price (₹)', type: 'number' },
          { name: 'cost', label: 'Cost price (₹)', type: 'number' }, { name: 'stock', label: 'In stock', type: 'number' },
          { name: 'lowStockAt', label: 'Alert when stock ≤', type: 'number' }, { name: 'taxPct', label: 'GST %', type: 'number' },
          { name: 'active', label: 'Available for sale', type: 'toggle' },
        ]}
        csv={(p) => ({ name: p.name, sku: p.sku, category: p.category, price: p.price, cost: p.cost, stock: p.stock })}
      />
      <SaleModal open={sale} onClose={() => setSale(false)} />
    </>
  );
}
