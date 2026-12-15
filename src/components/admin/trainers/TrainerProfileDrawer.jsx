import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate } from '@/lib/utils'
import { fetchTrainerMemberSchedule, formatTimeAmPm } from '@/services/trainerService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { fetchTrainerProfileAttendanceData } from '@/services/trainerAttendanceService'
import {
  User,
  Award,
  Calendar,
  Globe,
  Lock,
  Edit,
  Phone,
  Mail,
  Clock,
  Briefcase,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertTriangle,
  Users,
  Dumbbell,
  FileText,
  ChevronRight,
  ExternalLink,
  QrCode,
  LogIn,
  LogOut,
  Filter,
  UserCheck
} from 'lucide-react'

function MemberAvatar({ photoPath, name, className = 'w-9 h-9 rounded-xl' }) {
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
      } else {
        setUrl(null)
      }
    }
    loadPhoto()
  }, [photoPath])

  const initial = name?.charAt(0)?.toUpperCase() || 'M'

  if (url) {
    return (
      <img
        src={url}
        alt={name || 'Member'}
        className={`${className} object-cover border border-primary/30 shrink-0 shadow-xs`}
      />
    )
  }

  return (
    <div
      className={`${className} bg-primary/20 text-primary font-bold flex items-center justify-center border border-primary/30 shrink-0 text-xs shadow-xs`}
    >
      {initial}
    </div>
  )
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

