import React, { useState, useEffect } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { gymPeriod, collectionBreakdown } from '@/lib/reporting'
import { fetchAttendanceReport, fetchEnquiriesReport } from '@/services/reportService'
import { fetchDashboardMetrics } from '@/services/dashboardService'
import { toPaise, fromPaise } from '@/lib/money'
import { businessDate } from '@/lib/businessDate'
import { fetchGymSettings } from '@/services/settingsService'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  Users,
  CreditCard,
  CalendarCheck,
  HelpCircle,
  Download,
  Layers,
  Printer
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip
} from 'recharts'

// Ocean Breeze Chart Token Colors
const OCEAN_TOKENS = {
  teal: 'hsl(187, 85%, 43%)',
  sky: 'hsl(199, 89%, 48%)',
  emerald: 'hsl(160, 84%, 39%)',
  amber: 'hsl(38, 92%, 50%)',
  rose: 'hsl(0, 84%, 60%)'
}

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0]
    return (
      <div className="rounded-xl border border-border bg-card p-2.5 shadow-xl text-xs font-semibold text-foreground flex items-center gap-2.5">
        <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: data.payload.color || data.color }} />
        <span className="text-foreground">{data.name} :</span>
        <span className="font-extrabold text-foreground">{formatCurrency(data.payload.amount)} · {data.value.toFixed(1)}%</span>
      </div>
    )
  }
  return null
}

