import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import { compactInr } from '../lib/format';

export const PALETTE = ['#a3e635', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#34d399', '#f97316', '#94a3b8'];
const axis = { stroke: 'currentColor', tick: { fill: 'currentColor', fontSize: 11 }, tickLine: false, axisLine: false };

function Tip({ active, payload, label, money, labelFmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-ink-900">
      <p className="mb-1 font-semibold">{labelFmt ? labelFmt(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />{p.name}: <b>{money ? compactInr(p.value) : p.value}</b></p>
      ))}
    </div>
  );
}

export function AreaTrend({ data, x, series, money, height = 260, xFmt }) {
  return (
    <div className="text-ink-400" style={{ height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <defs>{series.map((s, i) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color || PALETTE[i]} stopOpacity={0.35} /><stop offset="100%" stopColor={s.color || PALETTE[i]} stopOpacity={0} /></linearGradient>
          ))}</defs>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} vertical={false} />
          <XAxis dataKey={x} {...axis} tickFormatter={xFmt} />
          <YAxis {...axis} tickFormatter={money ? compactInr : undefined} width={56} />
          <Tooltip content={<Tip money={money} labelFmt={xFmt} />} />
          {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || PALETTE[i]} strokeWidth={2.2} fill={`url(#g-${s.key})`} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Bars({ data, x, series, money, height = 240, xFmt, stacked }) {
  return (
    <div className="text-ink-400" style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} vertical={false} />
          <XAxis dataKey={x} {...axis} tickFormatter={xFmt} />
          <YAxis {...axis} tickFormatter={money ? compactInr : undefined} width={56} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'currentColor', fillOpacity: 0.06 }} content={<Tip money={money} labelFmt={xFmt} />} />
          {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color || PALETTE[i]} radius={[6, 6, 0, 0]} maxBarSize={36} stackId={stacked ? 'a' : undefined} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, money, height = 220, center }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none">
              {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip content={<Tip money={money} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="font-display text-xl font-bold">{money ? compactInr(total) : total}</p><p className="text-[11px] muted">{center || 'Total'}</p></div>
        </div>
      </div>
      <div className="w-full space-y-2">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="flex-1 truncate capitalize">{String(d.name).replace(/_/g, ' ')}</span>
            <span className="font-semibold">{money ? compactInr(d.value) : d.value}</span>
            <span className="w-10 text-right text-xs muted">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Lines({ data, x, series, height = 240, xFmt }) {
  return (
    <div className="text-ink-400" style={{ height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} vertical={false} />
          <XAxis dataKey={x} {...axis} tickFormatter={xFmt} />
          <YAxis {...axis} domain={['auto', 'auto']} width={44} />
          <Tooltip content={<Tip labelFmt={xFmt} />} />
          {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || PALETTE[i]} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
