import React from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import {
  Clock,
  CheckCircle2,
  QrCode,
  FileText,
  User,
  Calendar,
  ShieldCheck
} from 'lucide-react'

function formatTimeString(isoString) {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
  } catch (e) {
    return '—'
  }
}

export function TrainerSummaryModal({ isOpen, onClose, attendanceRecord, trainer }) {
  if (!attendanceRecord || !trainer) return null

  const initials = trainer.name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'TR'

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Daily Shift Summary"
      description={`Today's completed shift record for ${trainer.name}.`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4 pt-1">
        {/* TRAINER HEADER CARD */}
        <div className="p-4 rounded-2xl border border-border bg-card flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl border border-primary/30 bg-primary/10 overflow-hidden flex items-center justify-center shrink-0">
              {trainer.profile_photo ? (
                <img src={trainer.profile_photo} alt={trainer.name} className="w-full h-full object-cover" />
              ) : (
                <span className="font-extrabold text-primary text-base">{initials}</span>
              )}
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-foreground">{trainer.name}</h4>
              <p className="text-xs text-primary font-semibold">{trainer.specialization || 'Fitness Coach'}</p>
            </div>
          </div>

          <Badge variant="sky" className="text-[10px] uppercase font-bold px-2 py-0.5">
            Shift Done
          </Badge>
        </div>

        {/* SHIFT TIMINGS & DURATION DETAILS */}
        <div className="p-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-200 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-sky-500/20 pb-2 text-xs">
            <span className="text-muted-foreground font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-400" /> Attendance Date
            </span>
            <span className="font-extrabold text-foreground">{formatDate(attendanceRecord.attendance_date)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Check-In Time</span>
              <span className="font-bold text-emerald-400 font-mono text-sm">
                {formatTimeString(attendanceRecord.check_in_time)}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 space-y-0.5">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Check-Out Time</span>
              <span className="font-bold text-sky-400 font-mono text-sm">
                {formatTimeString(attendanceRecord.check_out_time)}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-card/80 border border-border/50 flex items-center justify-between text-xs text-foreground">
            <span className="text-muted-foreground font-medium flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary" /> Total Shift Duration
            </span>
            <span className="font-extrabold text-base text-primary">
              {attendanceRecord.duration || '0 mins'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
            <span>Method:</span>
            <Badge variant="outline" className="text-[9px] uppercase font-bold gap-1">
              {attendanceRecord.attendance_method === 'QR' ? <QrCode className="w-3 h-3 text-sky-400" /> : <FileText className="w-3 h-3 text-primary" />}
              <span>{attendanceRecord.attendance_method}</span>
            </Badge>
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-8">
            Close Summary
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
