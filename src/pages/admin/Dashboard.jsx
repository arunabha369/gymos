import React, { useEffect, useState } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { QuickActionModal } from '@/components/layout/QuickActionModal'
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { QuickCheckInModal } from '@/components/admin/attendance/QuickCheckInModal'
import { AssignMembershipModal } from '@/components/admin/memberships/AssignMembershipModal'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { OwnerCharts } from '@/components/admin/dashboard/OwnerCharts'
import { useAuth } from '@/hooks/useAuth'
import { canSeeMoney } from '@/lib/access'
import { useToast } from '@/hooks/useToast'
import {
  fetchDashboardMetrics,
  fetchExpiringMemberships,
  fetchRecentPayments,
  fetchRecentEnquiries
} from '@/services/dashboardService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { businessDate } from '@/lib/businessDate'
import { ENQUIRY_STATUS_CONFIG } from '@/lib/constants'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  UserCheck,
  Clock,
  CalendarCheck,
  CreditCard,
  AlertCircle,
  UserPlus,
  XCircle,
  Dumbbell,
  Award
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend
} from 'recharts'

// Shadcn Teal Color Palette for Donut & Distribution Charts
const SHADCN_CHART_COLORS = {
  active: 'hsl(174, 72%, 43%)',    // Teal Primary
  expiring: 'hsl(38, 92%, 50%)',   // Amber
  expired: 'hsl(0, 84%, 60%)'      // Rose Red
}

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0]
    return (
      <div className="rounded-xl border border-border bg-card p-2.5 shadow-xl text-xs font-semibold text-foreground flex items-center gap-2.5">
        <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: data.payload.color || data.color }} />
        <span className="text-foreground">{data.name} :</span>
        <span className="font-extrabold text-foreground">{data.value}</span>
      </div>
    )
  }
  return null
}

