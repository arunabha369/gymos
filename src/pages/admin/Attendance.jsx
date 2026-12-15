import { businessDate, GYM_TIME_ZONE } from '@/lib/businessDate'
import { gymPeriod } from '@/lib/reporting'
import React, { useRef, useState, useEffect, useCallback } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { downloadCsv, stamp, localDateTime } from '@/utils/csvExport'
import { StatCard } from '@/components/ui/stat-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { QuickCheckInModal } from '@/components/admin/attendance/QuickCheckInModal'
import { QrScannerModal } from '@/components/admin/attendance/QrScannerModal'
import { AssignMembershipModal } from '@/components/admin/memberships/AssignMembershipModal'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { useToast } from '@/hooks/useToast'
import {
  fetchAttendanceLogs,
  checkOutMember,
  fetchActiveGymOccupancyCount,
  calculateAverageSessionDuration,
  calculatePeakTimeHour
} from '@/services/attendanceService'
import {
  CalendarCheck,
  Clock,
  Search,
  LogOut,
  Zap,
  Activity,
  Flame,
  UserCheck,
  QrCode,
  Calendar,
  Download
} from 'lucide-react'

export function Attendance() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [logs, setLogs] = useState([])
  const [activeGymOccupancy, setActiveGymOccupancy] = useState(0)

  const [search, setSearch] = useState('')
  const [dateRange, setDateRange] = useState('today')
  const [customStartDate, setCustomStartDate] = useState(() => businessDate())
  const [customEndDate, setCustomEndDate] = useState(() => businessDate())
  const [loadError, setLoadError] = useState(null)
  const [page, setPage] = useState(0)
  const request = useRef(0)
  const invalidRange = dateRange === 'custom' && (!customStartDate || !customEndDate || customStartDate > customEndDate)
  const period = invalidRange ? null : gymPeriod(dateRange, undefined, customStartDate, customEndDate)

  // Modals state
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false)
  const [assignMemberTarget, setAssignMemberTarget] = useState(null)
  const [renewMemberTarget, setRenewMemberTarget] = useState(null)

  const loadAttendance = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    setLoadError(null)
    setPage(0)
    try {
      const [data, occupancyCount] = await Promise.all([
        fetchAttendanceLogs({
          dateRange,
          customStartDate: dateRange === 'custom' ? customStartDate : null,
          customEndDate: dateRange === 'custom' ? customEndDate : null,
          search
        }),
        fetchActiveGymOccupancyCount()
      ])

      if (request.current !== id) return
      setLogs(data || [])
      setActiveGymOccupancy(occupancyCount || 0)
    } catch (err) {
      console.error('[Attendance] Load error:', err)
      if (request.current !== id) return
      setLogs([])
      setLoadError(invalidRange ? 'Choose a valid date range.' : 'Could not load attendance. Please retry.')
    } finally {
      if (request.current === id) setLoading(false)
    }
  }, [dateRange, customStartDate, customEndDate, search])

  useEffect(() => {
    const timer = setTimeout(loadAttendance, search ? 200 : 0)
    return () => { clearTimeout(timer); request.current++ }
  }, [loadAttendance])

  const handleExport = () => {
    if (logs.length === 0) {
      toast.error('Nothing to export', 'No check-ins in the selected period.')
      return
    }
    downloadCsv(`attendance-${dateRange}-${stamp()}`, logs, [
      { label: 'Member code', value: (l) => l.members?.member_code },
      { label: 'Member', value: (l) => l.members?.full_name },
      { label: 'Phone', value: (l) => l.members?.phone },
      { label: 'Checked in', value: (l) => localDateTime(l.check_in_time) },
      { label: 'Checked out', value: (l) => localDateTime(l.check_out_time) },
      { label: 'Minutes', value: (l) => l.check_out_time ? Math.round((new Date(l.check_out_time) - new Date(l.check_in_time)) / 60000) : '' },
      { label: 'Method', value: (l) => l.access_method },
      { label: 'Recorded by', value: (l) => l.recorded_by }
    ])
    toast.success('Export ready', `${logs.length} check-ins saved to a CSV file.`)
  }

  const handleCheckOut = async (logId, memberName) => {
    try {
      await checkOutMember(logId)
      toast.success('Member Checked Out', `${memberName || 'Member'} checked out successfully.`)
      loadAttendance()
    } catch (err) {
      console.error('[Attendance] Check-out error:', err)
      toast.error('Check-out Error', err.message || 'Could not record check-out.')
    }
  }

  const formatTimeOnly = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true, timeZone: GYM_TIME_ZONE
    })
  }

  // Dynamic KPI Calculations from Real Supabase Data
  const totalCheckIns = logs.length
  const avgDurationStr = calculateAverageSessionDuration(logs)
  const peakTimeStr = calculatePeakTimeHour(logs)

  const filterTabs = [
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: 'custom', label: 'Custom Range' }
  ]

  const columns = [
    {
      header: 'Member',
      accessorKey: 'members',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-xs shrink-0 border border-primary/30">
            {row.members?.full_name?.charAt(0) || 'M'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-foreground text-xs truncate">{row.members?.full_name}</span>
            <span className="text-[11px] text-muted-foreground">{row.members?.phone}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Member Code',
      accessorKey: 'member_code',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-primary">
          {row.members?.member_code || '—'}
        </span>
      )
    },
    {
      header: 'Membership',
      accessorKey: 'memberships',
      render: (row) => (
        <span className="text-xs text-foreground font-medium">
          {row.memberships?.membership_plans?.name || 'Subscription Contract'}
        </span>
      )
    },
    {
      header: 'Check-In',
      accessorKey: 'check_in_time',
      render: (row) => (
        <span className="text-xs font-semibold text-foreground">
          {formatTimeOnly(row.check_in_time)}
        </span>
      )
    },
    {
      header: 'Check-Out',
      accessorKey: 'check_out_time',
      render: (row) => row.check_out_time ? (
        <span className="text-xs text-muted-foreground">{formatTimeOnly(row.check_out_time)}</span>
      ) : (
        <span className="text-xs text-emerald-400 font-medium italic">Inside Gym</span>
      )
    },
    {
      header: 'Duration',
      accessorKey: 'duration',
      render: (row) => (
        <span className="text-xs font-medium text-foreground">
          {row.duration}
        </span>
      )
    },
    {
      header: 'Method',
      accessorKey: 'access_method',
      render: (row) => (
        <Badge
          variant={row.access_method === 'qr' ? 'emerald' : 'outline'}
          className="text-[10px] font-mono uppercase tracking-wider"
        >
          {row.access_method || row.attendance_method || 'manual'}
        </Badge>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => !row.check_out_time ? (
        <Badge variant="emerald" className="text-[10px] gap-1 animate-pulse">
          <Zap className="w-3 h-3 text-emerald-400 fill-current" />
          <span>Inside</span>
        </Badge>
      ) : (
        <Badge variant="muted" className="text-[10px]">
          Completed
        </Badge>
      )
    },
    {
      header: 'Actions',
      accessorKey: 'action',
      render: (row) => !row.check_out_time ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => handleCheckOut(row.id, row.members?.full_name)}
          className="text-xs gap-1 h-7 text-amber-300 hover:bg-amber-500/20 shadow-sm"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Check Out</span>
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground font-mono">Closed</span>
      )
    }
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description={period ? `${period.label} · IST` : "Select dates"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="lg" variant="outline" disabled={loading || !!loadError} onClick={handleExport} className="gap-2 px-3 text-sm">
              <Download className="w-5 h-5" />
              <span>Export</span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setIsQrScannerOpen(true)}
              className="gap-2 px-3 text-sm border-primary/40 text-primary hover:bg-primary/10 shadow-sm"
            >
              <QrCode className="w-5 h-5 text-primary" />
              <span>Scan QR</span>
            </Button>
            <Button size="lg" onClick={() => setIsCheckInOpen(true)} className="gap-1 px-3 text-sm">
              <Zap className="w-5 h-5 text-primary-foreground fill-current" />
              <span>Check in</span>
            </Button>
          </div>
        }
      />

      {/* DYNAMIC KPI CARDS DERIVED FROM REAL SUPABASE DATA */}
      <div className="desk-stats grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-4">
        <StatCard
          title="Inside now"
          value={loading || loadError ? '—' : activeGymOccupancy}
          subtext="Members currently inside gym"
          icon={Activity}
        />
        <StatCard
          title="Check-ins"
          value={loading || loadError ? '—' : totalCheckIns}
          subtext={period?.label}
          icon={CalendarCheck}
        />
        <StatCard
          title="Average visit"
          value={loading || loadError ? '—' : avgDurationStr}
          subtext="Calculated from completed sessions"
          icon={Clock}
        />
        <StatCard
          title="Peak hour · IST"
          value={loading || loadError ? '—' : peakTimeStr}
          subtext="Hour with highest check-ins"
          icon={Flame}
        />
      </div>

      {/* FILTERS & SEARCH BAR */}
      <div className="space-y-3 bg-card p-3.5 rounded-xl border border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-0 flex-[1_1_14rem]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              aria-label="Search visits by member name, phone or code" placeholder="Search visits"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Tabs
            className="flex-[2_1_29rem]"
            tabs={filterTabs}
            activeTab={dateRange}
            onChange={setDateRange}
          />
        </div>

        {/* CUSTOM DATE RANGE PICKER INPUTS */}
        {dateRange === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/40 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-medium">From:</span>
              <Input
                type="date" aria-label="Start date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-8 text-xs w-44"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-medium">To:</span>
              <Input
                type="date" aria-label="End date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-8 text-xs w-44"
              />
            </div>
            <Button size="sm" onClick={loadAttendance} className="h-8 text-xs">
              Apply Filter
            </Button>
          </div>
        )}
      </div>

      {/* ATTENDANCE DATA TABLE WITH EMPTY STATE */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {loadError ? (
          <div role="alert" className="flex items-center justify-between gap-3 p-4 text-sm">
            {loadError}<Button onClick={loadAttendance} variant="outline" disabled={invalidRange}>Retry</Button>
          </div>
        ) : <DataTable
          mobileCards
          columns={columns}
          data={logs.slice(page * 50, page * 50 + 50)}
          isLoading={loading}
          emptyTitle="No check-ins recorded for this period."
          emptyDescription="Click Scan QR or Fast Check In to record member entries."
        />}
        {!loading && logs.length > 50 && (
          <div className="flex items-center justify-between p-3 text-sm border-t border-border">
            <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
            {page + 1} / {Math.ceil(logs.length / 50)}
            <Button variant="outline" disabled={(page + 1) * 50 >= logs.length} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </div>

      {/* MODALS */}
      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        onSuccess={loadAttendance}
        onOpenFastCheckIn={() => setIsCheckInOpen(true)}
      />

      <QuickCheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        onSuccess={loadAttendance}
        onOpenAssignMembership={(member) => setAssignMemberTarget(member)}
        onOpenRenewMembership={(member) => setRenewMemberTarget(member)}
      />

      {assignMemberTarget && (
        <AssignMembershipModal
          isOpen={!!assignMemberTarget}
          onClose={() => setAssignMemberTarget(null)}
          member={assignMemberTarget}
          onSuccess={() => {
            setAssignMemberTarget(null)
            loadAttendance()
          }}
        />
      )}

      {renewMemberTarget && (
        <RenewMembershipModal
          isOpen={!!renewMemberTarget}
          onClose={() => setRenewMemberTarget(null)}
          member={renewMemberTarget}
          membership={renewMemberTarget.memberships?.[0]}
          onSuccess={() => {
            setRenewMemberTarget(null)
            loadAttendance()
          }}
        />
      )}
    </div>
  )
}
