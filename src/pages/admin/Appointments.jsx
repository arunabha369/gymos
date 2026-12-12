import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { AppointmentCalendar } from '@/components/admin/trainers/AppointmentCalendar'
import { AppointmentFormModal } from '@/components/admin/trainers/AppointmentFormModal'
import { AppointmentDetailsModal } from '@/components/admin/trainers/AppointmentDetailsModal'
import { useToast } from '@/hooks/useToast'
import {
  fetchTrainers,
  fetchAppointments,
  formatTimeAmPm,
  completeAppointment,
  markNoShowAppointment,
  cancelAppointment
} from '@/services/trainerService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { formatDate } from '@/lib/utils'
import {
  Plus,
  Calendar,
  Dumbbell,
  UserCheck,
  Clock,
  Search,
  Filter,
  MoreVertical,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  LayoutGrid,
  List,
  User
} from 'lucide-react'

function MemberAvatarCell({ photoPath, name }) {
  const [url, setUrl] = useState(null)

  useEffect(() => {
    async function loadPhoto() {
      if (photoPath) {
        if (photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
          setUrl(photoPath)
        } else {
          const signed = await getMemberPhotoSignedUrl(photoPath)
          setUrl(signed)
        }
      }
    }
    loadPhoto()
  }, [photoPath])

  const initial = name?.charAt(0)?.toUpperCase() || 'M'

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className="w-8 h-8 rounded-lg object-cover border border-primary/30 shrink-0 shadow-xs"
      />
    )
  }

  return (
    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary font-bold flex items-center justify-center border border-primary/20 shrink-0 text-xs shadow-xs">
      {initial}
    </div>
  )
}

function calculateDuration(startTime, endTime) {
  if (!startTime || !endTime) return '60 mins'
  try {
    const [h1, m1] = startTime.split(':').map(Number)
    const [h2, m2] = endTime.split(':').map(Number)
    const diff = (h2 * 60 + m2) - (h1 * 60 + m1)
    return diff > 0 ? `${diff} mins` : '60 mins'
  } catch (e) {
    return '60 mins'
  }
}

