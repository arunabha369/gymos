import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog } from '@/components/ui/dialog'
import { useToast } from '@/hooks/useToast'
import { QRCodeSVG } from 'qrcode.react'
import {
  fetchMemberById,
  getOrGenerateMemberQrToken,
  regenerateMemberQrToken
} from '@/services/memberService'
import { fetchGymSettings } from '@/services/settingsService'
import { recordCheckIn, calculateAverageSessionDuration } from '@/services/attendanceService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { fetchMemberTrainerHistory, formatTimeAmPm } from '@/services/trainerService'
import { formatDate, formatCurrency } from '@/lib/utils'

// Modals
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { AssignMembershipModal } from '@/components/admin/memberships/AssignMembershipModal'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { ReceiptModal } from '@/components/admin/payments/ReceiptModal'
import { MemberDocumentsSection } from '@/components/admin/members/MemberDocumentsSection'

import {
  ChevronLeft,
  User,
  Phone,
  Mail,
  MessageCircle,
  Calendar,
  Shield,
  CreditCard,
  Receipt,
  FileText,
  Clock,
  Edit,
  Plus,
  RefreshCw,
  UserCheck,
  AlertTriangle,
  Loader2,
  Activity,
  Dumbbell,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  ShieldAlert,
  QrCode,
  Download,
  Printer,
  AlertCircle,
  History,
  Eye,
  ChevronDown
} from 'lucide-react'
import { businessDate, GYM_TIME_ZONE } from '@/lib/businessDate'
import { gymPeriod } from '@/lib/reporting'
import { useAuth } from '@/hooks/useAuth'
import { canSeeMoney } from '@/lib/access'
import { memberContracts, memberContactHistory } from '@/services/financeService'
import { MemberTimeline } from '@/components/admin/members/MemberTimeline'
import { isCashIn } from '@/lib/money'

