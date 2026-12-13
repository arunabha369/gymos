import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { useToast } from '@/hooks/useToast'
import { fetchTrainers } from '@/services/trainerService'
import {
  checkInTrainer,
  checkOutTrainer,
  fetchTrainerAttendanceLogs
} from '@/services/trainerAttendanceService'
import { TrainerQrScannerModal } from '@/components/admin/trainers/TrainerQrScannerModal'
import { TrainerQrPassModal } from '@/components/admin/trainers/TrainerQrPassModal'
import { TrainerSummaryModal } from '@/components/admin/trainers/TrainerSummaryModal'
import { formatDate } from '@/lib/utils'
import {
  LogIn,
  LogOut,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronRight,
  QrCode,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Users,
  Search,
  Filter,
  LayoutGrid,
  List,
  UserX,
  Eye,
  UserCheck,
  History
} from 'lucide-react'

function getTodayString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatTimeString(isoString) {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
  } catch (e) {
    return '—'
  }
}

export function TrainerAttendanceView() {
  const { toast } = useToast()
  const [selectedDate, setSelectedDate] = useState(getTodayString())
  const [loading, setLoading] = useState(true)
  const [trainers, setTrainers] = useState([])
  const [attendanceLogs, setAttendanceLogs] = useState([])

  // Sub-tab: 'roster' (Today's Operations) vs 'history' (History Logs & Reports)
  const [attendanceTab, setAttendanceTab] = useState('roster')
  const [viewMode, setViewMode] = useState('cards') // 'cards' | 'table'
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'inside' | 'completed' | 'absent'

  // Modals State
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false)
  const [isQrPassOpen, setIsQrPassOpen] = useState(false)
  const [qrPassTrainer, setQrPassTrainer] = useState(null)
  const [summaryRecord, setSummaryRecord] = useState(null)
  const [summaryTrainer, setSummaryTrainer] = useState(null)

  // Action Pending Loading State per Trainer
  const [actionPendingId, setActionPendingId] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [trainersList, logsList] = await Promise.all([
        fetchTrainers({ status: 'active' }),
        fetchTrainerAttendanceLogs({ dateFilter: selectedDate, limit: 200 })
      ])
      setTrainers(trainersList || [])
      setAttendanceLogs(logsList || [])
    } catch (error) {
      console.error('[TrainerAttendanceView] Error loading attendance records:', error)
      toast.error('Error', 'Could not load trainer attendance records.')
    } finally {
      setLoading(false)
    }
  }, [selectedDate, toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Date Navigation Helpers
  const handleToday = () => setSelectedDate(getTodayString())
  const handlePrevDay = () => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() - 1)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    setSelectedDate(`${year}-${month}-${day}`)
  }
  const handleNextDay = () => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + 1)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    setSelectedDate(`${year}-${month}-${day}`)
  }

  // Handle Manual Check-In (State: NOT CHECKED IN -> INSIDE)
  const handleCheckIn = async (trainer) => {
    try {
      setActionPendingId(trainer.id)
      const res = await checkInTrainer({
        trainerId: trainer.id,
        attendanceMethod: 'manual',
        recordedBy: 'Staff'
      })
      const checkInFormattedTime = formatTimeString(res.check_in_time)
      toast.success('Check-In Successful', `✓ ${trainer.name} checked in at ${checkInFormattedTime}`)
      await loadData()
    } catch (error) {
      toast.error('Check-In Blocked', error.message || 'Could not record check-in.')
    } finally {
      setActionPendingId(null)
    }
  }

  // Handle Manual Check-Out (State: INSIDE -> COMPLETED)
  const handleCheckOut = async (attendanceRecord, trainerName) => {
    if (!attendanceRecord?.id) {
      toast.error('Check-Out Failed', 'No active check-in session found for this trainer.')
      return
    }

    try {
      setActionPendingId(attendanceRecord.trainer_id)
      const res = await checkOutTrainer(attendanceRecord.id, { recordedBy: 'Staff' })
      toast.success(
        'Check-Out Recorded',
        `✓ ${trainerName} checked out — ${res.duration || '0 mins'}`
      )
      await loadData()
    } catch (error) {
      toast.error('Check-Out Blocked', error.message || 'Could not record check-out.')
    } finally {
      setActionPendingId(null)
    }
  }

  const handleOpenSummary = (record, trainer) => {
    setSummaryRecord(record)
    setSummaryTrainer(trainer)
  }

  const isToday = selectedDate === getTodayString()

  // Compute State-Driven Roster for Selected Date
  const rosterData = useMemo(() => {
    return trainers.map((t) => {
      const trainerLogs = attendanceLogs.filter((l) => l.trainer_id === t.id)
      const activeLog = trainerLogs.find((l) => l.status === 'inside')
      const completedLog = trainerLogs.find((l) => l.status === 'completed')
      const currentLog = activeLog || completedLog || null

      let status = 'absent'
      if (activeLog) status = 'inside'
      else if (completedLog) status = 'completed'

      return {
        trainer: t,
        log: currentLog,
        activeLog,
        completedLog,
        status, // 'absent' | 'inside' | 'completed'
        method: currentLog?.attendance_method || '—',
        checkInTime: currentLog?.check_in_time || null,
        checkOutTime: currentLog?.check_out_time || null,
        duration: currentLog?.duration || '—'
      }
    })
  }, [trainers, attendanceLogs])

  // Filter Roster Data
  const filteredRoster = useMemo(() => {
    return rosterData.filter((item) => {
      if (search.trim()) {
        const term = search.toLowerCase()
        const tName = item.trainer.name?.toLowerCase() || ''
        const tSpec = item.trainer.specialization?.toLowerCase() || ''
        if (!tName.includes(term) && !tSpec.includes(term)) return false
      }

      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false
      }

      return true
    })
  }, [rosterData, search, statusFilter])

  // Top 3 Core Operational Summary Counters
  const absentCount = rosterData.filter((r) => r.status === 'absent').length
  const insideCount = rosterData.filter((r) => r.status === 'inside').length
  const completedCount = rosterData.filter((r) => r.status === 'completed').length

  // Data Table Columns
  const columns = [
    {
      header: 'Trainer',
      accessorKey: 'trainer',
      render: (row) => {
        const t = row.trainer
        const initials = t.name
          ?.split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'TR'

        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-primary/30 bg-card overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
              {t.profile_photo ? (
                <img src={t.profile_photo} alt={t.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/10 text-primary font-extrabold text-sm flex items-center justify-center">
                  {initials}
                </div>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-foreground text-xs">{t.name}</span>
              <span className="text-[11px] text-muted-foreground [overflow-wrap:anywhere]">{t.specialization || 'Fitness Coach'}</span>
            </div>
          </div>
        )
      }
    },
    {
      header: 'State',
      accessorKey: 'status',
      render: (row) => {
        if (row.status === 'inside') {
          return (
            <Badge variant="emerald" className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>INSIDE</span>
            </Badge>
          )
        }
        if (row.status === 'completed') {
          return (
            <Badge variant="sky" className="text-[9px] uppercase font-bold px-2 py-0.5">
              COMPLETED
            </Badge>
          )
        }
        return (
          <Badge variant="muted" className="text-[9px] uppercase font-bold px-2 py-0.5">
            NOT CHECKED IN
          </Badge>
        )
      }
    },
    {
      header: 'Check-in',
      accessorKey: 'checkInTime',
      render: (row) => (
        <span className="text-xs font-mono font-bold text-emerald-400">
          {formatTimeString(row.checkInTime)}
        </span>
      )
    },
    {
      header: 'Check-out',
      accessorKey: 'checkOutTime',
      render: (row) => (
        <span className="text-xs font-mono font-semibold text-muted-foreground">
          {row.checkOutTime ? formatTimeString(row.checkOutTime) : row.status === 'inside' ? <span className="text-emerald-400 font-bold animate-pulse">Active Now</span> : '—'}
        </span>
      )
    },
    {
      header: 'Duration',
      accessorKey: 'duration',
      render: (row) => (
        <span className="text-xs font-extrabold text-primary">
          {row.duration}
        </span>
      )
    },
    {
      header: 'Primary Action',
      accessorKey: 'actions',
      render: (row) => {
        const isPending = actionPendingId === row.trainer.id

        if (row.status === 'inside') {
          return (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                onClick={() => handleCheckOut(row.activeLog, row.trainer.name)}
                disabled={isPending}
                className="h-7 text-xs font-bold gap-1 bg-rose-500 hover:bg-rose-600 text-white shadow-xs"
              >
                <LogOut className="w-3 h-3" />
                <span>{isPending ? 'Saving...' : 'Check Out'}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setQrPassTrainer(row.trainer); setIsQrPassOpen(true); }}
                className="h-7 w-7 p-0 text-amber-400"
                title="View Digital QR Pass"
              >
                <QrCode className="w-3.5 h-3.5" />
              </Button>
            </div>
          )
        }

        if (row.status === 'completed') {
          return (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleOpenSummary(row.completedLog, row.trainer)}
                className="h-7 text-xs font-bold gap-1 text-sky-400 border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20"
              >
                <Eye className="w-3 h-3" />
                <span>View Summary</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setQrPassTrainer(row.trainer); setIsQrPassOpen(true); }}
                className="h-7 w-7 p-0 text-amber-400"
                title="View Digital QR Pass"
              >
                <QrCode className="w-3.5 h-3.5" />
              </Button>
            </div>
          )
        }

        return (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              onClick={() => handleCheckIn(row.trainer)}
              disabled={isPending}
              className="h-7 text-xs font-bold gap-1 bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs"
            >
              <LogIn className="w-3 h-3" />
              <span>{isPending ? 'Saving...' : 'Check In'}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setQrPassTrainer(row.trainer); setIsQrPassOpen(true); }}
              className="h-7 w-7 p-0 text-amber-400"
              title="View Digital QR Pass"
            >
              <QrCode className="w-3.5 h-3.5" />
            </Button>
          </div>
        )
      }
    }
  ]

  return (
    <div className="space-y-6">
      
      {/* 1. PROMINENT TOP HERO ACTION BAR */}
      <div className="p-5 rounded-2xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/10 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-extrabold text-foreground flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" /> Trainer Attendance Operations
          </h3>
          <p className="text-xs text-muted-foreground">
            Simple state-driven check-in & check-out tracking for fitness staff.
          </p>
        </div>

        {/* PROMINENT PRIMARY ACTIONS */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="default"
            onClick={() => setIsQrScannerOpen(true)}
            className="h-10 px-4 text-xs font-extrabold gap-2 bg-emerald-500 hover:bg-emerald-600 text-white shadow-md transition-all hover:scale-[1.02]"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Trainer QR</span>
          </Button>

          <div className="h-6 w-px bg-border mx-1 hidden sm:block"></div>

          {/* DATE NAVIGATOR */}
          <div className="trainer-day flex flex-wrap items-center gap-1.5 bg-card border border-border p-1 rounded-xl shadow-xs">
            <Button variant="ghost" size="sm" onClick={handlePrevDay} className="h-8 w-8 p-0">
              <ChevronLeft className="w-4 h-4" />
            </Button>

            <Button
              variant={isToday ? 'secondary' : 'ghost'}
              size="sm"
              onClick={handleToday}
              className="h-8 px-2.5 text-xs font-bold"
            >
              Today
            </Button>

            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-44 text-xs h-8 font-semibold border-0 shadow-none bg-transparent"
            />

            <Button variant="ghost" size="sm" onClick={handleNextDay} className="h-8 w-8 p-0">
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* 2. TOP 3 OPERATIONAL SUMMARY COUNTERS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* NOT CHECKED IN */}
        <div className="p-4 rounded-2xl border border-border/80 bg-card flex items-center justify-between shadow-xs">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <UserX className="w-4 h-4 text-rose-400" /> Not Checked In
            </span>
            <p className="text-3xl font-extrabold text-foreground">{absentCount}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground font-bold">
            {Math.round((absentCount / (trainers.length || 1)) * 100)}%
          </div>
        </div>

        {/* CURRENTLY INSIDE */}
        <div className="p-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between shadow-xs">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <LogIn className="w-4 h-4 text-emerald-400" /> Currently Inside
            </span>
            <p className="text-3xl font-extrabold text-emerald-400">{insideCount}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300 font-bold">
            {Math.round((insideCount / (trainers.length || 1)) * 100)}%
          </div>
        </div>

        {/* COMPLETED TODAY */}
        <div className="p-4 rounded-2xl border border-sky-500/40 bg-sky-500/10 flex items-center justify-between shadow-xs">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-sky-400" /> Completed Today
            </span>
            <p className="text-3xl font-extrabold text-sky-400">{completedCount}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-500/20 flex items-center justify-center text-sky-300 font-bold">
            {Math.round((completedCount / (trainers.length || 1)) * 100)}%
          </div>
        </div>
      </div>

      {/* 3. SUB-TABS & SEARCH BAR */}
      <div className="p-3.5 rounded-2xl border border-border bg-card flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 shadow-xs">
        {/* SUB-TABS: DAILY OPERATIONS VS HISTORY LOGS */}
        <div className="flex flex-wrap items-center gap-1 bg-muted/40 p-1 rounded-xl border border-border/40">
          <button
            type="button"
            onClick={() => setAttendanceTab('roster')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 ${
              attendanceTab === 'roster'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Today's Roster ({trainers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAttendanceTab('history')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 ${
              attendanceTab === 'history'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Attendance History Logs</span>
          </button>
        </div>

        {/* SEARCH & CONTROLS */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[11rem] flex-1 sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Find a coach"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>

          {attendanceTab === 'roster' && (
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44 text-xs h-8"
            >
              <option value="all">All States</option>
              <option value="absent">Not Checked In</option>
              <option value="inside">Currently Inside</option>
              <option value="completed">Completed</option>
            </Select>
          )}

          <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/40">
            <Button
              variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('cards')}
              className="h-7 w-7 p-0"
              title="Cards Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
              className="h-7 w-7 p-0"
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* 4. DAILY ROSTER OPERATIONAL CARDS / TABLE VIEW */}
      {attendanceTab === 'roster' ? (
        viewMode === 'cards' ? (
          /* STATE-DRIVEN TRAINER ATTENDANCE CARDS */
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">
            {filteredRoster.map((row) => {
              const t = row.trainer
              const isInside = row.status === 'inside'
              const isCompleted = row.status === 'completed'
              const isPending = actionPendingId === t.id

              const initials = t.name
                ?.split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2) || 'TR'

              return (
                <Card
                  key={t.id}
                  className={`border transition-all shadow-xs flex flex-col justify-between overflow-hidden ${
                    isInside
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : isCompleted
                      ? 'border-sky-500/40 bg-card'
                      : 'border-border/80 bg-card'
                  }`}
                >
                  <CardContent className="p-5 space-y-4">
                    {/* HEADER: AVATAR, NAME, SPECIALIZATION, STATE BADGE */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl border-2 border-primary/30 bg-card overflow-hidden flex items-center justify-center shadow-sm shrink-0">
                          {t.profile_photo ? (
                            <img src={t.profile_photo} alt={t.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-primary/10 text-primary font-extrabold text-lg flex items-center justify-center">
                              {initials}
                            </div>
                          )}
                        </div>

                        <div className="space-y-0.5 min-w-0">
                          <h4 className="font-extrabold text-base text-foreground [overflow-wrap:anywhere]">{t.name}</h4>
                          <p className="text-xs font-semibold text-primary [overflow-wrap:anywhere]">
                            {t.specialization || 'Fitness Coach'}
                          </p>
                        </div>
                      </div>

                      {/* STATE BADGES */}
                      <div className="shrink-0">
                        {isInside ? (
                          <Badge variant="emerald" className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span>INSIDE</span>
                          </Badge>
                        ) : isCompleted ? (
                          <Badge variant="sky" className="text-[9px] uppercase font-bold px-2 py-0.5">
                            COMPLETED
                          </Badge>
                        ) : (
                          <Badge variant="muted" className="text-[9px] uppercase font-bold px-2 py-0.5">
                            NOT CHECKED IN
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* SHIFT TIMING & DURATION CARD */}
                    <div className="p-3 rounded-xl border border-border/50 bg-muted/20 space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Check-In</span>
                          <span className="font-bold text-foreground font-mono">
                            {formatTimeString(row.checkInTime)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Check-Out</span>
                          <span className="font-bold text-foreground font-mono">
                            {row.checkOutTime ? formatTimeString(row.checkOutTime) : (isInside ? 'Active Now' : '—')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-border/40 text-[11px]">
                        <span className="text-muted-foreground font-medium">Shift Duration:</span>
                        <span className="font-extrabold text-primary">
                          {row.duration}
                        </span>
                      </div>

                      {row.method !== '—' && (
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                          <span>Method:</span>
                          <span className="uppercase font-bold text-foreground flex items-center gap-1">
                            {row.method === 'QR' ? <QrCode className="w-3 h-3 text-sky-400" /> : <FileText className="w-3 h-3 text-primary" />}
                            {row.method}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>

                  {/* STATE-DRIVEN PRIMARY ACTIONS */}
                  <div className="p-3 bg-muted/10 border-t border-border/40 flex items-center gap-2">
                    {isInside ? (
                      <Button
                        size="sm"
                        onClick={() => handleCheckOut(row.activeLog, t.name)}
                        disabled={isPending}
                        className="w-full h-9 text-xs font-extrabold gap-1.5 bg-rose-500 hover:bg-rose-600 text-white shadow-xs"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{isPending ? 'Recording...' : 'Check Out Trainer'}</span>
                      </Button>
                    ) : isCompleted ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenSummary(row.completedLog, t)}
                        className="w-full h-9 text-xs font-bold gap-1.5 text-sky-400 border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Shift Summary</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleCheckIn(t)}
                        disabled={isPending}
                        className="w-full h-9 text-xs font-extrabold gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{isPending ? 'Recording...' : 'Check In Trainer'}</span>
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        ) : (
          /* DATA TABLE VIEW */
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
            <DataTable
              columns={columns}
              data={filteredRoster}
              isLoading={loading}
              emptyTitle="No trainer attendance records found."
              emptyDescription="Use Check In or Scan Trainer QR to record attendance."
            />
          </div>
        )
      ) : (
        /* 5. HISTORICAL ATTENDANCE HISTORY LOGS VIEW */
        <div className="rounded-2xl border border-border bg-card p-4 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/40 pb-3">
            <div>
              <h4 className="font-extrabold text-sm text-foreground flex items-center gap-2">
                <History className="w-4 h-4 text-primary" /> Attendance Log Reports
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Complete historical record of trainer check-ins and check-outs for {formatDate(selectedDate)}.
              </p>
            </div>
            <Badge variant="outline" className="text-xs font-bold">
              {attendanceLogs.length} Records
            </Badge>
          </div>

          <DataTable
            columns={columns}
            data={filteredRoster}
            isLoading={loading}
            emptyTitle="No historical records for this date."
          />
        </div>
      )}

      {/* MODALS */}
      <TrainerQrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        trainers={trainers}
        onSuccess={() => {
          loadData()
        }}
      />

      <TrainerQrPassModal
        isOpen={isQrPassOpen}
        onClose={() => {
          setIsQrPassOpen(false)
          setQrPassTrainer(null)
        }}
        trainer={qrPassTrainer}
        onSuccess={() => {
          loadData()
        }}
      />

      <TrainerSummaryModal
        isOpen={Boolean(summaryRecord)}
        onClose={() => {
          setSummaryRecord(null)
          setSummaryTrainer(null)
        }}
        attendanceRecord={summaryRecord}
        trainer={summaryTrainer}
      />
    </div>
  )
}
