import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { TrainerFormModal } from '@/components/admin/trainers/TrainerFormModal'
import { TrainerProfileDrawer } from '@/components/admin/trainers/TrainerProfileDrawer'
import { AppointmentFormModal } from '@/components/admin/trainers/AppointmentFormModal'
import { TrainerAttendanceView } from '@/components/admin/trainers/TrainerAttendanceView'
import { TrainerQrPassModal } from '@/components/admin/trainers/TrainerQrPassModal'
import { useToast } from '@/hooks/useToast'
import {
  fetchTrainers,
  toggleTrainerPublic,
  toggleTrainerStatus
} from '@/services/trainerService'
import { formatDate } from '@/lib/utils'
import {
  UserCheck,
  Users,
  Plus,
  Search,
  Globe,
  Lock,
  Edit,
  Calendar,
  Award,
  Phone,
  Mail,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Dumbbell,
  Sparkles,
  MoreVertical,
  LayoutGrid,
  List,
  Filter,
  QrCode
} from 'lucide-react'

export function Trainers() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const trainerIdParam = searchParams.get('id')

  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('directory')
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'table'
  const [trainers, setTrainers] = useState([])

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  // Modals & Drawers
  const [isTrainerModalOpen, setIsTrainerModalOpen] = useState(false)
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false)
  const [selectedTrainer, setSelectedTrainer] = useState(null)
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false)

  // QR Pass Modal State
  const [isQrModalOpen, setIsQrModalOpen] = useState(false)
  const [qrPassTrainer, setQrPassTrainer] = useState(null)

  const handleShowQrPass = (trainer) => {
    setQrPassTrainer(trainer)
    setIsQrModalOpen(true)
  }

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const trainersList = await fetchTrainers({ search, status: statusFilter })
      setTrainers(trainersList || [])
    } catch (error) {
      console.error('[Trainers] Error fetching trainer directory:', error)
      toast.error('Error', 'Could not fetch trainer records from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (trainerIdParam && trainers.length > 0) {
      const found = trainers.find((t) => t.id === trainerIdParam)
      if (found) {
        setSelectedTrainer(found)
        setIsProfileDrawerOpen(true)
      }
    }
  }, [trainerIdParam, trainers])

  const handleCreateTrainer = () => {
    setSelectedTrainer(null)
    setIsTrainerModalOpen(true)
  }

  const handleEditTrainer = (trainer) => {
    setSelectedTrainer(trainer)
    setIsTrainerModalOpen(true)
  }

  const handleViewProfile = (trainer) => {
    setSelectedTrainer(trainer)
    setIsProfileDrawerOpen(true)
  }

  const handleBookAppointmentForTrainer = (trainer) => {
    setSelectedTrainer(trainer)
    setIsAppointmentModalOpen(true)
  }

  const handleTogglePublic = async (trainer) => {
    try {
      const updatedState = !trainer.show_on_website
      await toggleTrainerPublic(trainer.id, updatedState)
      toast.success(
        updatedState ? 'Showcased on Website' : 'Hidden from Website',
        `${trainer.name} is now ${updatedState ? 'visible on public website' : 'hidden from public view'}.`
      )
      loadData()
    } catch (error) {
      toast.error('Update Failed', error.message || 'Could not update website visibility.')
    }
  }

  const handleToggleStatus = async (trainer) => {
    try {
      const nextStatus = trainer.status === 'active' ? 'inactive' : 'active'
      await toggleTrainerStatus(trainer.id, nextStatus)
      toast.success(
        nextStatus === 'active' ? 'Staff Activated' : 'Staff Deactivated',
        `${trainer.name} status updated to ${nextStatus}.`
      )
      loadData()
    } catch (error) {
      toast.error('Update Failed', error.message || 'Could not update trainer status.')
    }
  }

  // Data Table Columns
  const columns = [
    {
      header: 'Trainer',
      accessorKey: 'name',
      render: (row) => {
        const initials = row.name
          ?.split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'TR'

        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary font-extrabold flex items-center justify-center border border-primary/20 shrink-0 overflow-hidden shadow-xs">
              {row.profile_photo ? (
                <img src={row.profile_photo} alt={row.name} className="w-full h-full object-cover" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-foreground text-xs hover:text-primary transition-colors cursor-pointer" onClick={() => handleViewProfile(row)}>
                {row.name}
              </span>
              <span className="text-[11px] text-muted-foreground truncate">
                {row.specialization || 'General Trainer'}
              </span>
            </div>
          </div>
        )
      }
    },
    {
      header: 'Contact',
      accessorKey: 'phone',
      render: (row) => (
        <div className="flex flex-col text-xs text-muted-foreground space-y-0.5">
          <span className="flex items-center gap-1 text-foreground font-medium">
            <Phone className="w-3 h-3 text-emerald-400" />
            {row.phone || 'N/A'}
          </span>
          <span className="flex items-center gap-1 text-[11px]">
            <Mail className="w-3 h-3 text-sky-400" />
            {row.email || 'N/A'}
          </span>
        </div>
      )
    },
    {
      header: 'Experience',
      accessorKey: 'experience_years',
      render: (row) => (
        <Badge variant="outline" className="text-[11px] gap-1 font-semibold">
          <Award className="w-3 h-3 text-amber-400" />
          <span>{row.experience_years || 0} Years</span>
        </Badge>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => (
        <Badge variant={row.status === 'active' ? 'emerald' : 'rose'} className="text-[10px] uppercase font-bold">
          {row.status === 'active' ? 'Active' : 'Inactive'}
        </Badge>
      )
    },
    {
      header: 'Public Showcase',
      accessorKey: 'show_on_website',
      render: (row) => (
        <Badge variant={row.show_on_website ? 'emerald' : 'muted'} className="text-[10px] gap-1">
          {row.show_on_website ? <Globe className="w-3 h-3 text-emerald-400" /> : <Lock className="w-3 h-3" />}
          <span>{row.show_on_website ? 'Public' : 'Hidden'}</span>
        </Badge>
      )
    },
    {
      header: 'Today / Upcoming',
      accessorKey: 'todaySessions',
      render: (row) => (
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-primary">{row.todaySessions || 0} Today</span>
          <span className="text-muted-foreground">•</span>
          <span className="font-semibold text-sky-400">{row.upcomingSessions || 0} Upcoming</span>
        </div>
      )
    },
    {
      header: 'Actions',
      accessorKey: 'actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => handleViewProfile(row)} className="text-xs h-7 px-2">
            View Profile
          </Button>

          <DropdownMenu
            trigger={
              <Button variant="ghost" size="sm" className="h-9 w-9 p-0">
                <MoreVertical className="w-4 h-4" />
              </Button>
            }
          >
            <DropdownMenuItem onClick={() => handleViewProfile(row)} className="gap-2 text-xs">
              <Eye className="w-3.5 h-3.5 text-primary" /> View Profile Overview
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleShowQrPass(row)} className="gap-2 text-xs">
              <QrCode className="w-3.5 h-3.5 text-amber-400" /> Digital QR Pass
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleEditTrainer(row)} className="gap-2 text-xs">
              <Edit className="w-3.5 h-3.5 text-sky-400" /> Edit Trainer Details
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => handleBookAppointmentForTrainer(row)}
              disabled={row.status !== 'active'}
              className="gap-2 text-xs"
            >
              <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Schedule Appointment
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleTogglePublic(row)} className="gap-2 text-xs">
              {row.show_on_website ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-400" /> Hide from Website
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5 text-emerald-400" /> Showcase on Website
                </>
              )}
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleToggleStatus(row)} className="gap-2 text-xs">
              {row.status === 'active' ? (
                <>
                  <XCircle className="w-3.5 h-3.5 text-rose-400" /> Deactivate Staff
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Activate Staff
                </>
              )}
            </DropdownMenuItem>
          </DropdownMenu>
        </div>
      )
    }
  ]

  const activeCount = trainers.filter((t) => t.status === 'active').length
  const publicCount = trainers.filter((t) => t.show_on_website).length

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <PageHeader
        title="Trainers"
        description="Manage trainer profiles, shifts and attendance."
        actions={
          <Button onClick={handleCreateTrainer} className="gap-2 shadow-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="w-4 h-4" />
            <span>Add New Trainer</span>
          </Button>
        }
      />

      {/* TOP DIRECTORY KPI METRICS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" /> Total Staff
          </span>
          <p className="text-2xl font-extrabold text-foreground">{trainers.length}</p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> Active Coaches
          </span>
          <p className="text-2xl font-extrabold text-emerald-400">{activeCount}</p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-sky-400" /> Public Showcase
          </span>
          <p className="text-2xl font-extrabold text-sky-400">{publicCount}</p>
        </div>

        <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1 shadow-xs">
          <span className="text-xs text-muted-foreground font-semibold uppercase flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5 text-amber-400" /> Today's Sessions
          </span>
          <p className="text-2xl font-extrabold text-amber-400">
            {trainers.reduce((acc, t) => acc + (t.todaySessions || 0), 0)}
          </p>
        </div>
      </div>

      {/* SECTION TABS & CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
        {/* TABS */}
        <div className="trainer-tabs flex flex-auto flex-wrap items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/40">
          <button
            type="button"
            onClick={() => { setActiveTab('directory'); setStatusFilter('all'); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex-auto min-h-10 ${
              activeTab === 'directory'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All Trainers ({trainers.length})
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('active'); setStatusFilter('active'); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex-auto min-h-10 ${
              activeTab === 'active'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Active Coaches ({activeCount})
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('public'); setStatusFilter('public'); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex-auto min-h-10 ${
              activeTab === 'public'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Public Showcase ({publicCount})
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('attendance'); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex-auto min-h-10 ${
              activeTab === 'attendance'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Attendance Logs
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('shifts'); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex-auto min-h-10 ${
              activeTab === 'shifts'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Weekly Shift Schedule
          </button>
        </div>

        {/* SEARCH & VIEW TOGGLE */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              aria-label="Search trainers by name or specialty" placeholder="Find a trainer"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>

          <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/40">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className="h-9 w-9 p-0"
              title="Grid Cards View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
              className="h-9 w-9 p-0"
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* 1. ATTENDANCE TAB OVERVIEW */}
      {activeTab === 'attendance' ? (
        <TrainerAttendanceView />
      ) : activeTab === 'shifts' ? (
        <Card className="border border-border">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span>Trainer Shift Schedules & Availability</span>
              <span className="text-xs text-muted-foreground font-normal">
                Enforced during appointment booking
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-4">
              {trainers.map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-border/60 bg-card space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center border border-primary/20 shrink-0 overflow-hidden">
                        {t.profile_photo ? (
                          <img src={t.profile_photo} alt={t.name} className="w-full h-full object-cover" />
                        ) : (
                          <span>{t.name?.charAt(0)}</span>
                        )}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-foreground">{t.name}</h4>
                        <p className="text-xs text-muted-foreground">{t.specialization || 'Fitness Coach'}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => handleViewProfile(t)} className="text-xs h-7 gap-1">
                      <span>View Full Profile</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 text-xs">
                    {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                      const dayData = t.weekly_schedule?.[day] || { is_available: true, start_time: '09:00', end_time: '18:00' }
                      const dayCap = day.slice(0, 3).toUpperCase()

                      return (
                        <div
                          key={day}
                          className={`p-2 rounded-lg border text-center space-y-1 ${
                            dayData.is_available ? 'border-border/40 bg-muted/20' : 'border-border/20 bg-muted/10 opacity-50'
                          }`}
                        >
                          <span className="text-[10px] font-bold text-muted-foreground block">{dayCap}</span>
                          {dayData.is_available ? (
                            <span className="text-[11px] font-mono font-semibold text-foreground block">
                              {dayData.start_time}-{dayData.end_time}
                            </span>
                          ) : (
                            <span className="text-[10px] text-rose-400 italic block">Off</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* 2. DIRECTORY VIEW (GRID OR TABLE) */
        <>
          {loading ? (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="p-5 rounded-2xl border border-border bg-card space-y-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-16 h-16 rounded-2xl" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : trainers.length === 0 ? (
            <Card className="p-12 border border-border text-center">
              <EmptyState
                icon={UserCheck}
                title="No trainers found"
                description={
                  search
                    ? `No trainer profiles matched "${search}".`
                    : 'Get started by adding your gym personal trainers and coaches.'
                }
                action={
                  <Button onClick={handleCreateTrainer} className="gap-2 text-xs">
                    <Plus className="w-4 h-4" /> Add Trainer
                  </Button>
                }
              />
            </Card>
          ) : viewMode === 'grid' ? (
            /* CARDS GRID VIEW */
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">
              {trainers.map((t) => {
                const isActive = t.status === 'active'
                const initials = t.name
                  ?.split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2) || 'TR'

                return (
                  <Card key={t.id} className="border border-border/80 bg-card hover:border-primary/40 transition-all shadow-xs flex flex-col justify-between overflow-hidden">
                    <CardContent className="p-5 space-y-4">
                      {/* TRAINER HEADER ROW */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <div className="w-16 h-16 rounded-2xl border-2 border-primary/30 bg-muted/40 overflow-hidden flex items-center justify-center shadow-md shrink-0">
                            {t.profile_photo ? (
                              <img src={t.profile_photo} alt={t.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-primary/10 text-primary font-extrabold text-xl flex items-center justify-center">
                                {initials}
                              </div>
                            )}
                          </div>

                          <div className="space-y-1 min-w-0">
                            <h3 className="font-extrabold text-base text-foreground [overflow-wrap:anywhere] cursor-pointer hover:text-primary transition-colors" onClick={() => handleViewProfile(t)}>
                              {t.name}
                            </h3>
                            <p className="text-xs font-semibold text-primary/90 [overflow-wrap:anywhere]">
                              {t.specialization || 'Fitness Coach'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <Badge variant={isActive ? 'emerald' : 'rose'} className="text-[9px] uppercase font-bold px-1.5 py-0">
                                {isActive ? 'Active' : 'Inactive'}
                              </Badge>
                              <Badge variant={t.show_on_website ? 'emerald' : 'muted'} className="text-[9px] px-1.5 py-0">
                                {t.show_on_website ? 'Public' : 'Hidden'}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        {/* DROPDOWN MENU */}
                        <DropdownMenu
                          trigger={
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          }
                        >
                          <DropdownMenuItem onClick={() => handleViewProfile(t)} className="gap-2 text-xs">
                            <Eye className="w-3.5 h-3.5 text-primary" /> View Profile Overview
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleEditTrainer(t)} className="gap-2 text-xs">
                            <Edit className="w-3.5 h-3.5 text-sky-400" /> Edit Trainer Details
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={() => handleBookAppointmentForTrainer(t)}
                            disabled={!isActive}
                            className="gap-2 text-xs"
                          >
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Schedule Appointment
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleShowQrPass(t)} className="gap-2 text-xs">
                            <QrCode className="w-3.5 h-3.5 text-amber-400" /> Digital QR Pass
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleTogglePublic(t)} className="gap-2 text-xs">
                            {t.show_on_website ? (
                              <>
                                <Lock className="w-3.5 h-3.5 text-amber-400" /> Hide from Website
                              </>
                            ) : (
                              <>
                                <Globe className="w-3.5 h-3.5 text-emerald-400" /> Showcase on Website
                              </>
                            )}
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleToggleStatus(t)} className="gap-2 text-xs">
                            {isActive ? (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-rose-400" /> Deactivate Staff
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Activate Staff
                              </>
                            )}
                          </DropdownMenuItem>
                        </DropdownMenu>
                      </div>

                      {/* TAGLINE & BIO SNIPPET */}
                      {t.tagline && (
                        <p className="text-xs text-muted-foreground italic line-clamp-1 border-l-2 border-primary/40 pl-2">
                          "{t.tagline}"
                        </p>
                      )}

                      {/* CONTACT & EXPERIENCE ROW */}
                      <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                        <div className="p-2 rounded-lg bg-muted/20 border border-border/40 space-y-0.5">
                          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Experience</span>
                          <span className="font-bold text-foreground flex items-center gap-1">
                            <Award className="w-3 h-3 text-amber-400" />
                            {t.experience_years || 0} Years
                          </span>
                        </div>

                        <div className="p-2 rounded-lg bg-muted/20 border border-border/40 space-y-0.5">
                          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Phone</span>
                          <span className="font-semibold text-foreground flex flex-wrap items-center gap-1 [overflow-wrap:anywhere]">
                            <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                            {t.phone || 'N/A'}
                          </span>
                        </div>
                      </div>

                      {/* WORKLOAD COUNTERS */}
                      <div className="grid grid-cols-3 gap-1 text-center pt-1 border-t border-border/40">
                        <div className="p-1.5 rounded-lg bg-primary/5 space-y-0.5">
                          <span className="text-[9px] text-muted-foreground font-bold uppercase block">Today</span>
                          <span className="text-sm font-extrabold text-primary">{t.todaySessions || 0}</span>
                        </div>

                        <div className="p-1.5 rounded-lg bg-sky-500/5 space-y-0.5">
                          <span className="text-[9px] text-muted-foreground font-bold uppercase block">Upcoming</span>
                          <span className="text-sm font-extrabold text-sky-400">{t.upcomingSessions || 0}</span>
                        </div>

                        <div className="p-1.5 rounded-lg bg-emerald-500/5 space-y-0.5">
                          <span className="text-[9px] text-muted-foreground font-bold uppercase block">Completed</span>
                          <span className="text-sm font-extrabold text-emerald-400">{t.completedSessions || 0}</span>
                        </div>
                      </div>
                    </CardContent>

                    {/* CARD FOOTER QUICK ACTIONS */}
                    <CardFooter className="p-3 bg-muted/10 border-t border-border/40 flex items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewProfile(t)}
                        className="text-xs h-8 flex-1 gap-1"
                      >
                        <Eye className="w-3.5 h-3.5 text-primary" />
                        <span>View Profile</span>
                      </Button>

                      <Button
                        size="sm"
                        onClick={() => handleBookAppointmentForTrainer(t)}
                        disabled={!isActive}
                        className="text-xs h-8 flex-1 gap-1 font-bold"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Schedule</span>
                      </Button>
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          ) : (
            /* TABLE VIEW */
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <DataTable
                columns={columns}
                data={trainers}
                isLoading={loading}
                emptyTitle="No trainers found."
                emptyDescription="Click Add New Trainer to add fitness staff."
              />
            </div>
          )}
        </>
      )}

      {/* MODALS & DRAWERS */}
      <TrainerFormModal
        isOpen={isTrainerModalOpen}
        onClose={() => {
          setIsTrainerModalOpen(false)
          setSelectedTrainer(null)
        }}
        trainer={selectedTrainer}
        onSuccess={() => {
          setIsTrainerModalOpen(false)
          setSelectedTrainer(null)
          loadData()
        }}
      />

      <TrainerProfileDrawer
        isOpen={isProfileDrawerOpen}
        onClose={() => {
          setIsProfileDrawerOpen(false)
          setSelectedTrainer(null)
        }}
        trainer={selectedTrainer}
        onEdit={(t) => {
          setIsProfileDrawerOpen(false)
          handleEditTrainer(t)
        }}
        onSchedule={(t) => {
          setIsProfileDrawerOpen(false)
          handleBookAppointmentForTrainer(t)
        }}
        onToggleStatus={handleToggleStatus}
        onTogglePublic={handleTogglePublic}
        onViewMember={(m) => {
          setIsProfileDrawerOpen(false)
          if (m?.id) {
            navigate(`/members/${m.id}`)
          }
        }}
      />

      <AppointmentFormModal
        isOpen={isAppointmentModalOpen}
        onClose={() => {
          setIsAppointmentModalOpen(false)
          setSelectedTrainer(null)
        }}
        preselectedTrainerId={selectedTrainer?.id}
        onSuccess={() => {
          setIsAppointmentModalOpen(false)
          setSelectedTrainer(null)
          loadData()
          toast.success('Session Scheduled', 'Appointment successfully booked.')
        }}
      />

      <TrainerQrPassModal
        isOpen={isQrModalOpen}
        onClose={() => {
          setIsQrModalOpen(false)
          setQrPassTrainer(null)
        }}
        trainer={qrPassTrainer}
        onSuccess={() => {
          loadData()
        }}
      />
    </div>
  )
}