export function Appointments() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [trainers, setTrainers] = useState([])
  const [appointments, setAppointments] = useState([])

  // Filters & View Mode
  const [viewMode, setViewMode] = useState('table') // 'table' | 'calendar'
  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [trainerFilter, setTrainerFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  // Modals
  const [isBookingOpen, setIsBookingOpen] = useState(false)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [trainersList, apptsList] = await Promise.all([
        fetchTrainers({ status: 'all' }),
        fetchAppointments()
      ])
      setTrainers(trainersList || [])
      setAppointments(apptsList || [])
    } catch (error) {
      console.error('[Appointments] Error loading appointment records:', error)
      toast.error('Error', 'Could not fetch appointment records from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSelectAppointment = (appt) => {
    setSelectedAppointment(appt)
    setIsDetailsOpen(true)
  }

  const handleQuickComplete = async (appt) => {
    try {
      await completeAppointment(appt.id, { completed_by: 'Admin Staff' })
      toast.success('Session Completed', `Appointment for ${appt.members?.full_name || 'Member'} marked as completed.`)
      loadData()
    } catch (err) {
      toast.error('Update Failed', err.message || 'Could not mark appointment as completed.')
    }
  }

  const handleQuickNoShow = async (appt) => {
    try {
      await markNoShowAppointment(appt.id, { no_show_by: 'Admin Staff' })
      toast.success('Marked No-show', `Appointment for ${appt.members?.full_name || 'Member'} recorded as no-show.`)
      loadData()
    } catch (err) {
      toast.error('Update Failed', err.message || 'Could not mark appointment as no-show.')
    }
  }

  const handleQuickCancel = async (appt) => {
    try {
      await cancelAppointment(appt.id, { reason: 'Admin cancelled', cancelled_by: 'Admin Staff' })
      toast.success('Session Cancelled', `Appointment for ${appt.members?.full_name || 'Member'} cancelled.`)
      loadData()
    } catch (err) {
      toast.error('Update Failed', err.message || 'Could not cancel appointment.')
    }
  }

  // Filtered Appointments Memory
  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      // 1. Search (Member name, member code, trainer name)
      if (search.trim()) {
        const term = search.toLowerCase()
        const mName = a.members?.full_name?.toLowerCase() || ''
        const mCode = a.members?.member_code?.toLowerCase() || ''
        const tName = a.trainers?.name?.toLowerCase() || ''
        if (!mName.includes(term) && !mCode.includes(term) && !tName.includes(term)) {
          return false
        }
      }

      // 2. Date Filter
      if (dateFilter) {
        const aDate = a.appointment_date?.split('T')[0] || a.appointment_date
        if (aDate !== dateFilter) return false
      }

      // 3. Status Filter
      if (statusFilter !== 'all' && a.status !== statusFilter) {
        return false
      }

      // 4. Trainer Filter
      if (trainerFilter !== 'all' && a.trainer_id !== trainerFilter) {
        return false
      }

      // 5. Session Type Filter
      if (typeFilter !== 'all' && a.type !== typeFilter) {
        return false
      }

      return true
    })
  }, [appointments, search, dateFilter, statusFilter, trainerFilter, typeFilter])

  // Helper for Status Style
  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge variant="emerald" className="text-[10px] uppercase font-bold">Completed</Badge>
      case 'scheduled':
        return <Badge variant="sky" className="text-[10px] uppercase font-bold">Scheduled</Badge>
      case 'cancelled':
        return <Badge variant="rose" className="text-[10px] uppercase font-bold">Cancelled</Badge>
      default:
        return <Badge variant="amber" className="text-[10px] uppercase font-bold">No-show</Badge>
    }
  }

  // Data Table Columns Setup
  const columns = [
    {
      header: 'Session Type',
      accessorKey: 'type',
      render: (row) => (
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20 inline-block">
          {row.type?.replace('_', ' ') || 'Personal Training'}
        </span>
      )
    },
    {
      header: 'Member',
      accessorKey: 'members',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <MemberAvatarCell photoPath={row.members?.photo_path} name={row.members?.full_name} />
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-foreground text-xs">{row.members?.full_name || 'Gym Member'}</span>
            <span className="text-[10px] font-mono text-muted-foreground">{row.members?.member_code || 'GMS'}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Trainer',
      accessorKey: 'trainers',
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-muted/40 text-muted-foreground font-bold flex items-center justify-center border border-border/40 text-xs shrink-0 overflow-hidden">
            {row.trainers?.profile_photo ? (
              <img src={row.trainers.profile_photo} alt={row.trainers.name} className="w-full h-full object-cover" />
            ) : (
              <span>{row.trainers?.name?.charAt(0) || 'T'}</span>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-foreground text-xs">{row.trainers?.name || 'Trainer'}</span>
            <span className="text-[10px] text-muted-foreground">{row.trainers?.specialization || 'Fitness Coach'}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Date',
      accessorKey: 'appointment_date',
      render: (row) => (
        <span className="text-xs font-semibold text-foreground">
          {formatDate(row.appointment_date)}
        </span>
      )
    },
    {
      header: 'Start Time',
      accessorKey: 'start_time',
      render: (row) => (
        <span className="text-xs font-mono font-semibold text-primary">
          {formatTimeAmPm(row.start_time)}
        </span>
      )
    },
    {
      header: 'End Time',
      accessorKey: 'end_time',
      render: (row) => (
        <span className="text-xs font-mono font-semibold text-muted-foreground">
          {formatTimeAmPm(row.end_time)}
        </span>
      )
    },
    {
      header: 'Duration',
      accessorKey: 'duration',
      render: (row) => (
        <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground">
          {calculateDuration(row.start_time, row.end_time)}
        </Badge>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => getStatusBadge(row.status)
    },
    {
      header: 'Actions',
      accessorKey: 'actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleSelectAppointment(row)}
            className="text-xs h-7 px-2.5 gap-1 font-semibold"
          >
            <Eye className="w-3.5 h-3.5 text-primary" />
            <span>Details</span>
          </Button>

          <DropdownMenu
            trigger={
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <MoreVertical className="w-4 h-4" />
              </Button>
            }
          >
            <DropdownMenuItem onClick={() => handleSelectAppointment(row)} className="gap-2 text-xs">
              <Eye className="w-3.5 h-3.5 text-primary" /> View Session Workflow & Notes
            </DropdownMenuItem>

            {row.status === 'scheduled' && (
              <>
                <DropdownMenuItem onClick={() => handleQuickComplete(row)} className="gap-2 text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Complete Session
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => handleSelectAppointment(row)} className="gap-2 text-xs">
                  <RotateCcw className="w-3.5 h-3.5 text-sky-400" /> Reschedule Session
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => handleQuickNoShow(row)} className="gap-2 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Mark No-show
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => handleQuickCancel(row)} className="gap-2 text-xs">
                  <XCircle className="w-3.5 h-3.5 text-rose-400" /> Cancel Appointment
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenu>
        </div>
      )
    }
  ]

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <PageHeader
        title="Appointment Management & Session Scheduling"
        description="Schedule, filter, track, and complete personal training appointments using real Supabase data."
      >
        <Button onClick={() => setIsBookingOpen(true)} className="gap-2 shadow-sm font-bold">
          <Plus className="w-4 h-4" />
          <span>Book Trainer Appointment</span>
        </Button>
      </PageHeader>

      {/* QUICK SUMMARY METRICS BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-primary" /> Total Appointments
          </span>
          <p className="text-2xl font-extrabold text-foreground">{appointments.length}</p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-400" /> Scheduled
          </span>
          <p className="text-2xl font-extrabold text-sky-400">
            {appointments.filter((a) => a.status === 'scheduled').length}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5 text-emerald-400" /> Completed
          </span>
          <p className="text-2xl font-extrabold text-emerald-400">
            {appointments.filter((a) => a.status === 'completed').length}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-400" /> Active Coaches
          </span>
          <p className="text-2xl font-extrabold text-amber-400">
            {trainers.filter((t) => t.status === 'active').length}
          </p>
        </div>
      </div>

      {/* FILTER & CONTROL TOOLBAR */}
      <div className="p-3.5 rounded-xl border border-border bg-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* SEARCH INPUT */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search member name, code, or trainer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>

          {/* VIEW SWITCHER */}
          <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/40">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'table' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table List ({filteredAppointments.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'calendar' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Calendar View</span>
            </button>
          </div>
        </div>

        {/* DROPDOWN FILTERS ROW */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/40">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-semibold shrink-0 pr-1">
            <Filter className="w-3.5 h-3.5 text-primary" />
            <span>Filters:</span>
          </div>

          {/* DATE PICKER FILTER */}
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-36 text-xs h-8"
          />

          {/* STATUS FILTER */}
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-32 text-xs h-8"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </Select>

          {/* TRAINER FILTER */}
          <Select
            value={trainerFilter}
            onChange={(e) => setTrainerFilter(e.target.value)}
            className="w-36 text-xs h-8"
          >
            <option value="all">All Trainers</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>

          {/* SESSION TYPE FILTER */}
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-40 text-xs h-8"
          >
            <option value="all">All Session Types</option>
            <option value="personal_training">Personal Training</option>
            <option value="consultation">Fitness Consultation</option>
            <option value="diet_review">Diet Review</option>
            <option value="group_session">Group Class</option>
          </Select>

          {/* RESET FILTERS */}
          {(search || dateFilter || statusFilter !== 'all' || trainerFilter !== 'all' || typeFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('')
                setDateFilter('')
                setStatusFilter('all')
                setTrainerFilter('all')
                setTypeFilter('all')
              }}
              className="text-xs h-8 text-rose-400 hover:text-rose-300"
            >
              Reset Filters
            </Button>
          )}
        </div>
      </div>

      {/* VIEW MODES RENDERING */}
      {viewMode === 'calendar' ? (
        <AppointmentCalendar
          appointments={filteredAppointments}
          trainers={trainers}
          loading={loading}
          onSelectAppointment={handleSelectAppointment}
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <DataTable
            columns={columns}
            data={filteredAppointments}
            isLoading={loading}
            emptyTitle="No appointments found."
            emptyDescription="Click Book Trainer Appointment to schedule personal training sessions in Supabase."
          />
        </div>
      )}

      {/* APPOINTMENT BOOKING MODAL */}
      <AppointmentFormModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        onSuccess={() => {
          setIsBookingOpen(false)
          loadData()
          toast.success('Session Scheduled', 'Appointment successfully booked in Supabase.')
        }}
      />

      {/* APPOINTMENT DETAILS MODAL */}
      <AppointmentDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false)
          setSelectedAppointment(null)
        }}
        appointment={selectedAppointment}
        onRefresh={loadData}
      />
    </div>
  )
}
