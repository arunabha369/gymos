import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { collectionSeries } from '@/services/financeService'
import { formatCurrency } from '@/lib/utils'
import { addDays, businessDate, formatBusinessDate } from '@/lib/businessDate'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts'

// The four M1 owner questions. Every figure comes from owner_summary / collection_series,
// so the dashboard, Payments and Reports agree.
const TEAL = 'hsl(174, 72%, 43%)'
const AMBER = 'hsl(38, 92%, 50%)'
const RED = 'hsl(0, 84%, 60%)'
const AGE_COLORS = [AMBER, 'hsl(25, 90%, 55%)', 'hsl(10, 85%, 58%)', RED]
const METHOD_LABELS = { cash: 'Cash', upi: 'UPI', card: 'Card', bank_transfer: 'Bank', other: 'Other' }

const shortDay = (d) => formatBusinessDate(d).split(' ').slice(0, 2).join(' ')

function MoneyTooltip({ active, payload, label, countLabel = 'receipts' }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-xl border border-border bg-card p-2.5 shadow-xl text-xs text-foreground">
      <p className="font-semibold mb-1">{row.label || label}</p>
      {'amount' in row && <p>{formatCurrency(row.amount)}</p>}
      {'count' in row && <p className="text-muted-foreground">{row.count} {countLabel}</p>}
    </div>
  )
}

function ChartCard({ title, description, children, onOpen, openLabel }) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
          <CardDescription className="text-xs">{description}</CardDescription>
        </div>
        {onOpen && (
          <button type="button" onClick={onOpen} className="text-xs font-semibold text-primary hover:underline shrink-0">
            {openLabel}
          </button>
        )}
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
    </Card>
  )
}

export function OwnerCharts({ owner }) {
  const navigate = useNavigate()
  const [series, setSeries] = useState(null)
  const [seriesError, setSeriesError] = useState(null)
  const today = owner?.business_date || businessDate()

  useEffect(() => {
    let cancelled = false
    collectionSeries(addDays(today, -13), today, 'day')
      .then((res) => { if (!cancelled) { setSeries(res); setSeriesError(null) } })
      .catch((err) => { if (!cancelled) setSeriesError(err.message || 'Could not load collections.') })
    return () => { cancelled = true }
  }, [today])

  if (!owner) return null

  const daily = (series?.rows || []).map((r) => ({ label: shortDay(r.period), amount: Number(r.gross), count: r.receipts }))
  const ages = (owner.dues?.overdue_age || []).map((a, i) => ({ label: a.label, amount: Number(a.amount), count: a.instalments, color: AGE_COLORS[i] }))
  const methods = (owner.methods || []).map((m) => ({ label: METHOD_LABELS[m.method] || m.method, amount: Number(m.amount), count: m.count }))
  const lapsing = (owner.expiring?.by_day || []).map((d) => ({ label: shortDay(d.date), count: d.count }))
  const dues = owner.dues || {}

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ChartCard
        title="How much came in?"
        description={`Money received in the last 14 days (completed and part payments). Refunds: ${formatCurrency(owner.collections?.refunds || 0)}.`}
        onOpen={() => navigate('/payments')}
        openLabel="Receipts"
      >
        {seriesError ? (
          <p className="text-sm text-destructive py-8 text-center">{seriesError}</p>
        ) : !series ? (
          <Skeleton className="h-[200px] w-full rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} width={56} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} />
              <Bar dataKey="amount" fill={TEAL} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="Who owes money?"
        description={`Overdue by age. Due today ${formatCurrency(dues.due_today?.amount || 0)}, upcoming ${formatCurrency(dues.future?.amount || 0)}, needs a due date ${formatCurrency(dues.undated?.amount || 0)}.`}
        onOpen={() => navigate('/follow-ups')}
        openLabel="Follow-ups"
      >
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={ages} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
            <YAxis type="category" dataKey="label" tick={{ fontSize: 11 }} width={72} stroke="hsl(var(--muted-foreground))" />
            <Tooltip content={<MoneyTooltip countLabel="instalments" />} cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} />
            <Bar dataKey="amount" radius={[0, 4, 4, 0]} onClick={() => navigate('/follow-ups')} className="cursor-pointer">
              {ages.map((a) => <Cell key={a.label} fill={a.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="How was I paid?"
        description={`By payment method, ${formatBusinessDate(owner.range?.from)} to ${formatBusinessDate(owner.range?.to)}.`}
        onOpen={() => navigate('/payments')}
        openLabel="Receipts"
      >
        {methods.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No money received in this period yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={methods} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} width={56} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} />
              <Bar dataKey="amount" fill={TEAL} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="Who is about to lapse?"
        description="Memberships ending in the next 7 days with no renewal yet."
        onOpen={() => navigate('/follow-ups?tab=renewals')}
        openLabel="Renewals"
      >
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={lapsing} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} stroke="hsl(var(--muted-foreground))" />
            <Tooltip content={<MoneyTooltip countLabel="memberships" />} cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} />
            <Bar dataKey="count" fill={AMBER} radius={[4, 4, 0, 0]} onClick={() => navigate('/follow-ups?tab=renewals')} className="cursor-pointer" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
