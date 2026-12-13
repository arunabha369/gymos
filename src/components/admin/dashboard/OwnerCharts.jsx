import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AreaChart, Area, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, ChevronRight, CalendarClock, IndianRupee, ArrowRight } from 'lucide-react'
import { collectionSeries } from '@/services/financeService'
import { formatCurrency } from '@/lib/utils'
import { addDays, formatBusinessDate } from '@/lib/businessDate'
import { collectionBreakdown } from '@/lib/reporting'
import { Skeleton } from '@/components/ui/skeleton'

export const EXPIRING = '/follow-ups?tab=renewals&scope=expiring'
const shortDay = d => formatBusinessDate(d).split(' ').slice(0, 2).join(' ')
const axisAmount = n => n >= 100000 ? `₹${+(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${+(n / 1000).toFixed(1)}k` : `₹${n}`

function DayTooltip({ active, payload }) {
  const day = payload?.[0]?.payload
  if (!active || !day) return null
  return (
    <div className="rounded-xl bg-card px-3 py-2 shadow-lg border border-border text-xs">
      <div className="text-muted-foreground">{formatBusinessDate(day.period)}</div>
      <div className="mt-1 font-semibold">{formatCurrency(day.amount)} · {day.receipts} {day.receipts === 1 ? 'receipt' : 'receipts'}</div>
    </div>
  )
}

export function CollectionsPanel({ owner }) {
  const navigate = useNavigate()
  const [days, setDays] = useState(14)
  const [series, setSeries] = useState(null)
  const [retry, setRetry] = useState(0)
  const today = owner.business_date
  useEffect(() => {
    let current = true
    setSeries(null)
    collectionSeries(addDays(today, -29), today, 'day')
      .then(data => {
        if (current) setSeries(data.rows.map(r => ({ ...r, label: shortDay(r.period), amount: Number(r.gross) })))
      })
      .catch(() => { if (current) setSeries(false) })
    return () => { current = false }
  }, [owner, today, retry])
  const rows = series && series.slice(-days)
  const renewals = owner.expiring.without_successor_7d
  const due = owner.dues.actionable
  return (
    <div className="owner-panels">
      <section className="cash-flow">
        <div className="flex items-start justify-between gap-2">
          <button className="text-left group" onClick={() => navigate('/payments?tab=receipts')}>
            <span className="flex items-center gap-1.5 text-sm font-medium text-[#b3d7d3]">
              Collected this month <ArrowUpRight size={16} className="group-hover:translate-x-0.5" />
            </span>
            <strong className="block text-[clamp(1.65rem,3.5vw,2.35rem)] leading-tight tracking-tight mt-1.5">{formatCurrency(owner.collections.gross)}</strong>
          </button>
          <div className="text-right pt-0.5">
            <span className="block text-xs text-[#b3d7d3]">Today</span>
            <span className="block mt-1 text-lg font-semibold text-[#71efd0]">{formatCurrency(owner.today.gross)}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-1 mt-4 mb-2">
          <span className="text-xs text-[#b3d7d3]">Daily collections</span>
          <div className="flex gap-0.5" aria-label="Chart period">
            {[7,14,30].map(n => (
              <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}
                className="text-xs min-h-9 w-10 rounded-lg text-[#c0d6d6] hover:bg-white/10 aria-pressed:bg-[#b4f6e2] aria-pressed:text-[#09322f] font-semibold">
                {n}D
              </button>
            ))}
          </div>
        </div>
        <div className="h-[136px] sm:h-[178px] min-w-0" aria-label={`Daily collections over ${days} days`}>
          {series === false ? <button className="text-sm underline" onClick={() => setRetry(n => n + 1)}>Retry collections chart</button>
            : !rows ? <Skeleton className="h-full bg-white/5" /> :
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="collection-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#50ecc3" stopOpacity=".32" />
                    <stop offset="100%" stopColor="#50ecc3" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#ffffff21" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="label" stroke="#abc4c5" fontSize={10} tickLine={false} axisLine={false} tickMargin={9} minTickGap={24} interval="preserveStartEnd" />
                <YAxis stroke="#abc4c5" tickCount={4} width={45} tickFormatter={axisAmount} fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip content={<DayTooltip />} cursor={{ stroke: '#68edcf', strokeDasharray: '4 3' }} />
                <Area dataKey="amount" type="monotone" stroke="#67f1cb" strokeWidth={2.6} fill="url(#collection-fill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>}
        </div>
      </section>
      <section className="work-list">
        <div className="flex items-center justify-between gap-3">
          <h2>Follow-ups</h2>
          <button className="flex items-center text-xs font-semibold text-primary gap-1 min-h-9" onClick={() => navigate('/follow-ups')}>View all <ArrowRight size={15} /></button>
        </div>
        <button className="work-row" onClick={() => navigate('/payments?tab=dues&bucket=actionable')}>
          <span className="work-icon text-amber-700 dark:text-amber-300 bg-amber-500/10"><IndianRupee size={19} /></span>
          <span className="min-w-0 flex-1">
            <span>Due now · {due.people} {due.people === 1 ? 'member' : 'members'}</span>
            <strong>{formatCurrency(due.amount)}</strong>
          </span>
          <ChevronRight size={18} />
        </button>
        <button className="work-row" onClick={() => navigate(EXPIRING)}>
          <span className="work-icon text-primary bg-primary/10"><CalendarClock size={19} /></span>
          <span className="min-w-0 flex-1">
            <span>Expiring soon · next 7 days</span>
            <strong>{renewals} <small>to renew</small></strong>
          </span>
          <ChevronRight size={18} />
        </button>
        <button className="text-xs text-muted-foreground text-left pt-2" onClick={() => navigate('/payments?tab=dues&bucket=overdue')}>
          Overdue incl. holds <b className="text-foreground ml-1">{formatCurrency(owner.dues.overdue.amount)}</b>
        </button>
      </section>
    </div>
  )
}

