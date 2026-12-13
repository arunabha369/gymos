import React, { useState, useEffect, useCallback } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { useToast } from '@/hooks/useToast'
import { fetchRevenueReport, fetchAttendanceReport, fetchEnquiriesReport } from '@/services/reportService'
import { fetchDashboardMetrics } from '@/services/dashboardService'
import { duesSummary } from '@/services/financeService'
import { businessDate, addDays } from '@/lib/businessDate'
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
  Tooltip,
  Legend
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
        <span className="font-extrabold text-foreground">{data.value}%</span>
      </div>
    )
  }
  return null
}

export function Reports() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [reportTab, setReportTab] = useState('overview')
  const [timeRange, setTimeRange] = useState('30D')

  // Live metrics and raw logs from Supabase
  const [metrics, setMetrics] = useState(null)
  const [pendingDuesTotal, setPendingDuesTotal] = useState(0)
  const [gymInfo, setGymInfo] = useState({ name: 'Your gym', phone: '—', email: '—', address: '—' })
  const [rawPayments, setRawPayments] = useState([])
  const [rawAttendance, setRawAttendance] = useState([])
  const [rawEnquiries, setRawEnquiries] = useState([])

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const [dashMetrics, pmts, atts, enqs, duesList, settingsRes] = await Promise.all([
        fetchDashboardMetrics(),
        fetchRevenueReport(),
        fetchAttendanceReport(),
        fetchEnquiriesReport(),
        duesSummary().catch(() => null),
        fetchGymSettings()
      ])

      setMetrics(dashMetrics)
      setRawPayments(pmts || [])
      setRawAttendance(atts || [])
      setRawEnquiries(enqs || [])

      setPendingDuesTotal(duesList ? Number(duesList.outstanding?.amount || 0) : null)

      if (settingsRes) {
        setGymInfo({
          name: settingsRes.name || 'Gym Organization',
          phone: settingsRes.phone || '—',
          email: settingsRes.email || '—',
          address: settingsRes.address || '—'
        })
      }
    } catch (err) {
      console.error('[Reports] Error loading report data:', err)
      toast.error('Could not load reports', err.message || 'Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const reportTabs = [
    { id: 'overview', label: 'Executive Overview' },
    { id: 'revenue', label: 'Revenue & Ledger' },
    { id: 'attendance', label: 'Attendance & Volume' },
    { id: 'enquiries', label: 'Lead Conversion' }
  ]

  // Filter raw data based on selected time range (7D, 30D, 90D, 1Y)
  // Ranges are whole gym days in India time, including today (7D = today and the 6 days before)
  const rangeDays = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365 }[timeRange] || 30
  const cutoffDay = addDays(businessDate(), -(rangeDays - 1))
  const cutoffDate = new Date(`${cutoffDay}T00:00:00+05:30`)

  const filteredPayments = rawPayments.filter((p) => (p.business_date || '') >= cutoffDay)

  const filteredAttendance = rawAttendance.filter((a) => {
    if (!a.check_in_time) return true
    return new Date(a.check_in_time) >= cutoffDate
  })

  const filteredEnquiries = rawEnquiries.filter((e) => {
    if (!e.created_at) return true
    return new Date(e.created_at) >= cutoffDate
  })

  // Payment Methods Breakdown
  const paymentMethodCounts = filteredPayments.reduce((acc, curr) => {
    const method = (curr.payment_method || 'cash').toLowerCase()
    acc[method] = (acc[method] || 0) + 1
    return acc
  }, {})

  const totalPaymentsCount = filteredPayments.length
  const paymentMethodPieData = Object.entries(paymentMethodCounts).map(([method, count], idx) => {
    const colors = [OCEAN_TOKENS.teal, OCEAN_TOKENS.sky, OCEAN_TOKENS.emerald, OCEAN_TOKENS.amber, OCEAN_TOKENS.rose]
    return {
      name: method.toUpperCase(),
      value: Math.round((count / (totalPaymentsCount || 1)) * 100),
      count,
      color: colors[idx % colors.length]
    }
  })

  // Financial Revenue Metrics in Period
  const periodRevenue = filteredPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  const avgTransactionValue = totalPaymentsCount > 0 ? Math.round(periodRevenue / totalPaymentsCount) : 0

  // Attendance Method Breakdown
  const qrCheckins = filteredAttendance.filter((a) => a.access_method?.toLowerCase() === 'qr').length
  const manualCheckins = filteredAttendance.length - qrCheckins

  // Lead Conversion Metrics
  const totalEnquiryLeads = filteredEnquiries.length
  const convertedEnquiryLeads = filteredEnquiries.filter((e) => e.status === 'converted').length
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
          title="Business Intelligence & Reports"
          description="Actionable business analytics and performance metrics for your gym."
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
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Active Gym Members"
              value={metrics?.activeMembers || 0}
              subtext="Currently active membership subscriptions"
              icon={Users}
            />
            <StatCard
              title={`Period Revenue (${timeRange})`}
              value={formatCurrency(periodRevenue)}
              subtext={`Collections recorded in last ${timeRange === '7D' ? '7 days' : timeRange === '30D' ? '30 days' : timeRange === '90D' ? '90 days' : '1 year'}`}
              icon={CreditCard}
            />
            <StatCard
              title={`Check-in Volume (${timeRange})`}
              value={filteredAttendance.length}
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
        )}

        {/* 2. TAB CONTENT VIEWS */}
        {reportTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Payment Methods Breakdown */}
            <Card className="lg:col-span-1 flex flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Payment Methods Share</CardTitle>
                <CardDescription className="text-xs">Revenue breakdown by payment collection method</CardDescription>
              </CardHeader>
              <CardContent className="pt-2 flex-1 flex flex-col items-center justify-center">
                {filteredPayments.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No payments in period"
                    description="Payment distribution will render once transactions are recorded."
                  />
                ) : (
                  <div className="w-full h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentMethodPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={75}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {paymentMethodPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="hsl(222 40% 11%)" strokeWidth={2} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />
                        <Legend verticalAlign="bottom" height={36} formatter={(val) => <span className="text-xs text-muted-foreground font-medium">{val}</span>} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Gym Operational Health Summary */}
            <Card className="lg:col-span-2 flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Gym Operational Health Summary</CardTitle>
                <CardDescription className="text-xs">Live facility status & subscription summary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Total Registered Members</span>
                    <span className="text-sm font-bold text-primary font-mono">{metrics?.totalMembers || 0}</span>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Active Subscriptions</span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">{metrics?.activeMembers || 0}</span>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Memberships Expiring Soon (7 Days)</span>
                    <span className="text-sm font-bold text-amber-400 font-mono">{metrics?.expiringSoon || 0}</span>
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
              <CardTitle className="text-base font-semibold">Revenue & Financial Ledger Report ({timeRange})</CardTitle>
              <CardDescription className="text-xs">Detailed transaction breakdown across recorded payments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Collected ({timeRange})</span>
                  <span className="text-xl font-extrabold text-emerald-400 font-mono block">{formatCurrency(periodRevenue)}</span>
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
                        <span className="font-extrabold text-primary block font-mono">{item.value}%</span>
                        <span className="text-[10px] text-muted-foreground">{item.count} Transactions</span>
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
              <CardDescription className="text-xs">Facility entry volume and check-in access methods</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs space-y-1">
                  <span className="text-muted-foreground block font-medium">Total Check-ins ({timeRange})</span>
                  <span className="text-xl font-extrabold text-sky-400 font-mono block">{filteredAttendance.length}</span>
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
            <span className="text-xs font-bold text-slate-700 block mt-1">Period: {timeRange === '7D' ? 'Last 7 Days' : timeRange === '30D' ? 'Last 30 Days' : timeRange === '90D' ? 'Last 90 Days' : 'Last 1 Year'} ({timeRange})</span>
            <span className="text-[11px] text-slate-500 block">Generated: {formatDate(new Date().toISOString())}</span>
          </div>
        </div>

        {/* Section 1: Executive KPI Performance Summary */}
        <div className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">1. Executive KPI Summary</h2>
          <div className="grid grid-cols-4 gap-4 pt-1">
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Active Gym Members</span>
              <span className="text-xl font-extrabold text-slate-900 block font-mono">{metrics?.activeMembers || 0}</span>
              <span className="text-[10px] text-slate-500 block">Currently active subscriptions</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Period Revenue ({timeRange})</span>
              <span className="text-xl font-extrabold text-emerald-700 block font-mono">{formatCurrency(periodRevenue)}</span>
              <span className="text-[10px] text-slate-500 block">Total revenue collected</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg bg-slate-50">
              <span className="text-[11px] text-slate-600 font-bold uppercase block">Check-in Volume ({timeRange})</span>
              <span className="text-xl font-extrabold text-slate-900 block font-mono">{filteredAttendance.length}</span>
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
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">2. Financial Revenue & Payment Methods Analysis</h2>
          <div className="grid grid-cols-3 gap-4 pt-1">
            <div className="p-3 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-600 block">Total Revenue Collected ({timeRange})</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{formatCurrency(periodRevenue)}</span>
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
                const methodAmount = filteredPayments
                  .filter((p) => (p.payment_method || 'cash').toLowerCase() === item.name.toLowerCase())
                  .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
                return (
                  <tr key={item.name} className="border-b border-slate-200">
                    <td className="p-2 font-bold border-r border-slate-200 text-slate-900">{item.name}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono">{item.count}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono">{item.value}%</td>
                    <td className="p-2 text-right font-bold font-mono text-emerald-800">{formatCurrency(methodAmount)}</td>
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
              <span className="font-bold text-slate-900 text-base font-mono">{metrics?.totalMembers || 0}</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center">
              <span className="font-semibold text-slate-700">Active Subscriptions</span>
              <span className="font-bold text-emerald-700 text-base font-mono">{metrics?.activeMembers || 0}</span>
            </div>
            <div className="p-3 border border-slate-300 rounded-lg flex justify-between items-center">
              <span className="font-semibold text-slate-700">Memberships Expiring Soon (7 Days)</span>
              <span className="font-bold text-amber-700 text-base font-mono">{metrics?.expiringSoon || 0}</span>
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
              <span className="text-[11px] text-slate-600 block">Total Entry Visits ({timeRange})</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{filteredAttendance.length}</span>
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
