import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import {
  searchMembersForCheckin,
  validateMemberCheckIn,
  checkInMember,
  checkOutMember
} from '@/services/attendanceService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  Search,
  CalendarCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  LogOut,
  User,
  PlusCircle,
  RefreshCw,
  Zap
} from 'lucide-react'

export function QuickCheckInModal({
  isOpen,
  onClose,
  onSuccess,
  onOpenAssignMembership,
  onOpenRenewMembership
}) {
  const { toast } = useToast()

  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  const [selectedMember, setSelectedMember] = useState(null)
  const [memberPhotoUrl, setMemberPhotoUrl] = useState(null)
  const [validationState, setValidationState] = useState(null)
  const [validating, setValidating] = useState(false)

  const [accessMethod, setAccessMethod] = useState('manual')
  const [loading, setLoading] = useState(false)
  const [successInfo, setSuccessInfo] = useState(null)

  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('')
      setSearchResults([])
      setSelectedMember(null)
      setMemberPhotoUrl(null)
      setValidationState(null)
      setSuccessInfo(null)
      setAccessMethod('manual')
    }
  }, [isOpen])

  // Real Supabase search by Name, Member Code, or Phone
  useEffect(() => {
    let active = true

    async function doSearch() {
      if (searchTerm.trim().length < 2) {
        setSearchResults([])
        return
      }

      setSearching(true)
      try {
        const results = await searchMembersForCheckin(searchTerm)
        if (active) setSearchResults(results)
      } catch (err) {
        console.error('[QuickCheckInModal] Search error:', err)
      } finally {
        if (active) setSearching(false)
      }
    }

    const timer = setTimeout(doSearch, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchTerm])

  // When a member is selected, run Phase 1 business validation & fetch photo
  const handleSelectMember = async (member) => {
    setSelectedMember(member)
    setValidating(true)
    setSuccessInfo(null)

    try {
      if (member.photo_path) {
        const url = await getMemberPhotoSignedUrl(member.photo_path)
        setMemberPhotoUrl(url)
      } else {
        setMemberPhotoUrl(null)
      }

      const res = await validateMemberCheckIn(member.id)
      setValidationState(res)
    } catch (err) {
      console.error('[QuickCheckInModal] Validation error:', err)
      setValidationState({
        valid: false,
        code: 'VALIDATION_ERROR',
        message: 'Could not complete member check-in validation.'
      })
    } finally {
      setValidating(false)
    }
  }

  // Handle Check-In Action
  const handleCheckIn = async () => {
    if (!selectedMember) return
    setLoading(true)

    try {
      const record = await checkInMember(selectedMember.id, accessMethod)

      const timeStr = new Date(record.check_in_time).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })

      setSuccessInfo({
        memberName: selectedMember.full_name,
        time: timeStr,
        action: 'check_in'
      })

      toast.success('Check-In Successful!', `${selectedMember.full_name} checked in at ${timeStr}.`)
      if (onSuccess) onSuccess()

      // Auto-revalidate after check-in
      const reVal = await validateMemberCheckIn(selectedMember.id)
      setValidationState(reVal)
    } catch (err) {
      console.error('[QuickCheckInModal] Check-in error:', err)
      toast.error('Check-in Blocked', err.message || 'Validation failed.')
    } finally {
      setLoading(false)
    }
  }

  // Handle Check-Out Action directly from modal
  const handleCheckOut = async (logId) => {
    if (!logId) return
    setLoading(true)

    try {
      const record = await checkOutMember(logId)

      const timeStr = new Date(record.check_out_time).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })

      setSuccessInfo({
        memberName: selectedMember.full_name,
        time: timeStr,
        action: 'check_out'
      })

      toast.success('Member Checked Out', `${selectedMember.full_name} checked out at ${timeStr}.`)
      if (onSuccess) onSuccess()

      // Re-validate to update state
      const reVal = await validateMemberCheckIn(selectedMember.id)
      setValidationState(reVal)
    } catch (err) {
      console.error('[QuickCheckInModal] Check-out error:', err)
      toast.error('Check-out Error', err.message || 'Could not record check-out.')
    } finally {
      setLoading(false)
    }
  }

  const formatTimeOnly = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Reception Desk Fast Check-in"
      description="Search active gym member by name, phone, or GYM code to record entry."
    >
      <div className="space-y-4 pt-1">

        {/* SUCCESS BANNER */}
        {successInfo && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="text-xs font-bold text-emerald-300">
                  {successInfo.action === 'check_in' ? 'Check-In Successful' : 'Check-Out Successful'}
                </p>
                <p className="text-[11px] text-emerald-400/90 font-medium">
                  {successInfo.memberName} • {successInfo.action === 'check_in' ? 'Checked in' : 'Checked out'} at {successInfo.time}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedMember(null)
                setSuccessInfo(null)
                setSearchTerm('')
              }}
              className="text-[10px] h-7 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20"
            >
              Next Member
            </Button>
          </div>
        )}

        {/* SEARCH INPUT */}
        {!selectedMember && (
          <div className="relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              aria-label="Search by member name, phone or code" placeholder="Name, phone or code"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-11 text-sm font-medium"
              autoFocus
            />
            {searching && (
              <span className="absolute right-3 top-3.5 text-xs text-muted-foreground animate-pulse">
                Searching Supabase...
              </span>
            )}
          </div>
        )}

        {/* SEARCH RESULTS LIST */}
        {searchResults.length > 0 && !selectedMember && (
          <div className="max-h-60 overflow-y-auto rounded-xl border border-border bg-card p-1 space-y-1">
            {searchResults.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMember(m)}
                className="flex items-center justify-between w-full p-2.5 rounded-lg hover:bg-accent text-left transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-xs shrink-0 overflow-hidden border border-primary/30">
                    {m.full_name?.charAt(0) || 'M'}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {m.full_name}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {m.member_code} • {m.phone}
                    </span>
                  </div>
                </div>

                <Badge
                  variant={m.status === 'active' ? 'emerald' : 'amber'}
                  className="text-[10px] capitalize shrink-0"
                >
                  {m.status}
                </Badge>
              </button>
            ))}
          </div>
        )}

        {/* SELECTED MEMBER CARD & VALIDATION RESULT */}
        {selectedMember && (
          <div className="p-4 rounded-xl border border-border bg-card/90 space-y-4 shadow-sm">

            {/* MEMBER HEADER */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 rounded-2xl bg-primary/20 text-primary font-bold text-lg flex items-center justify-center border border-primary/30 shrink-0 overflow-hidden">
                  {memberPhotoUrl ? (
                    <img src={memberPhotoUrl} alt={selectedMember.full_name} className="h-full w-full object-cover" />
                  ) : (
                    <span>{selectedMember.full_name?.charAt(0) || 'M'}</span>
                  )}
                </div>
                <div className="flex flex-col">
                  <h4 className="text-sm font-bold text-foreground">{selectedMember.full_name}</h4>
                  <p className="text-xs text-muted-foreground font-mono">
                    {selectedMember.member_code} • {selectedMember.phone}
                  </p>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedMember(null)
                  setValidationState(null)
                }}
                className="text-xs h-7 text-muted-foreground hover:text-foreground"
              >
                Change Member
              </Button>
            </div>

            {/* VALIDATION STATUS BANNER & PLAN DETAILS */}
            {validating ? (
              <div className="py-4 text-center text-xs text-muted-foreground animate-pulse">
                Validating membership & check-in eligibility...
              </div>
            ) : validationState && (
              <div className="space-y-3">

                {/* VALIDATION BADGES */}
                {validationState.valid ? (
                  <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <span className="font-bold block">Membership Active</span>
                        <span className="text-[11px] text-emerald-400/90">Check-In Allowed</span>
                      </div>
                    </div>
                    {validationState.membership && (
                      <div className="text-right font-mono text-[11px]">
                        <span className="block text-foreground font-semibold">
                          {validationState.membership.membership_plans?.name || 'Subscription Plan'}
                        </span>
                        <span className="text-emerald-400">
                          Active until {formatDate(validationState.membership.end_date)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                    validationState.code === 'ALREADY_CHECKED_IN'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : validationState.code === 'MEMBERSHIP_EXPIRED'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  }`}>
                    {validationState.code === 'ALREADY_CHECKED_IN' ? (
                      <Zap className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : validationState.code === 'MEMBERSHIP_EXPIRED' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}

                    <div className="flex-1">
                      <span className="font-bold block">
                        {validationState.code === 'ALREADY_CHECKED_IN' ? 'Already Checked In' :
                         validationState.code === 'MEMBERSHIP_EXPIRED' ? 'Membership Expired' :
                         validationState.code === 'NO_MEMBERSHIP' ? 'No Active Membership' :
                         validationState.code === 'MEMBER_INACTIVE' ? 'Check-In Not Allowed' :
                         'Check-In Restricted'}
                      </span>
                      <p className="text-[11px] opacity-90 mt-0.5">{validationState.message}</p>
                    </div>
                  </div>
                )}

                {validationState.valid && validationState.unpaidWarning && (
                  <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      An instalment is due or overdue
                      {typeof validationState.unpaidWarning === 'number' ? ` (${formatCurrency(validationState.unpaidWarning)})` : ''}.
                      Check-in is still allowed.
                    </span>
                  </div>
                )}

                {/* ACCESS METHOD SELECTOR */}
                {validationState.valid && (
                  <div className="space-y-1 pt-1">
                    <label className="text-xs font-medium text-foreground">Access Gate / Method</label>
                    <Select value={accessMethod} onChange={(e) => setAccessMethod(e.target.value)}>
                      <option value="manual">Manual Desk Check-in</option>
                      <option value="qr">QR Code Scanner</option>
                      <option value="rfid">RFID Card Gate</option>
                      <option value="biometric">Biometric Fingerprint</option>
                    </Select>
                  </div>
                )}

                {/* ACTION BUTTONS BASED ON VALIDATION STATE */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                  
                  {/* ALREADY CHECKED IN → SHOW CHECK OUT */}
                  {validationState.code === 'ALREADY_CHECKED_IN' && validationState.activeSession && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleCheckOut(validationState.activeSession.id)}
                      isLoading={loading}
                      className="gap-1.5 text-xs text-amber-300 hover:bg-amber-500/20 shadow-md"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Check Out Member</span>
                    </Button>
                  )}

                  {/* EXPIRED → SHOW RENEW MEMBERSHIP */}
                  {validationState.code === 'MEMBERSHIP_EXPIRED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose()
                        if (onOpenRenewMembership) onOpenRenewMembership(selectedMember)
                      }}
                      className="gap-1.5 text-xs border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Renew Membership</span>
                    </Button>
                  )}

                  {/* NO MEMBERSHIP → SHOW ASSIGN MEMBERSHIP */}
                  {validationState.code === 'NO_MEMBERSHIP' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose()
                        if (onOpenAssignMembership) onOpenAssignMembership(selectedMember)
                      }}
                      className="gap-1.5 text-xs border-primary/40 text-primary hover:bg-primary/10"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Assign Membership</span>
                    </Button>
                  )}

                  {/* VALID → SHOW CONFIRM CHECK IN */}
                  {validationState.valid && (
                    <Button
                      size="sm"
                      onClick={handleCheckIn}
                      isLoading={loading}
                      disabled={loading}
                      className="gap-1.5 shadow-md px-5 text-xs"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      <span>Confirm Check-in</span>
                    </Button>
                  )}
                </div>

              </div>
            )}

          </div>
        )}

        {!selectedMember && (
          <div className="flex justify-end pt-3 border-t border-border/40">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  )
}