function Breakdown({ title, subtitle, rows, to }) {
  const navigate = useNavigate()
  const peak = Math.max(1, ...rows.map(r => r.amount))
  return (
    <section className="owner-panel">
      <button className="flex items-center justify-between w-full text-left gap-2 group" onClick={() => navigate(to)}>
        <h2>{title}</h2><ArrowUpRight size={17} className="text-muted-foreground group-hover:text-primary" />
      </button>
      <p className="text-xs text-muted-foreground mt-1 mb-5">{subtitle}</p>
      {!rows.length && <p className="text-sm text-muted-foreground">No receipts yet this month.</p>}
      {rows.map(row => (
        <div key={row.label} className="mt-3">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span>{row.label} <span className="text-xs text-muted-foreground ml-1">{row.note}</span></span>
            <b className="font-semibold">{formatCurrency(row.amount)}</b>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${100 * row.amount / peak}%`, background: row.color }} />
          </div>
        </div>
      ))}
    </section>
  )
}

export function OwnerCharts({ owner }) {
  const navigate = useNavigate()
  const days = owner.expiring.by_day
  const max = Math.max(1, ...days.map(day => day.count))
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Breakdown title="Payment methods" subtitle={`${owner.collections.receipts} ${owner.collections.receipts === 1 ? 'receipt' : 'receipts'} this month`} to="/payments?tab=receipts"
        rows={collectionBreakdown(owner.methods).map(m => ({
          label: m.name, note: `${m.count} · ${m.value.toFixed(1)}%`, amount: m.amount, color: 'hsl(var(--primary))'
        }))} />
      <Breakdown title="Overdue by age" subtitle={`${formatCurrency(owner.dues.outstanding.amount)} total owed including upcoming instalments`}
        to="/payments?tab=dues&bucket=overdue" rows={owner.dues.overdue_age.map((r, i) => ({
          label: r.label, amount: Number(r.amount), note: `${r.instalments} ${r.instalments === 1 ? 'instalment' : 'instalments'}`,
          color: ['#e3b358','#e89e59','#e38157','#dc6458'][i]
        }))} />
      <button className="owner-panel text-left md:col-span-2" onClick={() => navigate(EXPIRING)}>
        <div className="flex justify-between items-center"><h2>Renewals by day</h2><ArrowUpRight size={17} /></div>
        <p className="text-xs text-muted-foreground mt-1 mb-4">Memberships ending without a renewal</p>
        <div className="flex items-end gap-1 sm:gap-3">
          {days.map(d => (
            <div key={d.date} className="text-center flex-1 text-xs">
              <b>{d.count}</b>
              <div className="rounded-md bg-primary/75 my-1 mx-auto max-w-20" style={{height: 2 + 48 * d.count / max}} />
              <span className="text-muted-foreground text-[10px] sm:text-xs">{shortDay(d.date)}</span>
            </div>
          ))}
        </div>
      </button>
    </div>
  )
}
