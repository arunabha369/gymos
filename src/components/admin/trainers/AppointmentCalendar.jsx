import React, { useState, useMemo } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { formatDate } from '@/lib/utils'
import { formatTimeAmPm } from '@/services/trainerService'
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  User,
  Award,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus
} from 'lucide-react'

function getLocalDateString(d = new Date()) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function AppointmentCalendar({
  appointments = [],
  trainers = [],
  loading = false,
  onSelectAppointment,
  onBookAppointment,
  onUpdateStatus
}) {
  const [viewMode, setViewMode] = useState('day') // 'day' | 'week' | 'month' | 'list'
  const [currentDate, setCurrentDate] = useState(new Date())

  // Filter states
  const [selectedTrainerId, setSelectedTrainerId] = useState('all')
  const [selectedType, setSelectedType] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')

  const dateStr = getLocalDateString(currentDate)

  // Filtered Appointments List
  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      if (selectedTrainerId !== 'all' && appt.trainer_id !== selectedTrainerId) return false
      if (selectedType !== 'all' && appt.type !== selectedType) return false
      if (selectedStatus !== 'all' && appt.status !== selectedStatus) return false
      return true
    })
  }, [appointments, selectedTrainerId, selectedType, selectedStatus])

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate)
    if (viewMode === 'day') next.setDate(next.getDate() - 1)
    else if (viewMode === 'week') next.setDate(next.getDate() - 7)
    else if (viewMode === 'month') next.setMonth(next.getMonth() - 1)
    setCurrentDate(next)
  }

  const handleNext = () => {
    const next = new Date(currentDate)
    if (viewMode === 'day') next.setDate(next.getDate() + 1)
    else if (viewMode === 'week') next.setDate(next.getDate() + 7)
    else if (viewMode === 'month') next.setMonth(next.getMonth() + 1)
    setCurrentDate(next)
  }

  const handleToday = () => {
    setCurrentDate(new Date())
  }

  // Week Dates calculation (Monday -> Sunday)
  const weekDays = useMemo(() => {
    const curr = new Date(currentDate)
    const dayOfWeek = curr.getDay() // 0 = Sun
    const distanceToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const mon = new Date(curr)
    mon.setDate(curr.getDate() + distanceToMon)

    const days = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon)
      d.setDate(mon.getDate() + i)
      days.push(d)
    }
    return days
  }, [currentDate])

  // Appointments for Day View (sorted chronologically)
  const dayAppointments = useMemo(() => {
    return filteredAppointments
      .filter((a) => (a.appointment_date?.split('T')[0] || a.appointment_date) === dateStr)
      .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''))
  }, [filteredAppointments, dateStr])

  // Helper for Status Style
  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge variant="emerald" className="text-[10px] uppercase">Completed</Badge>
      case 'scheduled':
        return <Badge variant="sky" className="text-[10px] uppercase">Scheduled</Badge>
      case 'cancelled':
        return <Badge variant="rose" className="text-[10px] uppercase">Cancelled</Badge>
      default:
        return <Badge variant="amber" className="text-[10px] uppercase">No-show</Badge>
    }
  }

  // List View Columns
  const listColumns = [
    {
      header: 'Member',
      accessorKey: 'members',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground text-xs">{row.members?.full_name || 'Member'}</span>
          <span className="text-[10px] text-muted-foreground">{row.members?.member_code}</span>
        </div>
      )
    },
    {
      header: 'Trainer',
      accessorKey: 'trainers',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground text-xs">{row.trainers?.name || 'Trainer'}</span>
          <span className="text-[10px] text-muted-foreground">{row.trainers?.specialization}</span>
        </div>
      )
    },
    {
      header: 'Date & Time',
      accessorKey: 'appointment_date',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-foreground">{formatDate(row.appointment_date)}</span>
          <span className="text-[11px] text-muted-foreground">{formatTimeAmPm(row.start_time)} - {formatTimeAmPm(row.end_time)}</span>
        </div>
      )
    },
    {
      header: 'Session Type',
      accessorKey: 'type',
      render: (row) => (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/40">
          {row.type?.replace('_', ' ')}
        </span>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => getStatusBadge(row.status)
    },
    {
      header: 'Action',
      accessorKey: 'action',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSelectAppointment(row)}
          className="text-xs h-7 px-2"
        >
          Details
        </Button>
      )
    }
  ]

  return (
    <div className="space-y-4">
      {/* TOP CONTROL BAR: VIEWS, NAVIGATION & FILTERS */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
        {/* VIEW MODE TABS */}
        <div className="flex flex-wrap items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/40 shrink-0">
          {['day', 'week', 'month', 'list'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1 rounded-md text-xs font-bold uppercase transition-all cursor-pointer ${
                viewMode === mode
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* DATE NAVIGATOR */}
        <div className="flex flex-wrap min-w-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrev} className="h-8 px-2">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleToday} className="h-8 text-xs font-semibold">
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={handleNext} className="h-8 px-2">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-xs font-bold text-foreground px-2">
            {viewMode === 'day' && formatDate(dateStr)}
            {viewMode === 'week' && `${formatDate(getLocalDateString(weekDays[0]))} — ${formatDate(getLocalDateString(weekDays[6]))}`}
            {viewMode === 'month' && currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            {viewMode === 'list' && 'All Scheduled Sessions'}
          </span>
        </div>

        {/* FILTERS DROPDOWNS */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedTrainerId}
            onChange={(e) => setSelectedTrainerId(e.target.value)}
            className="w-full sm:w-48 text-xs h-8"
          >
            <option value="all">All Trainers</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>

          <Select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full sm:w-48 text-xs h-8"
          >
            <option value="all">All Session Types</option>
            <option value="personal_training">Personal Training</option>
            <option value="consultation">Fitness Consultation</option>
            <option value="diet_review">Diet Review</option>
            <option value="group_session">Group Class</option>
          </Select>

          <Select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full sm:w-40 text-xs h-8"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </Select>
        </div>
      </div>

      {/* VIEW RENDERING */}

      {/* 1. DAY VIEW */}
      {viewMode === 'day' && (
        <Card className="border border-border">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span>Chronological Sessions — {formatDate(dateStr)}</span>
              <span className="text-xs text-muted-foreground font-normal">
                {dayAppointments.length} Session{dayAppointments.length !== 1 ? 's' : ''}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {dayAppointments.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CalendarIcon className="w-10 h-10 text-muted-foreground/40 mx-auto" />
                <p className="text-sm font-semibold text-muted-foreground">No sessions scheduled.</p>
                <p className="text-xs text-muted-foreground/80">No trainer appointments found for this date matching current filters.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {dayAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    onClick={() => onSelectAppointment(appt)}
                    className="p-3.5 rounded-xl border border-border/60 bg-card hover:border-primary/50 transition-all cursor-pointer flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="flex flex-wrap min-w-0 items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-primary/10 text-primary font-bold text-xs shrink-0 flex items-center gap-1 border border-primary/20">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatTimeAmPm(appt.start_time)} — {formatTimeAmPm(appt.end_time)}</span>
                      </div>

                      <div className="flex flex-col">
                        <div className="flex flex-wrap min-w-0 items-center gap-2">
                          <span className="font-bold text-sm text-foreground">{appt.members?.full_name || 'Member'}</span>
                          <span className="text-xs text-muted-foreground">({appt.type?.replace('_', ' ')})</span>
                        </div>
                        <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <User className="w-3 h-3 text-emerald-400" />
                          Coached by <strong className="text-foreground">{appt.trainers?.name}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-border/40">
                      {getStatusBadge(appt.status)}
                      <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 2. WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-7 gap-3">
          {weekDays.map((dayDate) => {
            const dayKey = getLocalDateString(dayDate)
            const dayName = dayDate.toLocaleString('default', { weekday: 'short' })
            const dayNum = dayDate.getDate()
            const isToday = dayKey === getLocalDateString(new Date())

            const dayAppts = filteredAppointments
              .filter((a) => a.appointment_date === dayKey)
              .sort((a, b) => a.start_time.localeCompare(b.start_time))

            return (
              <div
                key={dayKey}
                className={`flex flex-col rounded-xl border p-2 min-h-[320px] transition-all ${
                  isToday ? 'border-primary/60 bg-primary/5' : 'border-border bg-card'
                }`}
              >
                {/* DAY COLUMN HEADER */}
                <div className="pb-2 border-b border-border/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">{dayName}</span>
                  <span className={`text-sm font-extrabold ${isToday ? 'text-primary' : 'text-foreground'}`}>{dayNum}</span>
                </div>

                {/* SESSIONS LIST */}
                <div className="flex-1 space-y-2 pt-2 overflow-y-auto max-h-[400px]">
                  {dayAppts.length === 0 ? (
                    <div className="py-6 text-center text-[10px] text-muted-foreground/60 italic">
                      No sessions scheduled.
                    </div>
                  ) : (
                    dayAppts.map((a) => (
                      <div
                        key={a.id}
                        onClick={() => onSelectAppointment(a)}
                        className={`p-2 rounded-lg border text-xs space-y-1 transition-all cursor-pointer hover:scale-[1.02] ${
                          a.status === 'completed'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : a.status === 'scheduled'
                            ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                            : a.status === 'cancelled'
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-[11px]">
                          <span>{formatTimeAmPm(a.start_time)}</span>
                          <span className="text-[9px] uppercase font-semibold opacity-80">{a.status}</span>
                        </div>
                        <p className="font-semibold text-foreground truncate">{a.members?.full_name || 'Member'}</p>
                        <p className="text-[10px] text-muted-foreground truncate">w/ {a.trainers?.name}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* 3. MONTH VIEW */}
      {viewMode === 'month' && (
        <Card className="border border-border">
          <CardContent className="p-3">
            <div className="grid grid-cols-7 gap-1.5 text-center font-bold text-xs text-muted-foreground pb-2 border-b border-border/40">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 pt-2">
              {/* Build Days Grid for Current Month */}
              {Array.from({ length: 35 }).map((_, idx) => {
                const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
                const startDay = firstDayOfMonth.getDay() === 0 ? 6 : firstDayOfMonth.getDay() - 1
                const dayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), idx - startDay + 1)
                const dayKey = getLocalDateString(dayDate)
                const isCurrentMonth = dayDate.getMonth() === currentDate.getMonth()

                const dayAppts = filteredAppointments.filter((a) => a.appointment_date === dayKey)

                return (
                  <div
                    key={idx}
                    className={`min-h-[56px] sm:min-h-[70px] p-0.5 sm:p-1.5 rounded-lg border flex flex-col justify-between transition-all ${
                      isCurrentMonth ? 'border-border/60 bg-card' : 'border-border/20 bg-muted/10 opacity-40'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-foreground">{dayDate.getDate()}</span>

                    {dayAppts.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentDate(dayDate)
                          setViewMode('day')
                        }}
                        className="p-1 rounded bg-primary/20 text-primary font-bold text-[10px] hover:bg-primary/30 transition-colors text-center"
                      >
                        {dayAppts.length}<span className="sr-only sm:not-sr-only"> {dayAppts.length === 1 ? 'session' : 'sessions'}</span>
                      </button>
                    ) : (
                      <span className="hidden sm:inline text-[10px] text-muted-foreground">No sessions</span>
                    )}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 4. LIST VIEW */}
      {viewMode === 'list' && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <DataTable
            columns={listColumns}
            data={filteredAppointments}
            isLoading={loading}
            emptyTitle="No sessions scheduled."
            emptyDescription="Click Book Session to schedule personal training appointments in Supabase."
          />
        </div>
      )}
    </div>
  )
}