export function Dashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const showMoney = canSeeMoney(profile?.role)
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [quickActionOpen, setQuickActionOpen] = useState(false)

  // Direct Operational Modal States
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false)
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)
  const [isAssignMembershipOpen, setIsAssignMembershipOpen] = useState(false)

  // Renew Membership target state
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false)
  const [selectedRenewTarget, setSelectedRenewTarget] = useState(null)

  // Dashboard state loaded from Supabase service exclusively
  const [metrics, setMetrics] = useState(null)
  const [expiringList, setExpiringList] = useState([])
  const [paymentsList, setPaymentsList] = useState([])
  const [enquiriesList, setEnquiriesList] = useState([])

  const [metricsError, setMetricsError] = useState(null)

  const handleOpenRenewModal = (membershipRow) => {
    setSelectedRenewTarget(membershipRow)
    setIsRenewModalOpen(true)
  }

  const loadDashboardData = async () => {
    setLoading(true)
    setMetricsError(null)
    try {
      const liveMetrics = await fetchDashboardMetrics()

      if (!liveMetrics) {
        setMetricsError('Could not load dashboard metrics from database.')
      } else {
        setMetrics(liveMetrics)
      }

      const liveExpiring = await fetchExpiringMemberships(5)
      const livePayments = await fetchRecentPayments(5)
      const liveEnquiries = await fetchRecentEnquiries(5)

      setExpiringList(liveExpiring || [])
      setPaymentsList(livePayments || [])
      setEnquiriesList(liveEnquiries || [])
    } catch (err) {
      console.error('[Dashboard] Error loading dashboard data:', err)
      setMetricsError(err.message || 'Could not load metrics.')
      toast.error('Dashboard Error', 'Could not load metrics from Supabase database.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboardData()
  }, [])

  // Dynamic Donut chart dataset based purely on live Supabase metrics
  const donutData = [
    { name: 'Active', value: metrics?.activeContracts || 0, color: SHADCN_CHART_COLORS.active },
    { name: 'Expiring', value: metrics?.expiringContracts || 0, color: SHADCN_CHART_COLORS.expiring },
    { name: 'Expired', value: metrics?.expiredContracts || 0, color: SHADCN_CHART_COLORS.expired }
  ]

  const totalDonutValue = (metrics?.activeContracts || 0) + (metrics?.expiringContracts || 0) + (metrics?.expiredContracts || 0)
  const visibleSlices = donutData.filter((d) => d.value > 0)

  // Column definitions for operational data table
  const expiringColumns = [
    {
      header: 'Member Code',
      accessorKey: 'member_code',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-primary">
          {row.members?.member_code || row.member_code || '—'}
        </span>
      )
    },
    {
      header: 'Name',
      accessorKey: 'full_name',
      render: (row) => (
        <span className="font-semibold text-foreground text-xs">
          {row.members?.full_name || row.full_name || '—'}
        </span>
      )
    },
    {
      header: 'Phone',
      accessorKey: 'phone',
      render: (row) => (
        <span className="text-muted-foreground text-xs font-mono">
          {row.members?.phone || row.phone || '—'}
        </span>
      )
    },
    {
      header: 'Expiry Date',
      accessorKey: 'end_date',
      render: (row) => (
        <span className="font-medium text-rose-400 text-xs">{formatDate(row.end_date)}</span>
      )
    },
    {
      header: 'Action',
      accessorKey: 'action',
      render: (row) => {
        const todayStr = businessDate()
        const isScheduled = row.start_date > todayStr

        if (isScheduled) {
          return (
            <Badge variant="sky" className="text-[10px] font-bold px-2 py-0.5 border border-sky-400/30">
              Scheduled
            </Badge>
          )
        }

        return (
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleOpenRenewModal(row)}
            className="h-7 text-[11px] px-2.5 hover:bg-emerald-500/10 hover:text-emerald-400 font-bold border-emerald-500/30"
          >
            Renew
          </Button>
        )
      }
    }
  ]

  return (
    <div className="space-y-6">
      {/* TOP HEADER WITH OPERATIONAL ACTIONS */}
      <PageHeader
        title="Gym Dashboard"
        description="Real-time membership and gym management controls."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setIsAddMemberOpen(true)} className="gap-1.5 shadow-sm">
              <UserPlus className="w-4 h-4" />
              <span>Add Member</span>
            </Button>
            {showMoney && (
              <Button size="sm" variant="secondary" onClick={() => setIsRecordPaymentOpen(true)} className="gap-1.5">
                <CreditCard className="w-4 h-4" />
                <span>Record Payment</span>
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setIsCheckInOpen(true)} className="gap-1.5">
              <CalendarCheck className="w-4 h-4 text-emerald-400" />
              <span>Check In</span>
            </Button>
          </div>
        }
      />

      {/* 8 KPI CARDS RESPONSIVE GRID */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Members"
            value={metrics?.totalMembers || 0}
            subtext="Registered in gym directory"
            icon={Users}
          />
          <StatCard
            title="Active Members"
            value={metrics?.activeMembers || 0}
            subtext="Valid membership contracts"
            icon={UserCheck}
          />
          <StatCard
            title="Expiring Soon"
            value={metrics?.expiringWithoutRenewal ?? metrics?.expiringSoon ?? 0}
            subtext="Ends in 7 days, not yet renewed"
            icon={Clock}
            onClick={() => navigate('/follow-ups?tab=renewals')}
          />
          <StatCard
            title="Today Check-ins"
            value={metrics?.todayAttendance || 0}
            subtext={`${metrics?.insideNow || 0} inside now · ${metrics?.uniqueVisitorsToday || 0} people today`}
            icon={CalendarCheck}
            onClick={() => navigate('/attendance')}
          />
          {showMoney && (
            <>
          <StatCard
            title="Collected This Month"
            value={metrics?.monthlyRevenue == null ? '—' : formatCurrency(metrics.monthlyRevenue)}
            subtext={metrics?.moneyError ? 'Could not load money figures' : `Today ${formatCurrency(metrics?.collectedToday || 0)} · paid and part-paid receipts`}
            icon={CreditCard}
            onClick={() => navigate('/payments?tab=receipts')}
          />
          <StatCard
            title="Due Now"
            value={metrics?.actionableDues == null ? '—' : formatCurrency(metrics.actionableDues)}
            subtext={metrics?.actionableDues == null ? 'Could not load dues' : `${metrics.actionablePeople} people · ${formatCurrency(metrics.pendingDues)} owed in total`}
            icon={AlertCircle}
            onClick={() => navigate('/payments?tab=dues&bucket=actionable')}
          />
            </>
          )}
          <StatCard
            title="New Members"
            value={metrics?.newMembers || 0}
            subtext="Joined current month"
            icon={UserPlus}
          />
          <StatCard
            title="Expired Memberships"
            value={metrics?.expiredMemberships || 0}
            subtext="Lapsed contracts"
            icon={XCircle}
          />
        </div>
      )}

      {/* TRAINER OPERATIONS METRICS SECTION */}
      <div className="bg-card p-4 rounded-xl border border-border space-y-3">
        <div className="flex items-center justify-between border-b border-border/40 pb-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <Award className="w-4 h-4 text-primary" /> Trainer Operations & Personal Training
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/trainers')}
            className="text-xs text-primary hover:text-primary/90 h-6 px-2"
          >
            Manage Trainers →
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-0.5 text-center sm:text-left">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Sessions Today</span>
            <p className="text-lg font-extrabold text-primary">{metrics?.sessionsToday || 0}</p>
          </div>
          <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-0.5 text-center sm:text-left">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Trainers Available Today</span>
            <p className="text-lg font-extrabold text-emerald-400">{metrics?.trainersAvailableToday || 0}</p>
          </div>
          <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-0.5 text-center sm:text-left">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Upcoming Sessions</span>
            <p className="text-lg font-extrabold text-sky-400">{metrics?.upcomingSessionsCount || 0}</p>
          </div>
          <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-0.5 text-center sm:text-left">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Sessions This Week</span>
            <p className="text-lg font-extrabold text-amber-400">{metrics?.sessionsThisWeekCount || 0}</p>
          </div>
        </div>
      </div>

      {/* OWNER MONEY CHARTS (owner/admin only; same figures as Payments and Reports) */}
      {showMoney && metrics?.owner && <OwnerCharts owner={metrics.owner} />}

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Membership Status</CardTitle>
            <CardDescription className="text-xs">Live database tier distribution</CardDescription>
          </CardHeader>
          <CardContent className="pt-2 flex-1 flex flex-col items-center justify-center">
            {metrics?.hasMembershipsQueryError ? (
              <div className="flex flex-col items-center justify-center h-56 text-center space-y-2 text-rose-400 p-4">
                <AlertCircle className="w-8 h-8 text-rose-400/60" />
                <p className="text-xs font-semibold text-rose-300">Could not load membership data</p>
                <p className="text-[11px] text-rose-400/80 max-w-[220px]">
                  Failed to load status distribution from database.
                </p>
              </div>
            ) : metrics && metrics.totalMembershipsCount > 0 ? (
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={visibleSlices}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={visibleSlices.length > 1 ? 4 : 0}
                      dataKey="value"
                    >
                      {visibleSlices.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="hsl(222 40% 11%)" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      formatter={(value) => {
                        const item = donutData.find((d) => d.name === value)
                        return (
                          <span className="text-xs text-muted-foreground font-medium">
                            {value} ({item?.value || 0})
                          </span>
                        )
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-56 text-center space-y-2 text-muted-foreground p-4">
                <Dumbbell className="w-8 h-8 text-muted-foreground/40" />
                <p className="text-xs font-semibold text-foreground">No membership contracts yet</p>
                <p className="text-[11px] text-muted-foreground max-w-[220px]">
                  Membership status will appear here once members have active contracts.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Operational Tables */}
        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <span>Expiring Memberships</span>
              </CardTitle>
              <CardDescription className="text-xs">Live database contracts expiring soon</CardDescription>
            </div>
            <Badge variant="amber" className="text-[10px]">{expiringList.length} Pending</Badge>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            <DataTable columns={expiringColumns} data={expiringList} isLoading={loading} emptyTitle="No memberships expiring soon" emptyDescription="All member contracts are up to date in Supabase." />
          </CardContent>
        </Card>
      </div>

      {/* OPERATIONAL MODALS */}
      {isAddMemberOpen && (
        <MemberFormModal
          isOpen={isAddMemberOpen}
          onClose={() => setIsAddMemberOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isRecordPaymentOpen && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          onClose={() => setIsRecordPaymentOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isCheckInOpen && (
        <QuickCheckInModal
          isOpen={isCheckInOpen}
          onClose={() => setIsCheckInOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isAssignMembershipOpen && (
        <AssignMembershipModal
          isOpen={isAssignMembershipOpen}
          onClose={() => setIsAssignMembershipOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isRenewModalOpen && (
        <RenewMembershipModal
          isOpen={isRenewModalOpen}
          onClose={() => {
            setIsRenewModalOpen(false)
            setSelectedRenewTarget(null)
          }}
          member={selectedRenewTarget?.members || { id: selectedRenewTarget?.member_id }}
          currentMembership={selectedRenewTarget}
          onSuccess={loadDashboardData}
        />
      )}

      {/* Quick Action Modal Trigger */}
      <QuickActionModal
        isOpen={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
        onOpenAddMember={() => setIsAddMemberOpen(true)}
        onOpenRecordPayment={() => setIsRecordPaymentOpen(true)}
        onOpenCheckIn={() => setIsCheckInOpen(true)}
        onOpenAddMembership={() => setIsAssignMembershipOpen(true)}
      />
    </div>
  )
}
