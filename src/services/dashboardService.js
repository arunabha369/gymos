import { exactCount } from './reportService'
import { supabase } from '@/lib/supabase'
import { operationsSummary, ownerSummary, listRenewals, listReceipts } from '@/services/financeService'
import { businessDate, addDays } from '@/lib/businessDate'

/**
 * Service module for Dashboard metrics and queries in a single-gym Supabase project
 */

async function settle(promise) {
  try { return { value: await promise, error: null } } catch (error) { return { value: null, error } }
}

// A valid subscription and a person are different units. Keep these filters aligned
// with operations_summary.active_people, which counts distinct eligible members.
export async function fetchMembershipCounts(today) {
  const term = () => supabase.from('memberships')
    .select('id,members!inner(status)', { count: 'exact', head: true })
    .eq('members.status', 'active').not('status', 'in', '(cancelled,pending)')
    .lte('start_date', today).gte('end_date', today)
  const lastDay = addDays(today, 6)
  const [activeContracts, expiringContracts, expiredContracts] = await Promise.all([
    exactCount(term().gt('end_date', lastDay)),
    exactCount(term().lte('end_date', lastDay)),
    exactCount(supabase.from('memberships').select('id', { count: 'exact', head: true })
      .not('status', 'in', '(cancelled,pending)').lt('end_date', today))
  ])
  return {
    activeContracts, expiringContracts, expiredContracts,
    activeSubscriptions: activeContracts + expiringContracts,
    totalMembershipsCount: activeContracts + expiringContracts + expiredContracts
  }
}

export async function fetchDashboardMetrics({ from = null, to = null } = {}) {
  try {
    const todayStr = businessDate()
    const [totalRes, opsRes, ownerRes, msRes, newRes] = await Promise.all([
      supabase.from('members').select('*', { count: 'exact', head: true }),
      settle(operationsSummary()),
      settle(ownerSummary(from, to)),
      settle(fetchMembershipCounts(todayStr)),
      supabase.from('members').select('*', { count: 'exact', head: true }).gte('joined_date', `${todayStr.slice(0, 7)}-01`).lte('joined_date', todayStr)
    ])

    const ops = opsRes.value
    const owner = ownerRes.value
    // Owners and admins get money figures; other roles get null (not ₹0), so screens hide them.
    // Any other failure is passed on, so the screen can say the figure is unavailable.
    const ownerDenied = ownerRes.error?.code === 'PERMISSION_DENIED'
    const moneyError = ownerRes.error && !ownerDenied ? ownerRes.error.message : null

    // 8. Trainer Operational Metrics (Real Supabase Data)
    const todayObj = new Date(`${todayStr}T12:00:00+05:30`)
    const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const todayDayName = dayKeys[todayObj.getUTCDay()]

    const dayOfWeek = todayObj.getUTCDay()
    const monStr = addDays(todayStr, dayOfWeek === 0 ? -6 : 1 - dayOfWeek)
    const sunStr = addDays(monStr, 6)
    const sessions = () => supabase.from('appointments').select('id', { count: 'exact', head: true })
    const [daily, upcoming, weekly, trainers] = await Promise.all([
      sessions().eq('appointment_date', todayStr).neq('status', 'cancelled'),
      sessions().gte('appointment_date', todayStr).eq('status', 'scheduled'),
      sessions().gte('appointment_date', monStr).lte('appointment_date', sunStr).neq('status', 'cancelled'),
      supabase.from('trainers').select('id, weekly_schedule').eq('status', 'active')
    ])
    const activeTrainersList = trainers.data

    let trainersAvailableToday = 0
    ;(activeTrainersList || []).forEach((t) => {
      const schedule = t.weekly_schedule
      if (!schedule) {
        trainersAvailableToday += 1
      } else {
        const dayData = schedule[todayDayName]
        if (!dayData || dayData.is_available !== false) {
          trainersAvailableToday += 1
        }
      }
    })

    return {
      totalMembers: totalRes.count,
      ...msRes.value,
      hasMembershipsQueryError: !!msRes.error,
      businessDate: todayStr,
      todayAttendance: ops?.visits_today ?? null,
      insideNow: ops?.inside_now ?? null,
      uniqueVisitorsToday: ops?.unique_visitors_today ?? null,
      activePeople: ops?.active_people ?? null,
      expiringWithoutRenewal: ops?.expiring_without_successor_7d ?? null,
      monthlyRevenue: owner ? Number(owner.collections?.gross || 0) : null,
      collectedToday: owner ? Number(owner.today?.gross || 0) : null,
      pendingDues: owner ? Number(owner.dues?.outstanding?.amount || 0) : null,
      pendingDuesCount: owner ? Number(owner.dues?.outstanding?.instalments || 0) : null,
      actionableDues: owner ? Number(owner.dues?.actionable?.amount || 0) : null,
      actionablePeople: owner ? Number(owner.dues?.actionable?.people || 0) : null,
      overdueDues: owner ? Number(owner.dues?.overdue?.amount || 0) : null,
      exceptionsOpen: owner ? owner.exceptions_open : null,
      legacyInReview: owner ? owner.legacy_contracts_in_review : null,
      owner,
      moneyError,
      opsError: opsRes.error ? opsRes.error.message : null,
      newMembers: newRes.count,
      sessionsToday: daily.count,
      trainersAvailableToday: activeTrainersList ? trainersAvailableToday : null,
      upcomingSessionsCount: upcoming.count,
      sessionsThisWeekCount: weekly.count
    }
  } catch (error) {
    console.error('[dashboardService] Error fetching dashboard metrics:', error)
    return null
  }
}

export async function fetchExpiringMemberships(limit = 10) {
  // Terms ending in the next 7 days that have no renewal yet (a renewed term is not a task)
  const res = await listRenewals({ days: 7, lapsedDays: 0 })
  return (res.rows || []).slice(0, limit).map((r) => ({
    id: r.membership_id,
    start_date: r.start_date,
    end_date: r.end_date,
    status: 'active',
    days_left: r.days_left,
    outstanding: r.outstanding,
    members: { id: r.member_id, full_name: r.member_name, member_code: r.member_code, phone: r.phone },
    membership_plans: { id: r.plan_id, name: r.plan_name }
  }))
}

export async function fetchRecentPayments(limit = 5) {
  const res = await listReceipts({ limit, from: addDays(businessDate(), -30) })
  return (res.rows || []).map((r) => ({
    id: r.id,
    amount: r.amount,
    payment_method: r.payment_method,
    status: r.status,
    paid_at: r.paid_at,
    receipt_number: r.receipt_number,
    members: { id: r.member_id, full_name: r.member_name, member_code: r.member_code }
  }))
}

export async function fetchRecentEnquiries(limit = 5) {
  try {
    const { data, error } = await supabase
      .from('enquiries')
      .select(`
        id,
        name,
        phone,
        email,
        status,
        created_at,
        membership_plans (name)
      `)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[dashboardService] Error fetching recent enquiries:', error)
    return []
  }
}