export function TrainerProfileDrawer({
  isOpen,
  onClose,
  trainer,
  onEdit,
  onSchedule,
  onToggleStatus,
  onTogglePublic,
  onViewMember
}) {
  const [scheduleData, setScheduleData] = useState({
    scheduledMembers: [],
    todayAppointments: [],
    upcomingAppointments: [],
    recentAppointments: []
  })
  const [loadingSchedule, setLoadingSchedule] = useState(false)

  // Phase 5: Trainer Attendance History & Filters State
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loadingAttendance, setLoadingAttendance] = useState(false)
  const [attendanceStats, setAttendanceStats] = useState({
    todayAttendance: 'Not Checked In',
    weekPresentCount: 0,
    monthPresentCount: 0,
    totalDaysPresent: 0,
    totalHours: '0.0h',
    averageDailyDuration: '—',
    lastCheckIn: '—',
    logs: []
  })

  useEffect(() => {
    async function loadData() {
      if (trainer?.id && isOpen) {
        setLoadingSchedule(true)
        setLoadingAttendance(true)

        const [schedRes, attRes] = await Promise.all([
          fetchTrainerMemberSchedule(trainer.id),
          fetchTrainerProfileAttendanceData(trainer.id, startDate, endDate)
        ])

        setScheduleData(schedRes)
        setAttendanceStats(attRes)

        setLoadingSchedule(false)
        setLoadingAttendance(false)
      }
    }
    loadData()
  }, [trainer?.id, isOpen, startDate, endDate])

  if (!trainer) return null

  const isActive = trainer.status === 'active'

  const initials = trainer.name
    ? trainer.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'TR'

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Trainer profile"
      description="Attendance, schedule and training history."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 pt-1">
        
        {/* 1. HERO COVER HEADER CARD */}
        <div className="p-4 rounded-2xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/10 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
          <div className="relative shrink-0">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-primary/40 bg-card overflow-hidden flex items-center justify-center shadow-lg">
              {trainer.profile_photo ? (
                <img src={trainer.profile_photo} alt={trainer.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/10 text-primary font-extrabold text-2xl flex items-center justify-center">
                  {initials}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-lg sm:text-xl font-extrabold text-foreground">{trainer.name}</h3>
              <Badge variant={isActive ? 'emerald' : 'rose'} className="text-[10px] uppercase font-bold tracking-wider">
                ● {isActive ? 'Active Staff' : 'Inactive / On Leave'}
              </Badge>
              <Badge variant={trainer.show_on_website ? 'emerald' : 'muted'} className="text-[10px] gap-1 font-bold">
                {trainer.show_on_website ? <Globe className="w-3 h-3 text-emerald-400" /> : <Lock className="w-3 h-3" />}
                <span>{trainer.show_on_website ? 'Public Showcase' : 'Internal Only'}</span>
              </Badge>
            </div>

            {trainer.tagline && (
              <p className="text-xs font-semibold text-primary italic">
                "{trainer.tagline}"
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-muted-foreground pt-0.5">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Dumbbell className="w-3.5 h-3.5 text-primary" />
                {trainer.specialization || 'General Fitness Coach'}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 font-medium">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                {trainer.experience_years || 0} Years Experience
              </span>
            </div>
          </div>
        </div>

        {/* 2. OPERATIONAL WORKLOAD KPI METRICS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">Today</span>
            <p className="text-lg font-extrabold text-primary">{trainer.todaySessions || 0}</p>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">Upcoming</span>
            <p className="text-lg font-extrabold text-sky-400">{trainer.upcomingSessions || 0}</p>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">Completed</span>
            <p className="text-lg font-extrabold text-emerald-400">{trainer.completedSessions || 0}</p>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">This Month</span>
            <p className="text-lg font-extrabold text-amber-400">{trainer.monthSessions || 0}</p>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">Total Hours</span>
            <p className="text-lg font-extrabold text-indigo-400">{trainer.totalTrainingHours || 0}h</p>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-0.5 shadow-xs">
            <span className="text-[10px] uppercase text-muted-foreground font-extrabold block">Cancelled</span>
            <p className="text-lg font-extrabold text-rose-400">{trainer.cancelledSessions || 0}</p>
          </div>
        </div>

        {/* INACTIVE WARNING NOTICE */}
        {!isActive && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 flex items-center gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              This trainer is currently inactive. New appointments cannot be booked until re-activated. Historical session records remain intact.
            </span>
          </div>
        )}

        {/* 3. PHASE 5: ATTENDANCE HISTORY & METRICS SECTION */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-4 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex flex-wrap items-center gap-2 justify-between">
            <span className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              Trainer Attendance History & Shift Metrics
            </span>
            <Badge variant="outline" className="text-[10px]">
              {attendanceStats.totalDaysPresent} Days Present
            </Badge>
          </h4>

          {/* ATTENDANCE SUMMARY STATS GRID (7 REQUIRED METRICS) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Today's Attendance</span>
              <span className="font-bold text-emerald-400 text-xs block">
                {attendanceStats.todayAttendance}
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">This Week</span>
              <span className="font-extrabold text-foreground text-xs block">
                {attendanceStats.weekPresentCount} Days Present
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">This Month</span>
              <span className="font-extrabold text-foreground text-xs block">
                {attendanceStats.monthPresentCount} Days Present
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Total Days Present</span>
              <span className="font-extrabold text-foreground text-xs block">
                {attendanceStats.totalDaysPresent} Days
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Total Hours</span>
              <span className="font-extrabold text-primary text-xs block">
                {attendanceStats.totalHours}
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Avg Daily Duration</span>
              <span className="font-extrabold text-sky-400 text-xs block">
                {attendanceStats.averageDailyDuration}
              </span>
            </div>

            <div className="p-2.5 rounded-xl border border-border/40 bg-muted/20 space-y-1 col-span-2">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Last Check-In</span>
              <span className="font-bold text-amber-400 text-xs block">
                {attendanceStats.lastCheckIn}
              </span>
            </div>
          </div>

          {/* DATE RANGE FILTER TOOLBAR */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-border/40 bg-muted/10">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-semibold">
              <Filter className="w-3.5 h-3.5 text-primary" />
              <span>Attendance dates</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Attendance start date"
                className="w-full sm:w-44 text-xs"
              />
              <span className="text-xs text-muted-foreground hidden sm:block">to</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="Attendance end date"
                className="w-full sm:w-44 text-xs"
              />
              {(startDate || endDate) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setStartDate(''); setEndDate(''); }}
                  className="text-xs h-7 px-2 text-rose-400 hover:text-rose-300"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* ATTENDANCE HISTORY LOGS TABLE */}
          {loadingAttendance ? (
            <p className="text-xs text-muted-foreground italic py-2">Loading attendance history...</p>
          ) : attendanceStats.logs.length === 0 ? (
            <div className="p-6 rounded-xl border border-border/40 bg-muted/10 text-center space-y-1">
              <Clock className="w-6 h-6 text-muted-foreground/40 mx-auto" />
              <p className="text-xs font-semibold text-muted-foreground">No attendance recorded yet.</p>
            </div>
          ) : (
            <div className="trainer-log rounded-xl border border-border/40 text-xs max-h-64 overflow-y-auto overscroll-contain">
              <table className="w-full text-left">
                <thead className="bg-muted/40 text-muted-foreground uppercase text-[10px] font-bold border-b border-border/40">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Check-in</th>
                    <th className="p-2.5">Check-out</th>
                    <th className="p-2.5">Duration</th>
                    <th className="p-2.5">Method</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {attendanceStats.logs.map((log) => (
                    <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                      <td data-label="Date" className="p-2.5 font-bold text-foreground">{formatDate(log.attendance_date)}</td>
                      <td data-label="Check-in" className="p-2.5 font-mono text-emerald-400 font-bold">{formatTimeString(log.check_in_time)}</td>
                      <td data-label="Check-out" className="p-2.5 font-mono text-muted-foreground">
                        {log.check_out_time ? formatTimeString(log.check_out_time) : <span className="text-emerald-400 font-bold">Active</span>}
                      </td>
                      <td data-label="Duration" className="p-2.5 font-extrabold text-primary">{log.duration}</td>
                      <td data-label="Method" className="p-2.5">
                        <Badge variant="outline" className="text-[9px] uppercase font-bold gap-1">
                          {log.attendance_method === 'QR' ? <QrCode className="w-2.5 h-2.5 text-sky-400" /> : <FileText className="w-2.5 h-2.5 text-primary" />}
                          <span>{log.attendance_method}</span>
                        </Badge>
                      </td>
                      <td data-label="Status" className="p-2.5">
                        <Badge variant={log.status === 'inside' ? 'emerald' : 'sky'} className="text-[9px] uppercase font-bold">
                          {log.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 4. CREDENTIALS & CONTACT INFORMATION */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-primary" />
            Trainer Credentials & Contact Details
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Phone Number</span>
              <span className="font-semibold text-foreground flex items-center gap-2 [overflow-wrap:anywhere]">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                {trainer.phone || 'Not provided'}
              </span>
            </div>

            <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold flex items-center gap-1">
                <Mail className="size-3 text-sky-400" /> Email address
              </span>
              <span className="font-semibold text-foreground block [overflow-wrap:anywhere]">
                {trainer.email || 'Not provided'}
              </span>
            </div>

            <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Gender & Date of Birth</span>
              <span className="font-semibold text-foreground capitalize">
                {trainer.gender || 'Not specified'} {trainer.dob ? `• Born ${formatDate(trainer.dob)}` : ''}
              </span>
            </div>

            <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Joining Date</span>
              <span className="font-semibold text-foreground">
                {trainer.joining_date ? formatDate(trainer.joining_date) : 'Standard Staff Record'}
              </span>
            </div>
          </div>
        </div>

        {/* 5. EXPERTISE & CERTIFICATIONS */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            Expertise & Certifications
          </h4>

          <div className="space-y-2.5 text-xs">
            {trainer.expertise ? (
              <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Specialities</span>
                <p className="font-semibold text-foreground">{trainer.expertise}</p>
              </div>
            ) : null}

            {trainer.certifications ? (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 space-y-1">
                <span className="text-[10px] font-bold uppercase block">Official Certifications & Degrees</span>
                <p className="font-semibold text-xs">{trainer.certifications}</p>
              </div>
            ) : null}

            {trainer.bio ? (
              <div className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Professional Bio</span>
                <p className="text-xs text-foreground leading-relaxed italic">"{trainer.bio}"</p>
              </div>
            ) : null}

            {!trainer.expertise && !trainer.certifications && !trainer.bio && (
              <div className="p-3.5 rounded-xl border border-dashed border-border/60 bg-muted/10 text-center text-muted-foreground text-xs">
                No expertise or credentials added yet. Edit profile to add certifications.
              </div>
            )}
          </div>
        </div>

        {/* 6. WEEKLY SHIFT & BREAK SCHEDULE */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex flex-wrap items-center gap-2 justify-between">
            <span className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              Weekly Shift & Break Schedule
            </span>
            <span className="text-[10px] text-muted-foreground font-normal normal-case hidden sm:inline">Enforced during booking</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
              const schedule = trainer.weekly_schedule || {}
              const dayData = schedule[day] || { is_available: true, start_time: '09:00', end_time: '18:00' }
              const dayCap = day.charAt(0).toUpperCase() + day.slice(1)

              return (
                <div
                  key={day}
                  className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                    dayData.is_available
                      ? 'border-border/40 bg-muted/20'
                      : 'border-border/20 bg-muted/10 opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-foreground">
                    <span className="w-20">{dayCap}</span>
                    {dayData.is_available ? (
                      <Badge variant="emerald" className="text-[9px] px-1.5 py-0">Open</Badge>
                    ) : (
                      <Badge variant="muted" className="text-[9px] px-1.5 py-0">Off</Badge>
                    )}
                  </div>

                  {dayData.is_available ? (
                    <div className="flex flex-col items-end text-[11px] font-mono text-muted-foreground">
                      <span className="font-semibold text-foreground">{dayData.start_time} - {dayData.end_time}</span>
                      {dayData.has_break && (
                        <span className="text-amber-400 text-[10px]">Break: {dayData.break_start} - {dayData.break_end}</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-muted-foreground italic">Unavailable</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* 7. MEMBERS CURRENTLY SCHEDULED */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex flex-wrap items-center gap-2 justify-between">
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" /> Members Currently Scheduled
            </span>
            <span className="text-[10px] text-muted-foreground font-extrabold">
              {scheduleData.scheduledMembers.length} Member{scheduleData.scheduledMembers.length !== 1 ? 's' : ''}
            </span>
          </h4>

          {scheduleData.scheduledMembers.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-1">No active member appointments scheduled.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {scheduleData.scheduledMembers.map((m) => (
                <div
                  key={m.id}
                  onClick={() => onViewMember && onViewMember(m)}
                  className="p-2.5 rounded-xl border border-border/40 bg-muted/20 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer flex flex-wrap items-center gap-2 justify-between text-xs group"
                >
                  <div className="flex items-center gap-3">
                    <MemberAvatar photoPath={m.photo_path} name={m.full_name} className="w-9 h-9 rounded-xl" />
                    <div className="flex flex-col">
                      <span className="font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1">
                        {m.full_name}
                        <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">{m.member_code}</span>
                    </div>
                  </div>
                  <Badge variant={m.status === 'active' ? 'emerald' : 'muted'} className="text-[9px]">
                    {m.status || 'Active'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 8. UPCOMING SESSIONS LIST */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider border-b border-border/40 pb-2 flex flex-wrap items-center gap-2 justify-between">
            <span className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-400" /> Upcoming sessions
            </span>
            <span className="text-[10px] text-muted-foreground font-extrabold">
              {scheduleData.upcomingAppointments.length} Upcoming
            </span>
          </h4>

          {scheduleData.upcomingAppointments.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-1">No upcoming sessions scheduled.</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {scheduleData.upcomingAppointments.map((a) => (
                <div
                  key={a.id}
                  onClick={() => onViewMember && a.members && onViewMember(a.members)}
                  className="p-3 rounded-xl border border-border/40 bg-muted/20 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer flex flex-wrap items-center gap-2 justify-between text-xs group"
                >
                  <div className="flex items-center gap-3">
                    <MemberAvatar photoPath={a.members?.photo_path} name={a.members?.full_name} className="w-8 h-8 rounded-lg" />
                    <div className="flex flex-col space-y-0.5">
                      <span className="font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1">
                        {a.members?.full_name || 'Gym Member'} ({a.members?.member_code || 'GMS'})
                        <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="text-[11px] text-primary font-mono font-semibold">
                        {formatDate(a.appointment_date)} • {formatTimeAmPm(a.start_time)} → {formatTimeAmPm(a.end_time)}
                      </span>
                    </div>
                  </div>
                  <Badge variant="sky" className="text-[9px] uppercase font-bold px-2 py-0.5">
                    {a.type?.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 9. FOOTER ACTIONS */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/40 mt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onToggleStatus(trainer)}
            className={`text-xs h-8 gap-1.5 ${
              isActive ? 'text-rose-400 border-rose-500/30 hover:bg-rose-500/10' : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
            }`}
          >
            {isActive ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{isActive ? 'Deactivate Staff' : 'Activate Staff'}</span>
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(trainer)}
              className="text-xs h-8 gap-1.5"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </Button>

            <Button
              size="sm"
              onClick={() => onSchedule(trainer)}
              disabled={!isActive}
              className="text-xs h-8 gap-1.5 font-bold shadow-xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{isActive ? 'Schedule Session' : 'Unavailable (Inactive)'}</span>
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
