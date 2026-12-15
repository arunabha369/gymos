import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { fetchMembers } from '@/services/memberService'
import { updateEnquiryStatus, updateEnquiryNotes } from '@/services/enquiryService'
import { ENQUIRY_STATUS_CONFIG } from '@/lib/constants'
import { formatDate } from '@/lib/utils'
import {
  User,
  Phone,
  Mail,
  MessageSquare,
  CreditCard,
  Calendar,
  Save,
  CheckCircle2,
  PhoneCall,
  UserPlus,
  UserCheck,
  MessageCircle,
  Clock,
  Sparkles,
  MapPin,
  Target,
  FileText
} from 'lucide-react'

// Helper function to extract structured fields from raw message payloads
function parseMessageFields(rawMsg = '') {
  if (!rawMsg) return { cleanMsg: '', branch: null, goal: null }

  let branch = null
  let goal = null

  // Extract Preferred City/Branch
  const branchMatch = rawMsg.match(/Preferred City\/Branch:\s*([^|]+)/i)
  if (branchMatch && branchMatch[1]) {
    branch = branchMatch[1].trim()
  }

  // Extract Fitness Goal
  const goalMatch = rawMsg.match(/Fitness Goal:\s*([^|]+)/i)
  if (goalMatch && goalMatch[1]) {
    goal = goalMatch[1].trim()
  }

  // Extract main message content before pipe separators
  const parts = rawMsg.split('|')
  const cleanMsg = parts[0]?.trim() || rawMsg

  return { cleanMsg, branch, goal }
}