export function Reports() {
  const [reportTab, setReportTab] = useState('overview')
  const [timeRange, setTimeRange] = useState('30D')
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState(null)
  const today = businessDate()
  const range = gymPeriod(timeRange, today)
  const key = `${timeRange}-${today}-${retry}`

  useEffect(() => {
    let current = true
    const period = gymPeriod(timeRange, today)
    Promise.all([
      fetchDashboardMetrics(period),
      fetchAttendanceReport(period),
      fetchEnquiriesReport(period),
      fetchGymSettings()
    ]).then(([metrics, attendance, leads, settings]) => {
      if (!metrics?.owner || metrics.activePeople == null || metrics.hasMembershipsQueryError ||
          metrics.totalMembers == null) throw new Error('Incomplete report.')
      if (current) setResult({ key, metrics, attendance, leads, settings })
    }).catch(() => {
      if (current) setResult({ key, error: true })
    })
    return () => { current = false }
  }, [key, timeRange, today])

  if (result?.key !== key) return (
    <div role="status" className="space-y-4">
      <p className="text-sm text-muted-foreground">Loading reports · {range.label}</p>
      <Skeleton className="h-28 rounded-xl" /><Skeleton className="h-56 rounded-xl" />
    </div>
  )
  if (result.error) return (
    <div role="alert" className="space-y-3">
      <p>Could not load the complete report for {range.label}.</p>
      <Button onClick={() => setRetry(n => n + 1)}>Retry</Button>
    </div>
  )
  const { metrics, attendance, leads, settings } = result
  const gymInfo = settings || { name: 'Your gym' }
  const { collections, methods, dues } = metrics.owner
  const pendingDuesTotal = dues?.outstanding?.amount ?? null
  const colors = Object.values(OCEAN_TOKENS)
  const paymentMethodPieData = collectionBreakdown(methods)
    .map((item, i) => ({ ...item, color: colors[i % colors.length] }))
  const totalPaymentsCount = collections.receipts
  const periodCollections = collections.gross
  const avgTransactionValue = totalPaymentsCount ? fromPaise(toPaise(periodCollections) / totalPaymentsCount) : 0
  const { qr: qrCheckins, manual: manualCheckins } = attendance
  const { total: totalEnquiryLeads, converted: convertedEnquiryLeads } = leads

  const reportTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'revenue', label: 'Collections' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'enquiries', label: 'Leads' }
  ]

  const conversionRate = totalEnquiryLeads > 0 ? ((convertedEnquiryLeads / totalEnquiryLeads) * 100).toFixed(1) : '0'

  const handleExportReport = () => {
    window.print()
  }

  return (
    <div className="space-y-6 print:p-0">
      {/* ── SCREEN INTERFACE CONTAINER (Hidden during print) ───────────────────── */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <PageHeader
          title="Gym reports"
          description={`${range.label} · IST`}
          actions={
            <Button size="sm" onClick={handleExportReport} className="gap-1.5 shadow-sm">
              <Printer className="w-4 h-4" />
              <span>Print Executive Report</span>
            </Button>
          }
        />

        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
          <Tabs tabs={reportTabs} activeTab={reportTab} onChange={setReportTab} />

          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border/40">
            {['7D', '30D', '90D', '1Y'].map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  timeRange === range
                    ? 'bg-card text-foreground shadow-sm border border-border/50'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        {/* 1. EXECUTIVE KPI SUMMARY CARDS */}
          <div className="desk-stats grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-4">
            <StatCard
              title="Active Gym Members"
              value={metrics.activePeople}
              subtext="People with a current membership"
              icon={Users}
            />
            <StatCard
              title={`Collections (${timeRange})`}
              value={formatCurrency(periodCollections)}
              subtext={`Collections recorded in last ${timeRange === '7D' ? '7 days' : timeRange === '30D' ? '30 days' : timeRange === '90D' ? '90 days' : '1 year'}`}
              icon={CreditCard}
            />
            <StatCard
              title={`Check-in Volume (${timeRange})`}
              value={attendance.total}
              subtext="Total member visits recorded"
              icon={CalendarCheck}
            />
            <StatCard
              title="Lead Conversion Rate"
              value={`${conversionRate}%`}
              subtext={`${convertedEnquiryLeads} of ${totalEnquiryLeads} leads converted`}
              icon={HelpCircle}
            />
          </div>


        {/* 2. TAB CONTENT VIEWS */}
        {reportTab === 'overview' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Payment Methods Breakdown */}
            <Card className="min-w-0 flex flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Payment Methods Share</CardTitle>
                <CardDescription className="text-xs">Share of collections by amount</CardDescription>
              </CardHeader>
              <CardContent className="pt-2 flex-1 flex flex-col items-center justify-center">
                {totalPaymentsCount === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No payments in period"
                    description="Payment distribution will render once transactions are recorded."
                  />
                ) : (
                  <div className="min-w-0 w-full h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentMethodPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={75}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {paymentMethodPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="hsl(222 40% 11%)" strokeWidth={2} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />

                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {totalPaymentsCount > 0 && <ul className="w-full space-y-2 mt-2 text-xs">
                  {paymentMethodPieData.map(item => <li key={item.name} className="flex flex-wrap items-center gap-2">
                    <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                    <span className="ml-auto font-semibold">{item.value.toFixed(1)}%</span>
                  </li>)}
                </ul>}
              </CardContent>
            </Card>

            {/* Gym Operational Health Summary */}
            <Card className="xl:col-span-2 flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Gym Operational Health Summary</CardTitle>
                <CardDescription className="text-xs">Live facility status & subscription summary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Total Registered Members</span>
                    <span className="text-sm font-bold text-primary font-mono">{metrics.totalMembers}</span>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Active Subscriptions</span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">{metrics.activeSubscriptions}</span>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">All current terms ending in 7 days</span>
                    <span className="text-sm font-bold text-amber-400 font-mono">{metrics.expiringContracts}</span>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Total Outstanding Dues</span>
                    <span className="text-sm font-bold text-rose-400 font-mono">{(pendingDuesTotal == null ? 'Could not load' : formatCurrency(pendingDuesTotal))}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {reportTab === 'revenue' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Collections ({timeRange})</CardTitle>
              <CardDescription className="text-xs">Detailed transaction breakdown across recorded payments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Collected ({timeRange})</span>
                  <span className="text-xl font-extrabold text-emerald-400 font-mono block">{formatCurrency(periodCollections)}</span>
                </div>
                <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Transactions Recorded</span>
                  <span className="text-xl font-extrabold text-primary font-mono block">{totalPaymentsCount}</span>
                </div>
                <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Average Transaction Value</span>
                  <span className="text-xl font-extrabold text-sky-400 font-mono block">{formatCurrency(avgTransactionValue)}</span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Payment Method Breakdown</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {paymentMethodPieData.map((item) => (
                    <div key={item.name} className="p-3 rounded-xl border border-border bg-card flex items-center justify-between text-xs">
                      <span className="font-bold text-foreground">{item.name}</span>
                      <div className="text-right">
                        <span className="font-extrabold text-primary block font-mono">{item.value.toFixed(1)}%</span>
                        <span className="text-[10px] text-muted-foreground">{formatCurrency(item.amount)} · {item.count} {item.count === 1 ? 'receipt' : 'receipts'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {reportTab === 'attendance' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Attendance & Member Volume Report ({timeRange})</CardTitle>
              <CardDescription className="text-xs">{range.label} · IST · Other methods {attendance.other}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Check-ins ({timeRange})</span>
                  <span className="text-xl font-extrabold text-sky-400 font-mono block">{attendance.total}</span>
                </div>
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">QR Pass Check-ins</span>
                  <span className="text-xl font-extrabold text-emerald-400 font-mono block">{qrCheckins}</span>
                </div>
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Manual Check-ins</span>
                  <span className="text-xl font-extrabold text-amber-400 font-mono block">{manualCheckins}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {reportTab === 'enquiries' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Lead Conversion & Enquiry Report ({timeRange})</CardTitle>
              <CardDescription className="text-xs">Member acquisition funnel and sales conversion tracking</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Enquiries Received</span>
                  <span className="text-xl font-extrabold text-primary font-mono block">{totalEnquiryLeads}</span>
                </div>
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Converted to Members</span>
                  <span className="text-xl font-extrabold text-emerald-400 font-mono block">{convertedEnquiryLeads}</span>
                </div>
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Conversion Rate</span>
                  <span className="text-xl font-extrabold text-amber-400 font-mono block">{conversionRate}%</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── IMMUTABLE PRINTABLE EXECUTIVE REPORT DOCUMENT ─────────────────── */}
      <div className="hidden print:block bg-white text-slate-900 p-8 space-y-6 text-xs font-sans">
        {/* Document Header */}
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-wider text-slate-900">{gymInfo.name}</h1>
            <p className="text-xs text-slate-600 font-medium">{gymInfo.phone} • {gymInfo.email}</p>
            <p className="text-xs text-slate-600 font-medium">{gymInfo.address}</p>
          </div>
          <div className="text-right">
            <span className="text-sm font-black uppercase tracking-widest text-emerald-700 block">EXECUTIVE PERFORMANCE REPORT</span>
            <span className="text-xs font-bold text-slate-700 block mt-1">{range.label} · IST</span>
            <span className="text-[11px] text-slate-500 block">Generated: {formatDate(today)}</span>
          </div>
        </div>

        {/* Section 1: Executive KPI Performance Summary */}
        <div className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">1. Executive KPI Summary</h2>
          <div className="grid grid-cols-4 gap-4 pt-1">
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Active Gym Members</span>
              <span className="text-xl font-extrabold text-slate-900 block font-mono">{metrics.activePeople}</span>
              <span className="text-[10px] text-slate-500 block">Currently active subscriptions</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Collections ({timeRange})</span>
              <span className="text-xl font-extrabold text-emerald-700 block font-mono">{formatCurrency(periodCollections)}</span>
              <span className="text-[10px] text-slate-500 block">Confirmed receipts</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Check-in Volume ({timeRange})</span>
              <span className="text-xl font-extrabold text-slate-900 block font-mono">{attendance.total}</span>
              <span className="text-[10px] text-slate-500 block font-mono">Total member visits</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Lead Conversion Rate</span>
              <span className="text-xl font-extrabold text-slate-900 block font-mono">{conversionRate}%</span>
              <span className="text-[10px] text-slate-500 block">{convertedEnquiryLeads} of {totalEnquiryLeads} leads converted</span>
            </div>
          </div>
        </div>

        {/* Section 2: Financial Revenue & Payment Channel Analysis */}
        <div className="space-y-2 pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">2. Collections by method</h2>
          <div className="grid grid-cols-3 gap-4 pt-1">
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Total collected ({timeRange})</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{formatCurrency(periodCollections)}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Total Transactions Recorded</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{totalPaymentsCount}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Average Transaction Value</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{formatCurrency(avgTransactionValue)}</span>
            </div>
          </div>

          <table className="w-full text-left border-collapse mt-3 border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 uppercase font-bold text-[10px]">
                <th className="p-2 border-r border-slate-300">Payment Method</th>
                <th className="p-2 border-r border-slate-300 text-center">Transactions</th>
                <th className="p-2 border-r border-slate-300 text-center">Share (%)</th>
                <th className="p-2 text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody>
              {paymentMethodPieData.map((item) => {
                return (
                  <tr key={item.name} className="border-b border-slate-200">
                    <td className="p-2 font-bold border-r border-slate-200 text-slate-900">{item.name}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono">{item.count}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono">{item.value.toFixed(1)}%</td>
                    <td className="p-2 text-right font-bold font-mono text-emerald-800">{formatCurrency(item.amount)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Section 3: Gym Operational Health & Outstanding Ledger Dues */}
        <div className="space-y-2 pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">3. Facility Operational Health & Outstanding Dues</h2>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center">
              <span className="font-semibold text-slate-700">Total Registered Members</span>
              <span className="font-bold text-slate-900 text-base font-mono">{metrics.totalMembers}</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center">
              <span className="font-semibold text-slate-700">Active Subscriptions</span>
              <span className="font-bold text-emerald-700 text-base font-mono">{metrics.activeSubscriptions}</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center">
              <span className="font-semibold text-slate-700">All current terms ending in 7 days</span>
              <span className="font-bold text-amber-700 text-base font-mono">{metrics.expiringContracts}</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center bg-rose-50 border-rose-200">
              <span className="font-semibold text-rose-900">Total Outstanding Dues</span>
              <span className="font-extrabold text-rose-700 text-base font-mono">{(pendingDuesTotal == null ? 'Could not load' : formatCurrency(pendingDuesTotal))}</span>
            </div>
          </div>
        </div>

        {/* Section 4: Attendance Entry Volume */}
        <div className="space-y-2 pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">4. Attendance Entry & Facility Access Volume</h2>
          <div className="grid grid-cols-3 gap-4 pt-1">
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Total visits (incl. {attendance.other} other)</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{attendance.total}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Digital QR Pass Check-ins</span>
              <span className="text-lg font-bold text-emerald-700 font-mono">{qrCheckins}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Manual Reception Check-ins</span>
              <span className="text-lg font-bold text-amber-700 font-mono">{manualCheckins}</span>
            </div>
          </div>
        </div>

        {/* Section 5: Sales Enquiries & Lead Conversion */}
        <div className="space-y-2 pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">5. Lead Conversion & Member Acquisition Funnel</h2>
          <div className="grid grid-cols-3 gap-4 pt-1">
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Total Enquiries Received ({timeRange})</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{totalEnquiryLeads}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Converted to Active Members</span>
              <span className="text-lg font-bold text-emerald-700 font-mono">{convertedEnquiryLeads}</span>
            </div>
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Lead Conversion Efficiency</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{conversionRate}%</span>
            </div>
          </div>
        </div>

        {/* Report Footer */}
        <div className="border-t border-slate-300 pt-4 text-center text-[10px] text-slate-500 space-y-0.5">
          <p className="font-semibold text-slate-700">Official Computer-Generated Executive Business Report • {gymInfo.name}</p>
          <p>Confidential & Internal Operations Document</p>
        </div>
      </div>
    </div>
  )
}