function formatVal(val) {
  if (!val || val === '' || val === 'undefined' || val === 'null') {
    return <span className="text-muted-foreground/60 italic font-normal">Not provided</span>
  }
  return val
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  const dateFormatted = d.toLocaleDateString('en-GB', {
    timeZone: GYM_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
  const timeFormatted = d.toLocaleTimeString('en-US', {
    timeZone: GYM_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
  return `${dateFormatted} at ${timeFormatted}`
}

export function MemberDetails() {
  const { memberId } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()

  const { profile, isDemo } = useAuth()
  const [loading, setLoading] = useState(true)
  const [member, setMember] = useState(null)
  const [error, setError] = useState(null)
  const [signedPhotoUrl, setSignedPhotoUrl] = useState(null)
  const [qrToken, setQrToken] = useState(null)

  const [trainerHistory, setTrainerHistory] = useState({
    currentTrainer: null,
    previousTrainers: [],
    upcomingSessions: [],
    completedSessions: [],
    cancelledSessions: []
  })

  useEffect(() => {
    async function loadGymInfo() {
      try {
        const settings = await fetchGymSettings()
        if (settings) setGymSettings(settings)
      } catch (err) {
        console.warn('[MemberDetails] Error loading gym settings:', err)
      }
    }
    loadGymInfo()
  }, [])

  useEffect(() => {
    async function loadTrainerHistory() {
      if (memberId) {
        const res = await fetchMemberTrainerHistory(memberId)
        setTrainerHistory(res)
      }
    }
    loadTrainerHistory()
  }, [memberId])

  function normalizePhoneForWhatsApp(phone) {
    if (!phone) return null
    let cleaned = phone.replace(/\D/g, '')
    if (!cleaned) return null
    if (cleaned.length === 10) return `91${cleaned}`
    if (cleaned.length === 11 && cleaned.startsWith('0')) return `91${cleaned.substring(1)}`
    return cleaned
  }

  const handleOpenWhatsApp = () => {
    if (!member?.phone) {
      toast.error('No Phone Number', 'This member does not have a registered phone number.')
      return
    }
    const normalized = normalizePhoneForWhatsApp(member.phone)
    if (!normalized) {
      toast.error('Invalid Phone', 'The phone number format is invalid.')
      return
    }
    const gymName = gymSettings?.name || 'Your gym'
    const text = encodeURIComponent(`Hi ${member.full_name}, this is ${gymName}.`)
    window.open(`https://wa.me/${normalized}?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  const handleOpenEmail = () => {
    if (!member?.email) {
      toast.error('No Email Address', 'This member does not have a registered email address.')
      return
    }
    const gymName = gymSettings?.name || 'Your gym'
    const subject = encodeURIComponent(`Regarding Your Gym Membership - ${gymName}`)
    const body = encodeURIComponent(`Hi ${member.full_name},\n\n`)
    window.location.href = `mailto:${member.email}?subject=${subject}&body=${body}`
  }

  // Modal States
  const [gymSettings, setGymSettings] = useState(null)
  const [selectedMembershipForPayment, setSelectedMembershipForPayment] = useState(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isAssignOpen, setIsAssignOpen] = useState(false)
  const [isRenewOpen, setIsRenewOpen] = useState(false)
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false)
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [isRegenerateQrConfirmOpen, setIsRegenerateQrConfirmOpen] = useState(false)
  const [regeneratingQr, setRegeneratingQr] = useState(false)
  const [showAllContracts, setShowAllContracts] = useState(false)
  const [visitLimit, setVisitLimit] = useState(5)
  useEffect(() => { setVisitLimit(5) }, [memberId])
  // Balances per membership as the database counts them (null = could not load)
  const [contractTotals, setContractTotals] = useState({})
  const [contactHistory, setContactHistory] = useState([])
  const [contactHistoryError, setContactHistoryError] = useState(null)
  const [totalsError, setTotalsError] = useState(null)

  const loadMemberData = useCallback(async ({ background = false } = {}) => {
    if (!memberId) return
    if (!background) setLoading(true)
    setError(null)

    try {
      const data = await fetchMemberById(memberId)
      if (!data) {
        setError('Member record not found.')
        setMember(null)
      } else {
        setMember(data)
        if (canSeeMoney(profile?.role)) {
          memberContactHistory(data.id)
            .then((rows) => { setContactHistory(Array.isArray(rows) ? rows : []); setContactHistoryError(null) })
            .catch((e) => {
              console.error('[MemberDetails] contact history:', e)
              setContactHistory([])
              setContactHistoryError(e.message || 'failed')
            })
          memberContracts(data.id)
            .then((rows) => {
              const map = {}
              ;(rows || []).forEach((c) => { map[c.membership_id] = c })
              setContractTotals(map)
              setTotalsError(null)
            })
            .catch((e) => {
              console.error('[MemberDetails] balances:', e)
              setContractTotals({})
              setTotalsError('Balances could not be loaded. Amounts below may be incomplete.')
            })
        }
        // Ensure valid QR Token
        const token = await getOrGenerateMemberQrToken(data)
        setQrToken(token)

        // Load signed photo URL if photo exists
        if (data.photo_path) {
          const photoUrl = await getMemberPhotoSignedUrl(data.photo_path)
          setSignedPhotoUrl(photoUrl)
        } else {
          setSignedPhotoUrl(null)
        }
      }
    } catch (err) {
      console.error('[MemberDetails] Error loading member:', err)
      setError('Could not load member profile details.')
    } finally {
      setLoading(false)
    }
  }, [memberId, profile?.role])

  useEffect(() => {
    loadMemberData()
  }, [loadMemberData])

  const handleQuickCheckIn = async () => {
    if (!member?.id) return
    setIsCheckingIn(true)

    try {
      await recordCheckIn(member.id, 'manual')
      toast.success('Check-in Recorded', `${member.full_name} checked in successfully.`)
      loadMemberData()
    } catch (err) {
      console.error('[MemberDetails] Check-in error:', err)
      toast.error('Check-in Blocked', err.message || 'Unable to record attendance.')
    } finally {
      setIsCheckingIn(false)
    }
  }

  const digitalPassRef = useRef(null)

  // Handle Client-side Digital Pass Download as High-Res PNG Image
  const handleDownloadQr = async () => {
    if (!digitalPassRef.current) return
    try {
      const passElement = digitalPassRef.current
      if (!passElement) {
        toast.error('Pass Error', 'Digital Pass element not found.')
        return
      }

      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(passElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#0f172a',
        logging: false,
        onclone: (clonedDoc) => {
          const passNode = clonedDoc.querySelector('[data-digital-pass]')
          if (passNode) {
            passNode.style.overflow = 'visible'
            const badgeEl = passNode.querySelector('[data-pass-badge]')
            if (badgeEl) {
              badgeEl.style.display = 'inline-flex'
              badgeEl.style.alignItems = 'center'
              badgeEl.style.justifyContent = 'center'
              badgeEl.style.height = '24px'
              badgeEl.style.padding = '0 12px'
              badgeEl.style.lineHeight = '24px'
              badgeEl.style.boxSizing = 'border-box'
              badgeEl.style.transform = 'translateY(1px)'
            }
          }
        }
      })

      const png = canvas.toDataURL('image/png', 1.0)
      const downloadLink = document.createElement('a')
      downloadLink.href = png
      downloadLink.download = `Digital-Pass-${member?.member_code || 'GYM'}.png`
      document.body.appendChild(downloadLink)
      downloadLink.click()
      document.body.removeChild(downloadLink)

      toast.success('Digital Pass Downloaded', `Digital Member Pass saved for ${member?.full_name}.`)
    } catch (err) {
      console.error('[MemberDetails] Download Digital Pass error:', err)
      toast.error('Download Error', 'Could not generate Digital Pass card image.')
    }
  }

  // Handle Printable Digital Member Pass Card
  const handlePrintQr = () => {
    try {
      const passElement = digitalPassRef.current
      if (!passElement) return

      const printWindow = window.open('', '_blank', 'width=520,height=720')
      const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(node => node.outerHTML)
        .join('\n')

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Digital Member Pass - ${member?.full_name}</title>
            ${styleTags}
            <style>
              @page {
                size: A4 portrait;
                margin: 10mm;
              }
              body {
                font-family: system-ui, -apple-system, sans-serif;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                margin: 0;
                background: #ffffff !important;
                color: #0f172a !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              .pass-container {
                width: 440px !important;
                max-width: 100% !important;
                border-radius: 20px !important;
                border: 2px solid #0d9488 !important;
                background: #0f172a !important;
                color: #ffffff !important;
                padding: 20px !important;
                box-shadow: none !important;
              }
            </style>
          </head>
          <body>
            <div class="pass-container">
              ${passElement.innerHTML}
            </div>
            <script>
              window.onload = function() {
                window.focus();
                window.print();
                setTimeout(function() { window.close(); }, 500);
              };
            </script>
          </body>
        </html>
      `)
      printWindow.document.close()
    } catch (err) {
      console.error('[MemberDetails] Print Pass error:', err)
      toast.error('Print Error', 'Could not open print window for Digital Pass.')
    }
  }

  // Handle QR Regeneration
  const handleConfirmRegenerateQr = async () => {
    if (!member?.id) return
    setRegeneratingQr(true)

    try {
      const res = await regenerateMemberQrToken(member.id)
      setQrToken(res.qr_token)
      toast.success('QR Code Regenerated!', 'Old QR token is now invalid. New digital pass is active.')
      setIsRegenerateQrConfirmOpen(false)
      loadMemberData()
    } catch (err) {
      console.error('[MemberDetails] Regenerate QR error:', err)
      toast.error('Regeneration Failed', err.message || 'Could not regenerate member QR code.')
    } finally {
      setRegeneratingQr(false)
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return <Badge variant="emerald">● Active Member</Badge>
      case 'inactive':
        return <Badge variant="muted">● Inactive</Badge>
      case 'suspended':
        return <Badge variant="amber">● Suspended</Badge>
      case 'expired':
        return <Badge variant="rose">● Expired</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  // ── STRICT LIFECYCLE EVALUATION FOR MEMBER CONTRACTS ─────────────────
  const todayStr = businessDate()
  const rawMemberships = Array.isArray(member?.memberships) ? member.memberships : []

  // Sort chronologically ascending to evaluate sequence transitions
  const sortedMembershipsAsc = [...rawMemberships].sort(
    (a, b) => new Date(a.start_date || a.created_at) - new Date(b.start_date || b.created_at)
  )

  const evaluatedMemberships = sortedMembershipsAsc.map((m, idx) => {
    const startDate = m.start_date
    const endDate = m.end_date
    const rawStatus = (m.status || '').toLowerCase()

    if (rawStatus === 'cancelled') {
      return { ...m, computedStatus: 'cancelled' }
    }

    const isFuture = startDate > todayStr
    const isPast = endDate < todayStr
    const isCurrentTerm = startDate <= todayStr && endDate >= todayStr

    const hasSubsequentStarted = sortedMembershipsAsc.slice(idx + 1).some(
      (next) => (next.status || '').toLowerCase() !== 'cancelled' && next.start_date <= todayStr
    )

    let computedStatus = 'active'
    if (isFuture) {
      computedStatus = 'scheduled'
    } else if (isCurrentTerm) {
      computedStatus = hasSubsequentStarted ? 'renewed' : 'active'
    } else if (isPast) {
      computedStatus = hasSubsequentStarted ? 'renewed' : 'expired'
    }

    return {
      ...m,
      computedStatus,
      status: computedStatus // Override status for rendering & prop passing!
    }
  })

  // Current Active Membership is STRICTLY a contract whose term covers today (start_date <= today AND end_date >= today AND status !== cancelled)
  const activeMembership = evaluatedMemberships.find(
    (m) => m.computedStatus === 'active' && m.start_date <= todayStr && m.end_date >= todayStr
  ) || evaluatedMemberships.find(
    (m) => m.start_date <= todayStr && m.computedStatus !== 'cancelled' && m.computedStatus !== 'scheduled'
  ) || null

  const daysRemaining = (activeMembership && activeMembership.end_date >= todayStr)
    ? Math.max(0, Math.ceil((new Date(activeMembership.end_date) - new Date(todayStr)) / (1000 * 60 * 60 * 24)))
    : (activeMembership ? 0 : null)

  // Calculate Attendance Stats
  const attendanceLogs = member?.attendance_logs || []
  const totalVisits = attendanceLogs.length
  const month = gymPeriod('month', todayStr)
  const start = Date.parse(month.start)
  const until = Date.parse(month.until)
  const visitsThisMonth = attendanceLogs.filter(log => {
    const at = Date.parse(log.check_in_time)
    return at >= start && at < until
  }).length
  const lastVisitLog = attendanceLogs[0]

  // Render Loading Skeleton
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/members" className="hover:text-foreground flex items-center gap-1">
            <ChevronLeft className="w-3.5 h-3.5" /> Back to Members
          </Link>
        </div>
        <div className="p-8 rounded-2xl border border-border bg-card/40 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground font-medium">Loading member profile from Supabase…</p>
        </div>
      </div>
    )
  }

  // Render Not Found / Error State
  if (error || !member) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/members" className="hover:text-foreground flex items-center gap-1">
            <ChevronLeft className="w-3.5 h-3.5" /> Back to Members Directory
          </Link>
        </div>

        <div className="flex flex-col items-center justify-center p-12 rounded-2xl border border-border bg-card text-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">Member Not Found</h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              {error || 'The requested member ID does not exist in your gym directory.'}
            </p>
          </div>
          <Button onClick={() => navigate('/members')} className="gap-1.5 text-xs">
            <ChevronLeft className="w-4 h-4" />
            <span>Return to Members Directory</span>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/members" className="hover:text-foreground flex items-center gap-1 transition-colors">
            <ChevronLeft className="w-3.5 h-3.5" /> Members Directory
          </Link>
          <span>/</span>
          <span className="font-semibold text-foreground">{member.full_name}</span>
        </div>
      </div>

      {/* Profile Header Hero Card */}
      <div className="p-4 sm:p-6 rounded-2xl border border-border bg-card shadow-sm space-y-6">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap min-w-0 max-w-full items-center gap-4">
            {/* Member Profile Avatar / Photo */}
            <div className="relative h-20 w-20 rounded-2xl bg-primary/20 text-primary font-bold text-2xl flex items-center justify-center border-2 border-primary/30 shrink-0 overflow-hidden shadow-inner">
              {signedPhotoUrl ? (
                <img src={signedPhotoUrl} alt={member.full_name} className="h-full w-full object-cover" />
              ) : (
                <span>{member.full_name?.charAt(0) || 'M'}</span>
              )}
            </div>

            <div className="space-y-2 min-w-0 flex-[1_1_14rem]">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-foreground">{member.full_name}</h1>
                {getStatusBadge(member.status)}
              </div>

              <div className="flex items-center gap-x-3 gap-y-2 text-xs text-muted-foreground flex-wrap">
                <span className="font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                  {member.member_code}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  {formatVal(member.phone)}
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                  {formatVal(member.email)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions Header Toolbar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full xl:w-auto pt-4 xl:pt-0 border-t xl:border-t-0 border-border/40">
            <Button
              size="sm"
              variant="outline"
              disabled={isDemo || !member.phone}
              onClick={handleOpenWhatsApp}
              className="gap-1.5 text-xs h-9 text-emerald-400 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              disabled={isDemo || !member.email}
              onClick={handleOpenEmail}
              className="gap-1.5 text-xs h-9 text-sky-400 border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsEditOpen(true)}
              className="gap-1.5 text-xs h-9"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit Member</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsRecordPaymentOpen(true)}
              className="gap-1.5 text-xs h-9 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Record Payment</span>
            </Button>

            <Button
              size="sm"
              onClick={handleQuickCheckIn}
              isLoading={isCheckingIn}
              className="gap-1.5 text-xs h-9 bg-primary hover:bg-primary/90"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Check In Now</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsAssignOpen(true)}
              className="gap-1.5 text-xs h-9"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assign Plan</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── TWO-COLUMN INFORMATION GRID ────────────────────────────────────────── */}
      <div className="member-panels grid grid-cols-1 xl:grid-cols-12 gap-6 [overflow-wrap:anywhere]">

        {/* ── LEFT COLUMN (PERSONAL DETAILS, MEMBER QR & DOCUMENTS) ────────────── */}
        <div className="xl:col-span-5 min-w-0 space-y-6">

          {/* Personal Information Card */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-primary" />
                Personal Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Full Name</span>
                <span className="font-semibold text-foreground">{formatVal(member.full_name)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Member ID Code</span>
                <span className="font-mono font-bold text-foreground">{formatVal(member.member_code)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Phone Number</span>
                <span className="font-semibold text-foreground">{formatVal(member.phone)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Emergency Contact</span>
                <span className="font-semibold text-foreground">{formatVal(member.emergency_contact)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Gender</span>
                <span className="font-semibold text-foreground capitalize">{formatVal(member.gender)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Date of Birth</span>
                <span className="font-semibold text-foreground">{member.dob ? formatDate(member.dob) : formatVal(null)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Enrollment Date</span>
                <span className="font-semibold text-foreground">{formatDate(member.joined_date)}</span>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block font-medium">Account Status</span>
                <span className="font-semibold text-foreground capitalize">{member.status}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-border/40 text-xs">
              <span className="text-[11px] text-muted-foreground block font-medium">Email Address</span>
              <span className="font-semibold text-foreground [overflow-wrap:anywhere] block">{formatVal(member.email)}</span>
            </div>
          </div>

          {/* ── MEMBER DIGITAL QR IDENTITY CARD ─────────────────────────────────── */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <QrCode className="w-4 h-4 text-primary" />
                Member Digital Pass (QR Identity)
              </h3>
              <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
                Secure Token
              </Badge>
            </div>

            {/* DIGITAL PASS CARD CONTAINER (CAPTURE & PRINT TARGET) */}
            <div
              ref={digitalPassRef}
              data-digital-pass="true"
              className="flex flex-col items-center justify-center p-5 dark-surface bg-slate-900 rounded-2xl border border-teal-500/40 text-center gap-3.5 shadow-xl text-slate-100 w-full min-w-0"
              style={{ boxSizing: 'border-box' }}
            >
              {/* Gym Branding Header */}
              <div className="w-full border-b border-slate-800 pb-3 flex flex-wrap gap-2 items-center justify-between">
                <div className="text-left space-y-1">
                  <span className="text-xs font-extrabold tracking-widest uppercase text-teal-400 block pb-0.5 leading-normal">
                    {gymSettings?.name || 'Gym Organization'}
                  </span>
                  <p className="text-[10px] text-slate-400 leading-normal pb-0.5">
                    {gymSettings?.phone || 'Facility Entry Pass'} {gymSettings?.address ? `• ${gymSettings.address}` : ''}
                  </p>
                </div>
                <span
                  data-pass-badge="true"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '24px',
                    padding: '0 12px',
                    lineHeight: '24px',
                    fontSize: '9px',
                    fontFamily: 'system-ui, -apple-system, sans-serif',
                    fontWeight: '800',
                    letterSpacing: '0.08em',
                    color: '#5eead4',
                    backgroundColor: 'rgba(20, 184, 166, 0.15)',
                    border: '1px solid rgba(20, 184, 166, 0.4)',
                    borderRadius: '9999px',
                    boxSizing: 'border-box',
                    whiteSpace: 'nowrap'
                  }}
                >
                  DIGITAL PASS
                </span>
              </div>

              {/* Member Photo / Info inside Pass */}
              <div className="flex items-center gap-3.5 w-full bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 text-left">
                <div className="h-12 w-12 rounded-xl bg-teal-500/20 text-teal-300 font-extrabold text-sm flex items-center justify-center border border-teal-500/40 shrink-0 overflow-hidden shadow-sm">
                  {signedPhotoUrl ? (
                    <img src={signedPhotoUrl} alt={member.full_name} className="h-full w-full object-cover" />
                  ) : (
                    <span>{member.full_name?.charAt(0) || 'M'}</span>
                  )}
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <h4 className="text-base font-extrabold text-white leading-snug pb-1 break-words">
                    {member.full_name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 pb-0.5">
                    <span className="text-xs font-mono font-bold text-teal-400 leading-normal">{member.member_code}</span>
                    <span className="text-[11px] text-slate-300 font-medium leading-normal">• {member.phone}</span>
                  </div>
                </div>
              </div>

              {/* High-Visibility Enlarged QR SVG for Instant Reception Desk Scanning */}
              <div className="p-4 bg-white rounded-2xl shadow-xl border border-slate-200 flex items-center justify-center my-1">
                <QRCodeSVG
                  id="member-qr-svg"
                  value={`gymos://checkin/${qrToken || member.qr_token || member.id}`}
                  size={240}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div className="space-y-1 text-center w-full px-2">
                <p className="text-[10px] font-mono text-slate-400 break-all leading-normal pb-0.5 max-w-[280px] mx-auto">
                  Token: {qrToken || member.qr_token || 'gymos-qr-token'}
                </p>
                <p className="text-[11px] text-slate-300 font-medium leading-normal pb-0.5">
                  Scan at gym reception for quick check-in
                </p>
              </div>
            </div>

            {/* QR Actions: Download, Print, Regenerate */}
            <div className="pass-controls flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadQr}
                  className="gap-1.5 text-xs h-8 border-primary/40 text-primary hover:bg-primary/10"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Pass</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePrintQr}
                  className="gap-1.5 text-xs h-8 border-primary/40 text-primary hover:bg-primary/10"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Pass</span>
                </Button>
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsRegenerateQrConfirmOpen(true)}
                className="gap-1 text-[11px] h-8 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </Button>
            </div>
          </div>

          {/* Member Documents Vault Card */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-3 shadow-sm">
            <MemberDocumentsSection
              memberId={member.id}
              initialDocuments={member.member_documents || []}
            />
          </div>

        </div>

        {/* ── RIGHT COLUMN (SUBSCRIPTIONS, PAYMENTS, ATTENDANCE & SESSIONS) ────── */}
        <div className="xl:col-span-7 min-w-0 space-y-6">

          {/* Current Membership Contract Card */}
          <div className="p-5 rounded-2xl border border-border bg-gradient-to-br from-card via-card to-card/80 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                Current Membership Contract
              </h3>
              {daysRemaining !== null && (
                <Badge variant={daysRemaining > 7 ? 'emerald' : daysRemaining > 0 ? 'amber' : 'rose'} className="text-[10px]">
                  {daysRemaining > 0 ? `${daysRemaining} days remaining` : 'Subscription Expired'}
                </Badge>
              )}
            </div>

            {totalsError && (
              <p className="text-[11px] text-amber-400 mb-2">{totalsError}</p>
            )}
            {activeMembership ? (
              <div className="space-y-3">
                {(() => {
                  const ct = contractTotals[activeMembership.id]
                  const activeContractPrice = ct ? Number(ct.agreed_total) : Number(activeMembership.price_paid || 0)
                  const activePaidTotal = ct
                    ? Number(ct.received)
                    : (member?.payments || [])
                      .filter((p) => p.membership_id === activeMembership.id && isCashIn(p.status))
                      .reduce((sum, p) => sum + Number(p.amount || 0), 0)

                  const activeDueAmount = ct ? Math.max(0, Number(ct.outstanding)) : Math.max(0, activeContractPrice - activePaidTotal)
                  const isPaidInFull = activeDueAmount === 0 && activeContractPrice > 0

                  return (
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-lg font-bold text-foreground">
                          {activeMembership.membership_plans?.name || 'Standard Membership'}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          Contract Period: {formatDate(activeMembership.start_date)} → {formatDate(activeMembership.end_date)}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-lg font-bold text-primary block">
                          {formatCurrency(activeContractPrice)}
                        </span>
                        {isPaidInFull ? (
                          <Badge variant="emerald" className="text-[10px]">Paid in full</Badge>
                        ) : activeDueAmount > 0 ? (
                          <span className="text-[11px] font-semibold text-amber-400">
                            {formatCurrency(activeDueAmount)} left to pay
                          </span>
                        ) : null}
                      </div>
                    </div>
                  )
                })()}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border/40">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRenewOpen(true)}
                    className="text-xs h-8 gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Renew Contract</span>
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => setIsRecordPaymentOpen(true)}
                    className="text-xs h-8 gap-1.5 shadow-sm"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Record Payment</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-border text-center space-y-3">
                <p className="text-xs text-muted-foreground">No active membership plan currently assigned to this member.</p>
                <Button size="sm" onClick={() => setIsAssignOpen(true)} className="text-xs gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign Membership Plan</span>
                </Button>
              </div>
            )}
          </div>

          {/* Historical Membership Contracts Audit Log */}
          {(() => {
            const contractList = (() => {
              if (!member) return []
              const map = new Map()
              const payments = member.payments || []

              // 1. Add all evaluated contracts (which have dynamic computedStatus: 'scheduled', 'active', 'renewed', 'expired')
              evaluatedMemberships.forEach((m) => {
                if (!m.start_date || !m.end_date) return
                // Group payments strictly by membership_id
                const contractPayments = payments.filter((p) => p.membership_id === m.id)
                const ct = contractTotals[m.id]
                const pricePaid = ct ? Number(ct.agreed_total) : Number(m.price_paid || 0)
                const totalPaid = ct
                  ? Number(ct.received)
                  : contractPayments.filter((p) => isCashIn(p.status)).reduce((sum, p) => sum + Number(p.amount || 0), 0)

                map.set(m.id, {
                  id: m.id,
                  plan_name: m.membership_plans?.name || 'Membership Plan',
                  start_date: m.start_date,
                  end_date: m.end_date,
                  price_paid: pricePaid,
                  calculated_total_paid: totalPaid,
                  status: m.computedStatus || m.status || 'active',
                  created_at: m.created_at,
                  type: m.computedStatus === 'renewed' ? 'Renewal' : 'Membership',
                  payments: contractPayments
                })
              })

              // 2. Fallback for orphan payments without matching membership entry in map
              payments.forEach((p) => {
                if (p.membership_id && !map.has(p.membership_id) && p.memberships) {
                  const m = p.memberships
                  map.set(p.membership_id, {
                    id: p.membership_id,
                    plan_name: m.membership_plans?.name || 'Membership Plan',
                    start_date: m.start_date,
                    end_date: m.end_date,
                    price_paid: Number(m.price_paid || 0),
                    calculated_total_paid: isCashIn(p.status) ? Number(p.amount || 0) : 0,
                    status: 'active',
                    created_at: p.paid_at || p.created_at,
                    type: 'Membership',
                    payments: [p]
                  })
                }
              })

              // 3. Convert to array and sort chronologically descending (newest start_date at top)
              const list = Array.from(map.values())
              list.sort((a, b) => new Date(b.start_date) - new Date(a.start_date))
              return list
            })()

            return (
              <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-border/40 pb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                    <History className="w-4 h-4 text-emerald-400" />
                    Membership Contract History ({contractList.length} Total Contracts)
                  </h3>
                  <Badge variant="outline" className="text-[10px] font-mono font-semibold">
                    {contractList.length} Membership {contractList.length === 1 ? 'Subscription' : 'Subscriptions'}
                  </Badge>
                </div>

                {/* Member Outstanding Dues Breakdown Banner across all contracts */}
                {(() => {
                  const contractsWithDues = contractList.map((c) => {
                    const totalContract = Number(c.price_paid || 0)
                    const paid = Number(c.calculated_total_paid || 0)
                    const due = Math.max(0, totalContract - paid)
                    return { ...c, due }
                  }).filter((c) => c.due > 0)

                  const totalMemberDue = contractsWithDues.reduce((sum, c) => sum + c.due, 0)

                  if (contractsWithDues.length > 0) {
                    return (
                      <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs space-y-2">
                        <div className="flex items-center justify-between font-bold border-b border-amber-500/20 pb-2">
                          <span>Dues by plan</span>
                          <span className="font-mono text-xs font-extrabold text-amber-300">
                            {formatCurrency(totalMemberDue)} owed
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {contractsWithDues.map((c) => (
                            <div key={c.id} className="flex flex-wrap gap-2 items-center justify-between text-xs bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                              <span>
                                <strong>{c.plan_name}</strong> ({formatDate(c.start_date)} → {formatDate(c.end_date)}) — Contract Status: <strong className="uppercase font-mono">{c.status}</strong>
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-amber-300">Due: {formatCurrency(c.due)}</span>
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setSelectedMembershipForPayment(c)
                                    setIsRecordPaymentOpen(true)
                                  }}
                                  className="text-xs min-h-9 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold"
                                >
                                  Collect Dues
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  }
                  return null
                })()}

                {contractList.length > 0 ? (
                  <div className="space-y-3">
                    {/* SCALABLE CONTAINER: Scroll region and expandable toggle for long history */}
                    <div className="max-h-[620px] overflow-y-auto space-y-3 pr-1">
                      {(showAllContracts ? contractList : contractList.slice(0, 3)).map((contract, idx) => {
                        const isCurrent = idx === 0 && contract.status !== 'renewed' && contract.status !== 'expired'
                        const isRenewal = contract.type === 'Renewal' || idx > 0 || (contract.status || '').toLowerCase() === 'renewed'
                        const displayPrice = contract.calculated_total_paid > 0 ? contract.calculated_total_paid : contract.price_paid

                        const contractTotal = contract.price_paid || 0
                        const totalPaid = contract.calculated_total_paid || 0
                        const outstanding = Math.max(0, contractTotal - totalPaid)

                        const isPaidInFull = outstanding === 0 && contractTotal > 0
                        const isPartiallyPaid = totalPaid > 0 && outstanding > 0
                        const isUnpaid = totalPaid === 0 && contractTotal > 0

                        return (
                          <div
                            key={contract.id || idx}
                            className={`p-5 rounded-2xl border transition-all space-y-4 text-xs ${
                              isCurrent
                                ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-slate-900/80 shadow-md shadow-emerald-500/5'
                                : contract.status === 'scheduled'
                                ? 'border-sky-500/30 bg-sky-500/5 dark:bg-slate-900/60 shadow-md'
                                : 'border-border bg-muted/30 dark:border-slate-800 dark:bg-slate-950/50'
                            }`}
                          >
                            {/* Header Line: Plan Name, Dates, & Status Badges */}
                            <div className="flex items-center justify-between flex-wrap gap-3 border-b border-border dark:border-slate-800 pb-3.5">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <h4 className="font-black text-foreground text-base tracking-tight">
                                    {contract.plan_name}
                                  </h4>
                                  {contract.status === 'scheduled' ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-500/30 tracking-wider">
                                      SCHEDULED
                                    </span>
                                  ) : contract.status === 'active' ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 tracking-wider">
                                      ACTIVE
                                    </span>
                                  ) : contract.status === 'renewed' ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase bg-muted dark:bg-slate-800 text-muted-foreground dark:text-slate-300 border border-border dark:border-slate-700 tracking-wider">
                                      RENEWED
                                    </span>
                                  ) : contract.status === 'expired' ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 tracking-wider">
                                      EXPIRED
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase bg-muted dark:bg-slate-800 text-muted-foreground dark:text-slate-300 border border-border dark:border-slate-700">
                                      {contract.status?.toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground dark:text-slate-400 font-medium block">
                                  {formatDate(contract.start_date)} → {formatDate(contract.end_date)}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                {isPaidInFull ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shadow-sm">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>PAID IN FULL</span>
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border uppercase ${
                                      isPartiallyPaid 
                                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40' 
                                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                                    }`}>
                                      {isPartiallyPaid ? 'Partially Paid' : 'Unpaid'}
                                    </span>
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        setSelectedMembershipForPayment(contract)
                                        setIsRecordPaymentOpen(true)
                                      }}
                                      className="text-xs h-8 px-3 bg-primary hover:bg-primary/90 font-bold gap-1.5 shadow-sm"
                                    >
                                      <Receipt className="w-3.5 h-3.5" />
                                      <span>Collect Payment</span>
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Financial Values Grid: Contract Value, Paid, Outstanding */}
                            <div className="contract-totals grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-muted/50 dark:bg-slate-950/70 border border-border dark:border-slate-800 text-xs">
                              <div>
                                <span className="text-[10px] text-muted-foreground dark:text-slate-400 uppercase font-bold tracking-wider block mb-0.5">Contract Value</span>
                                <span className="font-extrabold text-foreground dark:text-white text-base font-mono">{formatCurrency(contractTotal)}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-muted-foreground dark:text-slate-400 uppercase font-bold tracking-wider block mb-0.5">Paid</span>
                                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-base font-mono">{formatCurrency(totalPaid)}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-muted-foreground dark:text-slate-400 uppercase font-bold tracking-wider block mb-0.5">Outstanding</span>
                                <span className={`font-extrabold text-base font-mono ${outstanding > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                  {formatCurrency(outstanding)}
                                </span>
                              </div>
                            </div>

                            {/* PAYMENT HISTORY TIMELINE FOR THIS CONTRACT */}
                            <div className="space-y-2.5 pt-1">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground dark:text-slate-400 block flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                                <span>Payment History ({contract.payments.length} {contract.payments.length === 1 ? 'Transaction' : 'Transactions'})</span>
                              </span>

                              {contract.payments.length > 0 ? (
                                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                  {contract.payments.map((p) => (
                                    <div
                                      key={p.id}
                                      className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-card dark:bg-slate-950/80 border border-border dark:border-slate-800/90 hover:border-emerald-500/40 text-xs transition-all shadow-sm gap-3"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                                          <CheckCircle2 className="w-4 h-4" />
                                        </div>
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="font-extrabold text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                                              {formatCurrency(p.amount)}
                                            </span>
                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase font-mono bg-muted dark:bg-slate-800 text-muted-foreground dark:text-slate-300 border border-border dark:border-slate-700">
                                              {p.payment_method}
                                            </span>
                                          </div>
                                          <span className="text-[11px] text-muted-foreground dark:text-slate-400 block">
                                            {formatDate(p.paid_at)} · Receipt #{p.receipt_number || p.transaction_ref || 'RCP'}
                                          </span>
                                        </div>
                                      </div>

                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setSelectedReceiptPayment(p)}
                                        className="text-xs h-8 px-3 gap-1.5 font-bold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 shrink-0"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View Receipt</span>
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground italic p-3 rounded-xl bg-muted/30 border border-border/60">
                                  No payments recorded for this contract yet.
                                </p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* EXPANDABLE CONTROLS WHEN MEMBER HAS > 3 HISTORICAL CONTRACTS */}
                    {contractList.length > 3 && (
                      <div className="pt-2 text-center border-t border-border/40">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowAllContracts(!showAllContracts)}
                          className="text-xs text-primary font-bold hover:bg-primary/10 gap-1.5 h-8"
                        >
                          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAllContracts ? 'rotate-180' : ''}`} />
                          <span>{showAllContracts ? 'Show Fewer Contracts' : `View All ${contractList.length} Historical Contracts`}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic text-center py-4">
                    No historical membership contracts found for this member.
                  </p>
                )}
              </div>
            )
          })()}

          <MemberTimeline
            member={member}
            contracts={Object.values(contractTotals)}
            contacts={contactHistory}
            contactsError={contactHistoryError}
            includeMoney={canSeeMoney(profile?.role)}
            today={businessDate()}
          />

          {/* Attendance History & Stats Card */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                Attendance Log & History
              </h3>
              <span className="text-xs text-muted-foreground font-medium">
                Live Check-in Activity
              </span>
            </div>

            {member.attendanceUnavailable ? (
              <div role="alert" className="text-sm">
                Visit history is unavailable.
                <Button variant="link" onClick={() => loadMemberData()}>Retry</Button>
              </div>
            ) : <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-muted/30 border border-border/50 text-xs">
              <div>
                <span className="text-[10px] text-muted-foreground block">Total Visits</span>
                <span className="font-bold text-foreground">{totalVisits}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">This Month</span>
                <span className="font-bold text-foreground">{visitsThisMonth}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Average Duration</span>
                <span className="font-bold text-foreground">{calculateAverageSessionDuration(attendanceLogs)}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Last Check-In</span>
                <span className="font-semibold text-foreground">
                  {lastVisitLog ? `${formatDate(lastVisitLog.check_in_time)}` : 'Never'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Current Status</span>
                {attendanceLogs.length > 0 && !attendanceLogs[0].check_out_time ? (
                  <Badge variant="emerald" className="text-[9px] py-0 px-1.5 animate-pulse">
                    Inside Gym
                  </Badge>
                ) : (
                  <span className="font-semibold text-muted-foreground">Out</span>
                )}
              </div>
            </div>

            {attendanceLogs.length > 0 ? (
              <div className="space-y-2">
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {attendanceLogs.slice(0, visitLimit).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-border/60 bg-muted/20 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                          <Activity className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-semibold text-foreground block">
                            {formatDate(log.check_in_time)}
                          </span>
                          <span className="text-[10px] text-muted-foreground uppercase font-mono">
                            {log.access_method || 'manual'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-semibold text-foreground block">
                          {new Date(log.check_in_time).toLocaleTimeString('en-IN', { timeZone: GYM_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: true })}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {log.check_out_time ? 'Checked Out' : 'Active Session'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {attendanceLogs.length > 5 && (
                  <div className="pt-2 text-center border-t border-border/40">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setVisitLimit(n => n >= totalVisits ? 5 : n + 25)}
                      className="text-xs text-primary font-bold hover:bg-primary/10 gap-1.5 h-8"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${visitLimit >= totalVisits ? 'rotate-180' : ''}`} />
                      <span>{visitLimit >= totalVisits ? 'Show fewer visits' : `Show ${Math.min(25, totalVisits - visitLimit)} more visits`}</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic py-2">No attendance check-ins recorded yet.</p>
            )}
            </>}
          </div>

          {/* Trainer History & Personal Training Sessions Card */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-emerald-400" />
                Trainer History & Personal Training Sessions
              </h3>
              {trainerHistory.completedSessions.length > 0 && (
                <Badge variant="outline" className="text-[10px]">
                  {trainerHistory.completedSessions.length} Completed Sessions
                </Badge>
              )}
            </div>

            {!trainerHistory.currentTrainer &&
            trainerHistory.previousTrainers.length === 0 &&
            trainerHistory.upcomingSessions.length === 0 &&
            trainerHistory.completedSessions.length === 0 &&
            trainerHistory.cancelledSessions.length === 0 ? (
              /* MEANINGFUL EMPTY STATE WHEN NO TRAINER OR SESSIONS EXIST */
              <div className="p-6 rounded-xl border border-dashed border-border/70 bg-muted/10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
                  <User className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-foreground">No Trainer Assigned or Scheduled</h4>
                  <p className="text-[11px] text-muted-foreground max-w-sm mx-auto leading-relaxed">
                    This member currently has no assigned personal trainer or active personal training sessions scheduled.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate('/trainers')}
                    className="text-xs h-8 gap-1.5 border-primary/40 text-primary hover:bg-primary/10 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Assign Personal Trainer</span>
                  </Button>
                </div>
              </div>
            ) : (
              /* ACTIVE TRAINER & SESSIONS VIEW */
              <>
                {/* CURRENT ASSIGNED / PRIMARY TRAINER */}
                <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-primary/20 text-primary font-bold flex items-center justify-center border border-primary/30 shrink-0 overflow-hidden shadow-xs">
                      {trainerHistory.currentTrainer?.profile_photo ? (
                        <img
                          src={trainerHistory.currentTrainer.profile_photo}
                          alt={trainerHistory.currentTrainer.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{trainerHistory.currentTrainer?.name?.charAt(0) || 'T'}</span>
                      )}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-muted-foreground font-semibold uppercase">Current Primary Trainer</span>
                      <span className="text-sm font-bold text-foreground">
                        {trainerHistory.currentTrainer?.name || 'No Active Assigned Trainer'}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {trainerHistory.currentTrainer?.specialization || 'Assigned via Session Schedule'}
                      </span>
                    </div>
                  </div>

                  {trainerHistory.currentTrainer?.id ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/trainers?id=${trainerHistory.currentTrainer.id}`)}
                      className="text-xs h-8 gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                    >
                      <span>View Trainer Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/trainers')}
                      className="text-xs h-8 gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Assign Trainer</span>
                    </Button>
                  )}
                </div>

                {/* PREVIOUS TRAINERS */}
                {trainerHistory.previousTrainers.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase block">Previous Trainers</span>
                    <div className="flex flex-wrap gap-2">
                      {trainerHistory.previousTrainers.map((t) => (
                        <Badge key={t.id} variant="secondary" className="text-xs py-1 px-2.5 gap-1.5">
                          <User className="w-3 h-3 text-primary" />
                          <span>{t.name} ({t.specialization})</span>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* UPCOMING SESSIONS */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase block">Upcoming Sessions</span>
                  {trainerHistory.upcomingSessions.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No upcoming sessions scheduled.</p>
                  ) : (
                    <div className="space-y-2">
                      {trainerHistory.upcomingSessions.map((s) => (
                        <div key={s.id} className="p-2.5 rounded-lg border border-border/40 bg-card/60 flex items-center justify-between text-xs">
                          <div className="flex flex-col">
                            <span className="font-bold text-foreground">
                              {formatDate(s.appointment_date)} • {formatTimeAmPm(s.start_time)} - {formatTimeAmPm(s.end_time)}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              Trainer: {s.trainers?.name || 'Assigned Coach'}
                            </span>
                          </div>
                          <Badge variant="sky" className="text-[9px] uppercase">
                            {s.type?.replace('_', ' ')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* COMPLETED & CANCELLED SESSIONS SUMMARY */}
                {(trainerHistory.completedSessions.length > 0 || trainerHistory.cancelledSessions.length > 0) && (
                  <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-border/40">
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center justify-between">
                      <span>Completed Sessions:</span>
                      <span className="font-extrabold text-sm">{trainerHistory.completedSessions.length}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center justify-between">
                      <span>Cancelled Sessions:</span>
                      <span className="font-extrabold text-sm">{trainerHistory.cancelledSessions.length}</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

        </div>
      </div>

      {/* REGENERATE QR CONFIRMATION DIALOG */}
      <Dialog
        isOpen={isRegenerateQrConfirmOpen}
        onClose={() => setIsRegenerateQrConfirmOpen(false)}
        title="Regenerate Member QR Code?"
        description="Are you sure you want to regenerate this member's QR code?"
      >
        <div className="space-y-4 pt-2">
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold block">Important Security Notice</span>
              <p className="text-[11px] opacity-90">
                Regenerating will immediately invalidate the member's existing printed or saved QR pass.
                All previous attendance history records will remain completely unaffected.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border/40">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsRegenerateQrConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={handleConfirmRegenerateQr}
              isLoading={regeneratingQr}
              className="gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Confirm & Regenerate QR</span>
            </Button>
          </div>
        </div>
      </Dialog>

      {/* OTHER MODALS */}
      {isEditOpen && (
        <MemberFormModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          member={member}
          onSuccess={loadMemberData}
        />
      )}

      {isAssignOpen && (
        <AssignMembershipModal
          isOpen={isAssignOpen}
          onClose={() => setIsAssignOpen(false)}
          member={member}
          onSuccess={loadMemberData}
        />
      )}

      {isRenewOpen && (
        <RenewMembershipModal
          isOpen={isRenewOpen}
          onClose={() => setIsRenewOpen(false)}
          member={member}
          currentMembership={activeMembership}
          membership={activeMembership}
          onSuccess={loadMemberData}
        />
      )}

      {isRecordPaymentOpen && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          onClose={() => {
            setIsRecordPaymentOpen(false)
            setSelectedMembershipForPayment(null)
          }}
          member={member}
          membership={selectedMembershipForPayment || activeMembership}
          onSuccess={() => loadMemberData({ background: true })}
        />
      )}

      {selectedReceiptPayment && (
        <ReceiptModal
          isOpen={!!selectedReceiptPayment}
          onClose={() => setSelectedReceiptPayment(null)}
          payment={selectedReceiptPayment}
        />
      )}
    </div>
  )
}