export function EnquiryDetailsModal({ isOpen, onClose, enquiry, onStatusChange, onConvertToMember }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [status, setStatus] = useState('new')
  const [notes, setNotes] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const [savingNotes, setSavingNotes] = useState(false)

  const handleRedirectToMember = async () => {
    onClose()
    if (enquiry?.converted_member?.id) {
      navigate(`/members/${enquiry.converted_member.id}`)
      return
    }

    try {
      const searchTerm = enquiry?.email || enquiry?.name || enquiry?.phone
      const res = await fetchMembers({ search: searchTerm, limit: 10 })
      if (res?.members && res.members.length > 0) {
        const exactMatch = res.members.find(
          (m) =>
            (enquiry?.email && m.email?.toLowerCase().trim() === enquiry.email.toLowerCase().trim()) ||
            (enquiry?.name && m.full_name?.toLowerCase().trim() === enquiry.name.toLowerCase().trim())
        )
        const targetMember = exactMatch || res.members[0]
        navigate(`/members/${targetMember.id}`)
        return
      }
    } catch (err) {
      console.warn('[EnquiryDetailsModal] Error finding member profile:', err)
    }

    navigate('/members')
  }

  useEffect(() => {
    if (enquiry) {
      setStatus(enquiry.status || 'new')
      setNotes(enquiry.notes || '')
    }
  }, [enquiry, isOpen])

  if (!enquiry) return null

  const handleStatusChange = async (e) => {
    const newStatus = e.target.value
    setStatus(newStatus)
    setSavingStatus(true)

    try {
      await updateEnquiryStatus(enquiry.id, newStatus)
      toast.success('Lead Pipeline Updated', `Status changed to ${ENQUIRY_STATUS_CONFIG[newStatus]?.label || newStatus}.`)
      if (onStatusChange) onStatusChange()
    } catch (err) {
      console.error('[EnquiryDetailsModal] Update status error:', err)
      toast.error('Update Error', 'Could not update lead status.')
    } finally {
      setSavingStatus(false)
    }
  }

  const handleSaveNotes = async () => {
    setSavingNotes(true)
    try {
      await updateEnquiryNotes(enquiry.id, notes)
      toast.success('Internal Notes Saved', 'Private staff notes updated successfully.')
      if (onStatusChange) onStatusChange()
    } catch (err) {
      console.error('[EnquiryDetailsModal] Save notes error:', err)
      toast.error('Save Error', 'Could not save internal notes.')
    } finally {
      setSavingNotes(false)
    }
  }

  const currentStatusConfig = ENQUIRY_STATUS_CONFIG[status] || ENQUIRY_STATUS_CONFIG.new
  const planName = enquiry.membership_plans?.name || 'General Membership Inquiry'
  const { cleanMsg, branch, goal } = parseMessageFields(enquiry.message)

  const initials = enquiry.name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'LE'

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Enquiry details"
      description={`Received on ${formatDate(enquiry.created_at)}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4 pt-1">
        {/* PROSPECT CONTACT HEADER CARD */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-primary/30 bg-gradient-to-r from-card via-card to-primary/10 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 border border-primary/30 text-primary font-extrabold text-base shrink-0 shadow-xs">
              {initials}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-foreground">{enquiry.name}</h3>
              <p className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                <Phone className="w-3.5 h-3.5 text-emerald-400" /> {enquiry.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold ${currentStatusConfig.bgClass}`}>
              {currentStatusConfig.label}
            </span>
          </div>
        </div>

        {/* QUICK CONTACT ACTION BAR */}
        <div className="flex items-center gap-2 p-2 rounded-xl bg-muted/20 border border-border/40">
          <a
            href={`tel:${enquiry.phone}`}
            className="flex-1 text-xs font-bold gap-1.5 min-h-11 flex-col sm:flex-row flex items-center justify-center rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-all shadow-xs"
          >
            <PhoneCall className="w-3.5 h-3.5" /> Call
          </a>

          <a
            href={`https://wa.me/${enquiry.phone.replace(/[^0-9]/g, '')}`}
            target="_blank"
            rel="noreferrer"
            className="flex-1 text-xs font-bold gap-1.5 min-h-11 flex-col sm:flex-row flex items-center justify-center rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-all shadow-xs"
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
          </a>

          {enquiry.email && (
            <a
              href={`mailto:${enquiry.email}`}
              className="flex-1 text-xs font-bold gap-1.5 min-h-11 flex-col sm:flex-row flex items-center justify-center rounded-lg bg-sky-700 hover:bg-sky-800 text-white transition-all shadow-xs"
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </a>
          )}
        </div>

        {/* RICH LEAD DETAILS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* EMAIL */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border/50 bg-card/80 text-xs">
            <Mail className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase">Email Address</span>
              <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{enquiry.email || 'Not provided'}</span>
            </div>
          </div>

          {/* PREFERRED CHANNEL */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border/50 bg-card/80 text-xs">
            <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase">Preferred Channel</span>
              <span className="font-semibold text-foreground capitalize">{enquiry.phone} ({enquiry.preferred_contact_method || 'phone'})</span>
            </div>
          </div>

          {/* INTERESTED PACKAGE */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border/50 bg-card/80 text-xs">
            <CreditCard className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase">Interested Package</span>
              <span className="font-bold text-primary">{planName}</span>
            </div>
          </div>

          {/* SUBMISSION TIMESTAMP */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border/50 bg-card/80 text-xs">
            <Calendar className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase">Submission Date</span>
              <span className="font-semibold text-foreground font-mono">{formatDate(enquiry.created_at)}</span>
            </div>
          </div>

          {/* EXTRACTED FITNESS GOAL (IF PRESENT) */}
          {goal && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs col-span-1 sm:col-span-2">
              <Target className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[10px] text-emerald-300 font-extrabold uppercase tracking-wider">Prospect Fitness Goal</span>
                <span className="font-bold text-foreground">{goal}</span>
              </div>
            </div>
          )}

          {/* EXTRACTED PREFERRED BRANCH (IF PRESENT) */}
          {branch && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs col-span-1 sm:col-span-2">
              <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[10px] text-sky-300 font-extrabold uppercase tracking-wider">Preferred Gym Branch / Location</span>
                <span className="font-bold text-foreground">{branch}</span>
              </div>
            </div>
          )}
        </div>

        {/* PROSPECT INQUIRY MESSAGE BOX */}
        {cleanMsg && (
          <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/10 space-y-1.5">
            <span className="text-[10px] font-extrabold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> Prospect Inquiry Message
            </span>
            <p className="text-xs text-foreground leading-relaxed italic">"{cleanMsg}"</p>
          </div>
        )}

        {/* PIPELINE STATUS SELECTOR */}
        <div className="p-3.5 rounded-xl border border-border/60 bg-card space-y-2">
          <label className="text-xs font-bold text-foreground">Update Lead Status Pipeline</label>
          <Select value={status} onChange={handleStatusChange} disabled={savingStatus} className="text-xs h-9">
            <option value="new">New Lead</option>
            <option value="contacted">Contacted</option>
            <option value="followup">Follow-up Pending</option>
            <option value="converted">Converted to Member</option>
            <option value="closed">Closed / Disqualified</option>
          </Select>
        </div>

        {/* INTERNAL STAFF NOTES DRAWER */}
        <div className="p-3.5 rounded-xl border border-border/60 bg-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">Private Staff Follow-Up Notes</span>
            <span className="text-[10px] text-muted-foreground">Staff only</span>
          </div>

          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Log conversation history, follow-up dates, or member preferences..."
            rows={3}
            className="text-xs resize-none"
          />

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={handleSaveNotes}
              disabled={savingNotes}
              className="text-xs font-bold gap-1.5 h-8 bg-secondary hover:bg-secondary/80"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
            </Button>
          </div>
        </div>

        {/* FOOTER CONVERT OR REDIRECT ACTION */}
        <div className="flex items-center justify-between pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-9">
            Close
          </Button>

          {enquiry.status === 'converted' ? (
            <Button
              size="sm"
              onClick={handleRedirectToMember}
              className="text-xs font-extrabold gap-1.5 h-9 bg-emerald-700 hover:bg-emerald-800 text-white shadow-md"
            >
              <UserCheck className="w-4 h-4" />
              <span>View Member Profile</span>
            </Button>
          ) : (
            onConvertToMember && (
              <Button
                size="sm"
                onClick={() => {
                  onClose()
                  onConvertToMember(enquiry)
                }}
                className="text-xs font-extrabold gap-1.5 h-9 bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>Convert Lead to Member</span>
              </Button>
            )
          )}
        </div>
      </div>
    </Dialog>
  )
}
