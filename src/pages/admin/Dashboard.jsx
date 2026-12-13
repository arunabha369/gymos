import React, { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { QuickCheckInModal } from '@/components/admin/attendance/QuickCheckInModal'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { OwnerCharts, CollectionsPanel, EXPIRING } from '@/components/admin/dashboard/OwnerCharts'
import { useAuth } from '@/hooks/useAuth'
import { canSeeMoney, isAdminRole } from '@/lib/access'
import { fetchDashboardMetrics, fetchExpiringMemberships } from '@/services/dashboardService'
import { formatDate, getInitials } from '@/lib/utils'
import { businessDate } from '@/lib/businessDate'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, CreditCard, UserPlus, ArrowRight, ArrowUpRight, CalendarDays } from 'lucide-react'
import './Dashboard.css'

function Metric({ label, value, detail, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="desk-metric" onClick={onClick}>
      <span>{label} {onClick && <ArrowUpRight size={15} />}</span>
      <strong>{value ?? '—'}</strong>
      <small>{detail}</small>
    </Tag>
  )
}

export function Dashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const showMoney = canSeeMoney(profile?.role)
  const owner = isAdminRole(profile?.role)

  const [loading, setLoading] = useState(true)

  // Direct Operational Modal States
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false)
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)

  // Renew Membership target state
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false)
  const [selectedRenewTarget, setSelectedRenewTarget] = useState(null)

  // Dashboard state loaded from Supabase service exclusively
  const [metrics, setMetrics] = useState(null)
  const [expiringList, setExpiringList] = useState([])

  const [metricsError, setMetricsError] = useState(null)

  const handleOpenRenewModal = (membershipRow) => {
    setSelectedRenewTarget(membershipRow)
    setIsRenewModalOpen(true)
  }

  const [renewalError, setRenewalError] = useState(false)
  const request = React.useRef(0)
  const loadDashboardData = async () => {
    const id = ++request.current
    setLoading(true)
    const [data, renewals] = await Promise.all([
      fetchDashboardMetrics(),
      showMoney ? fetchExpiringMemberships(5).catch(() => null) : []
    ])
    if (id !== request.current) return
    setMetrics(data)
    setMetricsError(!data || data.opsError || data.moneyError || data.hasMembershipsQueryError ||
      data.totalMembers == null || data.newMembers == null)
    setRenewalError(!renewals)
    setExpiringList(renewals || [])
    setLoading(false)
  }

  useEffect(() => {
    loadDashboardData()
    return () => { request.current++ }
  }, [profile?.role])

  const today = businessDate()
  const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(today))
  const count = metrics?.expiringWithoutRenewal
  const openRenewals = () => navigate(EXPIRING)
  return (
    <div className="owner-desk">
      <div className="desk-header">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><CalendarDays size={14} />{dateLabel}</p>
          <h1 className="font-bold tracking-tight text-2xl sm:text-3xl mt-1">Gym overview</h1>
        </div>
        <div className="desk-actions">
          <Button variant="outline" onClick={() => setIsAddMemberOpen(true)}><UserPlus size={16} />Add member</Button>
          <Button variant="outline" onClick={() => setIsCheckInOpen(true)}><CalendarCheck size={16} />Check in</Button>
          {showMoney && <Button onClick={() => setIsRecordPaymentOpen(true)}><CreditCard size={16} />Collect</Button>}
        </div>
      </div>

      {loading ? (
        <div role="status" aria-label="Loading gym overview" className="space-y-4">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {(metricsError || renewalError) && (
            <div role="alert" className="flex items-center justify-between gap-2 text-sm">
              Some figures are unavailable.
              <Button variant="outline" onClick={loadDashboardData}>Retry</Button>
            </div>
          )}
          {owner && metrics?.owner && <CollectionsPanel owner={metrics.owner} />}
          <section className="desk-metrics">
            <Metric label="Active members" value={metrics?.activePeople} detail={`${metrics?.totalMembers ?? '—'} registered`} />
            <Metric label="Check-ins today" value={metrics?.todayAttendance}
              detail={`${metrics?.uniqueVisitorsToday ?? '—'} people · ${metrics?.insideNow ?? '—'} inside`} onClick={() => navigate('/attendance')} />
            <Metric label="New members" value={metrics?.newMembers} detail="Joined this month" />
            <Metric label="Subscriptions" value={metrics?.activeSubscriptions} detail={`${metrics?.expiringContracts ?? '—'} ending in 7 days`} />
          </section>
          {showMoney && !owner && (
            <Button className="w-full" onClick={() => navigate('/payments?tab=dues&bucket=actionable')}>Open dues</Button>
          )}
          {showMoney && !renewalError && (
            <section className="owner-panel renewal-panel">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2>Upcoming renewals</h2>
                <button onClick={openRenewals} className="flex items-center gap-1 text-primary text-xs font-semibold min-h-10">View all {count} <ArrowRight size={16} /></button>
              </div>
              {expiringList.length === 0 && <p className="py-4 text-sm text-muted-foreground">No renewals to follow up in the next 7 days.</p>}
              {expiringList.map(row => (
                <div key={row.id} className="renewal-line">
                  <span className="initials">{getInitials(row.members.full_name)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm break-words">{row.members.full_name}</div>
                    <div className="text-xs text-muted-foreground mt-1">{row.members.member_code} · {row.membership_plans.name}</div>
                  </div>
                  <a href={row.members.phone ? `tel:${row.members.phone}` : undefined} className="hidden lg:block text-xs text-muted-foreground hover:underline">{row.members.phone}</a>
                  <div className="text-right text-xs sm:text-sm">
                    {row.days_left === 0 ? 'Today' : row.days_left === 1 ? 'Tomorrow' : formatDate(row.end_date).split(' ').slice(0, 2).join(' ')}
                  </div>
                  {row.start_date > today ? <span className="text-xs">Scheduled</span> :
                    <Button variant="outline" onClick={() => handleOpenRenewModal(row)} className="text-xs font-semibold px-3 text-primary">Renew</Button>}
                </div>
              ))}
            </section>
          )}
          {owner && metrics?.owner && <OwnerCharts owner={metrics.owner} />}
          <section className="owner-panel">
            <h2>Membership history</h2>
            <div className="mt-4 flex h-2 rounded-full overflow-hidden bg-muted">
              {['activeContracts', 'expiringContracts', 'expiredContracts'].map((key, i) => (
                <div key={key} style={{ width: `${100 * (metrics?.[key] || 0) / (metrics?.totalMembershipsCount || 1)}%`,
                  background: ['hsl(var(--primary))', '#e1a749', '#8896a9'][i] }} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs">
              <span>● Current after 7 days · {metrics?.activeContracts ?? '—'}</span>
              <span>Ending in 7 days · {metrics?.expiringContracts ?? '—'}</span>
              <span>Expired · {metrics?.expiredContracts ?? '—'}</span>
            </div>
          </section>
          <section className="desk-metrics">
            <Metric label="Sessions today" value={metrics?.sessionsToday} detail="Appointments" onClick={() => navigate('/appointments')} />
            <Metric label="Trainers available" value={metrics?.trainersAvailableToday} detail="Scheduled today" onClick={showMoney ? () => navigate('/trainers') : undefined} />
            <Metric label="Upcoming" value={metrics?.upcomingSessionsCount} detail="Scheduled sessions" />
            <Metric label="This week" value={metrics?.sessionsThisWeekCount} detail="Total sessions" />
          </section>
        </>
      )}

      {/* OPERATIONAL MODALS */}
      {isAddMemberOpen && (
        <MemberFormModal
          isOpen={isAddMemberOpen}
          onClose={() => setIsAddMemberOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isRecordPaymentOpen && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          onClose={() => setIsRecordPaymentOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isCheckInOpen && (
        <QuickCheckInModal
          isOpen={isCheckInOpen}
          onClose={() => setIsCheckInOpen(false)}
          onSuccess={loadDashboardData}
        />
      )}

      {isRenewModalOpen && (
        <RenewMembershipModal
          isOpen={isRenewModalOpen}
          onClose={() => {
            setIsRenewModalOpen(false)
            setSelectedRenewTarget(null)
          }}
          member={selectedRenewTarget?.members || { id: selectedRenewTarget?.member_id }}
          currentMembership={selectedRenewTarget}
          onSuccess={loadDashboardData}
        />
      )}

    </div>
  )
}
