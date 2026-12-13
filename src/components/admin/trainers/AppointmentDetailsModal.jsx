import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/lib/utils'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import {
  updateAppointmentStatus,
  rescheduleAppointment,
  cancelAppointment,
  completeAppointment,
  markNoShowAppointment,
  updateSessionNotes,
  fetchMemberContext,
  fetchTrainers,
  formatTimeAmPm
} from '@/services/trainerService'
import {
  Calendar,
  Clock,
  User,
  Award,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  FileText,
  AlertCircle,
  History,
  Sparkles,
  ClipboardList,
  UserX,
  Phone,
  Mail,
  ShieldCheck,
  Dumbbell
} from 'lucide-react'
import { businessDate } from '@/lib/businessDate'

export function AppointmentDetailsModal({
  isOpen,
  onClose,
  appointment,
  onRefresh,
  onViewTrainer,
  onViewMember
}) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [isRescheduling, setIsRescheduling] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [isCompleting, setIsCompleting] = useState(false)
  const [isEditingNotes, setIsEditingNotes] = useState(false)

  const [memberContext, setMemberContext] = useState(null)
  const [signedPhotoUrl, setSignedPhotoUrl] = useState(null)
  const [loadingMemberContext, setLoadingMemberContext] = useState(false)

  const [activeTrainers, setActiveTrainers] = useState([])
  const [cancellationReason, setCancellationReason] = useState('Member requested')

  const [rescheduleData, setRescheduleData] = useState({
    appointment_date: '',
    start_time: '',
    end_time: '',
    trainer_id: ''
  })

  const [notesData, setNotesData] = useState({
    notes: '',
    progress_observations: '',
    recommendations: '',
    follow_up_notes: ''
  })

  // Load Member Context Details & Signed Photo URL
  useEffect(() => {
    async function loadContext() {
      if (appointment?.member_id && isOpen) {
        setLoadingMemberContext(true)
        const ctx = await fetchMemberContext(appointment.member_id)
        setMemberContext(ctx)

        const rawPhotoPath = ctx?.photo_path || ctx?.photo_url || appointment?.members?.photo_path || appointment?.members?.photo_url
        if (rawPhotoPath) {
          if (rawPhotoPath.startsWith('http://') || rawPhotoPath.startsWith('https://')) {
            setSignedPhotoUrl(rawPhotoPath)
          } else {
            const url = await getMemberPhotoSignedUrl(rawPhotoPath)
            setSignedPhotoUrl(url)
          }
        } else {
          setSignedPhotoUrl(null)
        }
        setLoadingMemberContext(false)
      }
    }
    loadContext()
  }, [appointment?.member_id, isOpen])

  // Reset form states when appointment changes
  useEffect(() => {
    if (appointment) {
      setRescheduleData({
        appointment_date: appointment.appointment_date || businessDate(),
        start_time: appointment.start_time || '10:00',
        end_time: appointment.end_time || '11:00',
        trainer_id: appointment.trainer_id || ''
      })
      setNotesData({
        notes: appointment.notes || '',
        progress_observations: appointment.progress_observations || '',
        recommendations: appointment.recommendations || '',
        follow_up_notes: appointment.follow_up_notes || ''
      })
      setCancellationReason('Member requested')
      setIsRescheduling(false)
      setIsCancelling(false)
      setIsCompleting(false)
      setIsEditingNotes(false)
    }
  }, [appointment, isOpen])

  useEffect(() => {
    async function loadTrainers() {
      if (isOpen && isRescheduling) {
        const list = await fetchTrainers({ status: 'active' })
        setActiveTrainers(list || [])
      }
    }
    loadTrainers()
  }, [isOpen, isRescheduling])

  if (!appointment) return null

  // Calculate Duration in minutes
  const calculateDuration = () => {
    if (!appointment.start_time || !appointment.end_time) return '60 Mins'
    const [h1, m1] = appointment.start_time.split(':').map(Number)
    const [h2, m2] = appointment.end_time.split(':').map(Number)
    const diff = (h2 * 60 + m2) - (h1 * 60 + m1)
    return diff > 0 ? `${diff} Mins` : '60 Mins'
  }

  const statusVariant =
    appointment.status === 'completed'
      ? 'emerald'
      : appointment.status === 'scheduled'
      ? 'sky'
      : appointment.status === 'cancelled'
      ? 'rose'
      : 'amber'

  const handleConfirmCancel = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await cancelAppointment(appointment.id, {
        reason: cancellationReason,
        cancelled_by: 'Reception Staff'
      })
      toast.success('Appointment Cancelled', `Session cancelled. Reason: ${cancellationReason}.`)
      setIsCancelling(false)
      if (onRefresh) onRefresh()
      onClose()
    } catch (err) {
      console.error('[AppointmentDetailsModal] Cancel error:', err)
      toast.error('Cancellation Failed', err.message || 'Could not cancel session.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmComplete = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await completeAppointment(appointment.id, {
        ...notesData,
        completed_by: appointment.trainers?.name || 'Staff'
      })
      toast.success('Session Completed', `Workout completed for ${appointment.members?.full_name}.`)
      setIsCompleting(false)
      if (onRefresh) onRefresh()
      onClose()
    } catch (err) {
      console.error('[AppointmentDetailsModal] Complete error:', err)
      toast.error('Completion Error', err.message || 'Could not mark session as complete.')
    } finally {
      setLoading(false)
    }
  }

  const handleMarkNoShow = async () => {
    if (!window.confirm(`Mark ${appointment.members?.full_name} as No-Show for this appointment?`)) return

    setLoading(true)
    try {
      await markNoShowAppointment(appointment.id, { no_show_by: 'Reception Staff' })
      toast.success('Marked No-Show', `${appointment.members?.full_name} recorded as No-Show. Session record retained in history.`)
      if (onRefresh) onRefresh()
      onClose()
    } catch (err) {
      console.error('[AppointmentDetailsModal] No-Show error:', err)
      toast.error('Operation Failed', err.message || 'Could not mark no-show.')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveNotes = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await updateSessionNotes(appointment.id, notesData)
      toast.success('Notes Saved', 'Session observations and recommendations updated.')
      setIsEditingNotes(false)
      if (onRefresh) onRefresh()
    } catch (err) {
      console.error('[AppointmentDetailsModal] Notes save error:', err)
      toast.error('Save Failed', err.message || 'Could not save session notes.')
    } finally {
      setLoading(false)
    }
  }

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await rescheduleAppointment(appointment.id, {
        ...rescheduleData,
        rescheduled_by: 'Reception Staff'
      })
      toast.success(
        'Session Rescheduled',
        `Appointment moved to ${formatDate(rescheduleData.appointment_date)} at ${formatTimeAmPm(rescheduleData.start_time)}.`
      )
      setIsRescheduling(false)
      if (onRefresh) onRefresh()
      onClose()
    } catch (err) {
      console.error('[AppointmentDetailsModal] Reschedule error:', err)
      toast.error('Reschedule Blocked', err.message || 'Could not reschedule appointment.')
    } finally {
      setLoading(false)
    }
  }

  const displayMemberName = memberContext?.full_name || appointment.members?.full_name || 'Gym Member'
  const displayMemberCode = memberContext?.member_code || appointment.members?.member_code || 'GMS-MEMBER'
  const displayMemberPhone = memberContext?.phone || appointment.members?.phone
  const displayMemberEmail = memberContext?.email || appointment.members?.email

  const memberInitials = displayMemberName
    ? displayMemberName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'M'

  const trainerInitials = appointment.trainers?.name
    ? appointment.trainers.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'T'

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Session Details & Trainer Workflow"
      description="View session schedule, member contract, trainer info, and workflow controls."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 pt-1 max-h-[82vh] overflow-y-auto pr-1">
        
        {/* 1. PROMINENT SESSION HEADER WITH OCEAN BREEZE TEAL ACCENTS */}
        <div className="p-4 rounded-2xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-extrabold border border-primary/20 shrink-0">
              <Calendar className="w-6 h-6 text-primary" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold tracking-wider text-primary uppercase">
                  {appointment.type?.replace('_', ' ') || 'Personal Training'}
                </span>
                <span className="text-[10px] font-semibold text-muted-foreground px-2 py-0.5 rounded-full bg-muted/40 border border-border/40">
                  {calculateDuration()}
                </span>
              </div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <span>{formatDate(appointment.appointment_date)}</span>
                <span className="text-muted-foreground">•</span>
                <span className="text-primary font-mono font-bold">
                  {formatTimeAmPm(appointment.start_time)} → {formatTimeAmPm(appointment.end_time)}
                </span>
              </h3>
            </div>
          </div>

          <Badge variant={statusVariant} className="text-xs uppercase px-3 py-1 font-extrabold self-start sm:self-center tracking-wider">
            ● {appointment.status}
          </Badge>
        </div>

        {/* 2. VISUAL FOCUS: MEMBER CONTEXT WITH LARGE PHOTO */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <User className="w-4 h-4 text-emerald-400" />
              Member Context & Contract Information
            </h4>
            {onViewMember && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewMember(memberContext || appointment.members)}
                className="text-xs h-7 gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
              >
                <span>View Member Profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>

          {/* LARGE MEMBER PHOTO & PROFILE HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-muted/20 p-3.5 rounded-xl border border-border/40">
            <div className="flex items-center gap-4">
              {/* LARGE MEMBER PHOTO (w-16 h-16 sm:w-20 sm:h-20) */}
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-card border-2 border-primary/30 overflow-hidden shrink-0 shadow-md flex items-center justify-center">
                {signedPhotoUrl ? (
                  <img src={signedPhotoUrl} alt={displayMemberName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-primary/10 text-primary flex items-center justify-center font-extrabold text-xl">
                    {memberInitials}
                  </div>
                )}
              </div>

              {/* MEMBER DETAILS */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-foreground">{displayMemberName}</h3>
                  <Badge variant={memberContext?.status === 'active' ? 'emerald' : 'muted'} className="text-[10px]">
                    {memberContext?.status ? `${memberContext.status} Member` : 'Active Member'}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-primary/90 font-mono">
                  {displayMemberCode}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-0.5">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    {displayMemberPhone || 'No Phone'}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-sky-400" />
                    {displayMemberEmail || 'No Email'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* COMPACT MEMBERSHIP STATS GRID */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Current Plan</span>
              <span className="font-bold text-foreground text-xs block truncate">{memberContext?.planName || 'Standard Plan'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Contract Status</span>
              <Badge
                variant={
                  memberContext?.membershipStatus === 'Active'
                    ? 'emerald'
                    : memberContext?.membershipStatus === 'Expiring'
                    ? 'amber'
                    : 'rose'
                }
                className="text-[9px] px-2 py-0.5 font-bold"
              >
                {memberContext?.membershipStatus || 'Active'}
              </Badge>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-0.5 sm:col-span-1">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Expiry Date</span>
              <span className="font-semibold text-foreground text-[11px] block truncate">{memberContext?.expiryText || 'Valid'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Completed PT</span>
              <span className="font-extrabold text-emerald-400 text-xs block">
                {memberContext?.completedSessionsCount || 0} Sessions
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Last Session</span>
              <span className="font-semibold text-foreground text-[11px] block truncate">
                {memberContext?.lastAppointment || 'None'}
              </span>
            </div>
          </div>
        </div>

        {/* 3. ASSIGNED TRAINER CARD WITH AVATAR */}
        <div className="p-3.5 rounded-2xl border border-border/70 bg-card flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 overflow-hidden shrink-0 flex items-center justify-center">
              {appointment.trainers?.profile_photo ? (
                <img src={appointment.trainers.profile_photo} alt={appointment.trainers.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/20 text-primary font-bold flex items-center justify-center text-sm">
                  {trainerInitials}
                </div>
              )}
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase text-muted-foreground font-semibold block">Assigned Fitness Coach</span>
              <h4 className="text-sm font-bold text-foreground">{appointment.trainers?.name || 'Gym Staff'}</h4>
              <p className="text-[11px] text-muted-foreground">{appointment.trainers?.specialization || 'Trainer'}</p>
            </div>
          </div>

          {onViewTrainer && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewTrainer(appointment.trainers)}
              className="text-xs h-8 gap-1.5"
            >
              <span>View Trainer Profile</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        {/* 4. SESSION NOTES & OBSERVATIONS */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/40 pb-2">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-primary" />
              Session Notes & Progress Observations
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditingNotes((prev) => !prev)}
              className="text-xs h-7 text-primary hover:text-primary/90"
            >
              {isEditingNotes ? 'Cancel Edit' : 'Edit Observations'}
            </Button>
          </div>

          {isEditingNotes ? (
            <form onSubmit={handleSaveNotes} className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">General Notes</label>
                <Input
                  value={notesData.notes}
                  onChange={(e) => setNotesData((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="General session summary..."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Form & Technique Observations</label>
                <Textarea
                  value={notesData.progress_observations}
                  onChange={(e) => setNotesData((prev) => ({ ...prev, progress_observations: e.target.value }))}
                  placeholder="e.g. Improved squat depth by 2 inches; steady posture during deadlifts."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Recommendations & Recovery</label>
                <Input
                  value={notesData.recommendations}
                  onChange={(e) => setNotesData((prev) => ({ ...prev, recommendations: e.target.value }))}
                  placeholder="e.g. Increase protein intake by 20g; do hamstring mobility stretching daily."
                  className="text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button size="sm" type="submit" isLoading={loading} className="text-xs h-8">
                  Save Observations
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-2 text-xs">
              {appointment.notes && (
                <div className="p-2.5 rounded-xl bg-muted/20 border border-border/30 space-y-0.5">
                  <span className="text-[10px] text-muted-foreground font-semibold uppercase block">General Notes:</span>
                  <p className="text-xs text-foreground leading-relaxed">{appointment.notes}</p>
                </div>
              )}

              {appointment.progress_observations && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase block">Form & Technique Observations:</span>
                  <p className="text-xs leading-relaxed">{appointment.progress_observations}</p>
                </div>
              )}

              {appointment.recommendations && (
                <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-300 space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase block">Coach Recommendations & Follow-Up:</span>
                  <p className="text-xs leading-relaxed">{appointment.recommendations}</p>
                </div>
              )}

              {!appointment.notes && !appointment.progress_observations && !appointment.recommendations && (
                <p className="text-xs text-muted-foreground italic py-1">No progress notes recorded yet.</p>
              )}
            </div>
          )}
        </div>

        {/* AUDIT TRAIL NOTICES */}
        {appointment.status === 'cancelled' && (
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1 text-xs text-rose-300">
            <span className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-400" /> Session Cancelled
            </span>
            <p className="text-[11px]">Reason: <strong>{appointment.cancellation_reason || 'Member requested'}</strong></p>
            {appointment.cancelled_at && (
              <p className="text-[10px] opacity-80">Recorded {formatDate(appointment.cancelled_at)} by {appointment.cancelled_by}</p>
            )}
          </div>
        )}

        {appointment.status === 'completed' && appointment.completed_at && (
          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1 text-xs text-emerald-300">
            <span className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Session Completed
            </span>
            <p className="text-[10px] opacity-80">Completed on {formatDate(appointment.completed_at)} by {appointment.completed_by || 'Trainer Staff'}</p>
          </div>
        )}

        {appointment.status === 'no_show' && (
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1 text-xs text-amber-300">
            <span className="font-bold flex items-center gap-1.5">
              <UserX className="w-4 h-4 text-amber-400" /> Member Marked No-Show
            </span>
            <p className="text-[10px] opacity-80">Recorded on {formatDate(appointment.no_show_at || new Date().toISOString())} by {appointment.no_show_by || 'Staff'}</p>
          </div>
        )}

        {/* COMPLETION FORM */}
        {isCompleting && (
          <form onSubmit={handleConfirmComplete} className="p-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 space-y-3">
            <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Complete Session & Save Progress Notes
              </span>
              <span className="text-[10px] text-muted-foreground">Status will change to Completed</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Session Workout Summary</label>
                <Input
                  value={notesData.notes}
                  onChange={(e) => setNotesData((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="e.g. High intensity leg workout completed."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Form & Technique Observations</label>
                <Textarea
                  value={notesData.progress_observations}
                  onChange={(e) => setNotesData((prev) => ({ ...prev, progress_observations: e.target.value }))}
                  placeholder="e.g. Bench press PR achieved; steady form during deadlifts."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" type="button" onClick={() => setIsCompleting(false)} disabled={loading}>
                Cancel
              </Button>
              <Button size="sm" type="submit" isLoading={loading} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1">
                Save & Mark Complete
              </Button>
            </div>
          </form>
        )}

        {/* CANCELLATION FORM */}
        {isCancelling && (
          <form onSubmit={handleConfirmCancel} className="p-3.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 space-y-3">
            <div className="flex items-center justify-between border-b border-rose-500/20 pb-2">
              <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Cancel Appointment Confirmation
              </span>
              <span className="text-[10px] text-muted-foreground">Record preserved in history</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-xs font-medium text-foreground">Select Cancellation Reason *</label>
              <Select
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                className="text-xs"
              >
                <option value="Member requested">Member requested</option>
                <option value="Trainer unavailable">Trainer unavailable</option>
                <option value="Gym closed">Gym closed</option>
                <option value="Other">Other</option>
              </Select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" type="button" onClick={() => setIsCancelling(false)} disabled={loading}>
                Dismiss
              </Button>
              <Button size="sm" type="submit" isLoading={loading} className="bg-rose-600 hover:bg-rose-500 text-white text-xs gap-1">
                Confirm Cancellation
              </Button>
            </div>
          </form>
        )}

        {/* RESCHEDULE FORM */}
        {isRescheduling && (
          <form onSubmit={handleRescheduleSubmit} className="p-3.5 rounded-2xl border border-primary/30 bg-primary/5 space-y-3">
            <div className="flex items-center justify-between border-b border-primary/20 pb-2">
              <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Reschedule Session
              </span>
              <span className="text-[10px] text-muted-foreground">Enforces trainer availability & conflict rules</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-foreground">Re-assign Trainer</label>
                <Select
                  value={rescheduleData.trainer_id}
                  onChange={(e) => setRescheduleData((prev) => ({ ...prev, trainer_id: e.target.value }))}
                >
                  {activeTrainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.specialization || 'Trainer'}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">New Date *</label>
                <Input
                  type="date"
                  value={rescheduleData.appointment_date}
                  onChange={(e) => setRescheduleData((prev) => ({ ...prev, appointment_date: e.target.value }))}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-foreground">Start Time *</label>
                  <Input
                    type="time"
                    value={rescheduleData.start_time}
                    onChange={(e) => setRescheduleData((prev) => ({ ...prev, start_time: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-foreground">End Time *</label>
                  <Input
                    type="time"
                    value={rescheduleData.end_time}
                    onChange={(e) => setRescheduleData((prev) => ({ ...prev, end_time: e.target.value }))}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" type="button" onClick={() => setIsRescheduling(false)} disabled={loading}>
                Cancel
              </Button>
              <Button size="sm" type="submit" isLoading={loading} className="gap-1 text-xs">
                Confirm Reschedule
              </Button>
            </div>
          </form>
        )}

        {/* 5. ORGANIZED FOOTER ACTION BAR WITH SEMANTIC STYLING */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/40 mt-3">
          <div className="flex items-center gap-2">
            {appointment.status === 'scheduled' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsRescheduling((prev) => !prev)
                    setIsCancelling(false)
                    setIsCompleting(false)
                  }}
                  disabled={loading}
                  className="text-xs gap-1.5 h-8 border-border hover:bg-accent"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-primary" />
                  <span>Reschedule</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleMarkNoShow}
                  disabled={loading}
                  className="text-xs h-8 text-amber-400 border-amber-500/30 hover:bg-amber-500/10 gap-1.5"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Mark No-show</span>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {appointment.status === 'scheduled' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsCancelling((prev) => !prev)
                    setIsRescheduling(false)
                    setIsCompleting(false)
                  }}
                  disabled={loading}
                  className="text-xs h-8 text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancel Session</span>
                </Button>

                <Button
                  size="sm"
                  onClick={() => {
                    setIsCompleting((prev) => !prev)
                    setIsCancelling(false)
                    setIsRescheduling(false)
                  }}
                  disabled={loading}
                  className="text-xs h-8 bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 font-bold shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Complete Session</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
