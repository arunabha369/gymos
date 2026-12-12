import { useMemo, useState } from 'react';
import { Download, IndianRupee, TrendingUp, TrendingDown, Users, RefreshCw, Footprints, Printer } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { Card, PageHeader, Button, Spinner, StatCard, Table, Input, Empty } from '../components/ui';
import { AreaTrend, Donut, Bars } from '../components/charts';
import { inr, dayjs, downloadCSV, title, date } from '../lib/format';

const PRESETS = [
  { label: 'This month', from: () => dayjs().startOf('month'), to: () => dayjs() },
  { label: 'Last month', from: () => dayjs().subtract(1, 'month').startOf('month'), to: () => dayjs().subtract(1, 'month').endOf('month') },
  { label: 'Last 90 days', from: () => dayjs().subtract(89, 'day'), to: () => dayjs() },
  { label: 'This year', from: () => dayjs().startOf('year'), to: () => dayjs() },
  { label: 'Last 12 months', from: () => dayjs().subtract(12, 'month').add(1, 'day'), to: () => dayjs() },
];
const fmt = (d) => d.format('YYYY-MM-DD');
const named = (arr) => (arr || []).map((x) => ({ ...x, name: title(x.name) }));

export default function Reports() {
  const [r, setR] = useState({ from: fmt(PRESETS[0].from()), to: fmt(PRESETS[0].to()), preset: 0 });
  const { data, isLoading } = useApi(['reports', r.from, r.to], `/reports/summary?from=${r.from}&to=${r.to}`);
  const long = dayjs(r.to).diff(r.from, 'day') > 62;
  const series = useMemo(() => {
    if (!data) return [];
    if (!long) return data.daily;
    const m = {}; data.daily.forEach((d) => { const k = d.day.slice(0, 7); m[k] = m[k] || { day: k, revenue: 0, expenses: 0, visits: 0 }; m[k].revenue += d.revenue; m[k].expenses += d.expenses; m[k].visits += d.visits; });
    return Object.values(m);
  }, [data, long]);
  const xFmt = (v) => (long ? dayjs(`${v}-01`).format('MMM YY') : dayjs(v).format('D MMM'));
  const t = data?.totals;
  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="Revenue, profit, retention and team performance for any period."
        actions={<>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
          <Button variant="secondary" icon={Download} disabled={!data} onClick={() => downloadCSV(`payments-${r.from}-${r.to}.csv`, data.payments.map((p) => ({ ...p, date: date(p.date) })))}>Payments CSV</Button>
        </>} />
      <div className="no-print flex flex-wrap items-end gap-2">
        {PRESETS.map((p, i) => <button key={p.label} className={`chip ${r.preset === i ? 'on' : ''}`} onClick={() => setR({ from: fmt(p.from()), to: fmt(p.to()), preset: i })}>{p.label}</button>)}
        <div className="ml-auto flex gap-2"><Input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value, preset: -1 })} /><Input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value, preset: -1 })} /></div>
      </div>
      {isLoading || !data ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Revenue" value={inr(t.revenue)} icon={IndianRupee} hint={`${t.invoices} invoices · GST ${inr(t.tax)}`} />
            <StatCard label="Expenses" value={inr(t.expenses)} icon={TrendingDown} tone="rose" />
            <StatCard label="Net profit" value={inr(t.profit)} icon={TrendingUp} tone={t.profit >= 0 ? 'teal' : 'rose'} hint={t.revenue ? `${Math.round((t.profit / t.revenue) * 100)}% margin` : ''} />
            <StatCard label="Renewal rate" value={`${t.renewalRate}%`} icon={RefreshCw} tone="violet" hint={`${t.renewed} of ${t.expiring} renewed`} />
            <StatCard label="New members" value={t.newMembers} icon={Users} tone="blue" hint={`${t.newMemberships} memberships sold`} />
            <StatCard label="Gym visits" value={t.visits.toLocaleString('en-IN')} icon={Footprints} tone="amber" hint={`${t.uniqueVisitors} unique members`} />
            <StatCard label="Avg revenue / day" value={inr(t.revenue / Math.max(1, data.daily.length))} icon={IndianRupee} tone="lime" />
            <StatCard label="Avg visits / day" value={Math.round(t.visits / Math.max(1, data.daily.length))} icon={Footprints} tone="teal" />
          </div>
          <Card title="Revenue vs expenses" subtitle={long ? 'Monthly' : 'Daily'}>
            <AreaTrend data={series} x="day" xFmt={xFmt} money series={[{ key: 'revenue', name: 'Revenue' }, { key: 'expenses', name: 'Expenses', color: '#fb7185' }]} />
          </Card>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Revenue by type">{data.byCategory.length ? <Donut data={named(data.byCategory)} money /> : <Empty />}</Card>
            <Card title="Payment modes">{data.byMode.length ? <Donut data={named(data.byMode)} money /> : <Empty />}</Card>
            <Card title="Expenses by category">{data.expensesByCategory.length ? <Donut data={named(data.expensesByCategory)} money /> : <Empty />}</Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Sales by plan"><Bars data={data.byPlan} x="name" money series={[{ key: 'value', name: 'Sales' }]} /></Card>
            <Card title="Where new members came from">{data.sources.length ? <Bars data={named(data.sources)} x="name" series={[{ key: 'value', name: 'Members', color: '#38bdf8' }]} /> : <Empty />}</Card>
          </div>
          <Card title="Visits" subtitle={long ? 'Monthly' : 'Daily'}><Bars data={series} x="day" xFmt={xFmt} series={[{ key: 'visits', name: 'Visits', color: '#a78bfa' }]} /></Card>
          <Card pad={false} title="Trainer performance" subtitle="Memberships assigned to each coach in this period, with commission">
            <div className="pt-3"><Table rows={data.trainers} rowKey="name" columns={[
              { label: 'Trainer', key: 'name' }, { label: 'Memberships', key: 'memberships' },
              { label: 'Sales', render: (x) => inr(x.sales) }, { label: 'Commission', className: 'text-right', render: (x) => <b>{inr(x.commission)}</b> },
            ]} /></div>
          </Card>
        </>
      )}
    </div>
  );
}
