import { supabase } from '@/lib/supabase'
import { operationsSummary, ownerSummary, listRenewals, listReceipts } from '@/services/financeService'
import { businessDate, addDays } from '@/lib/businessDate'

/**
 * Service module for Dashboard metrics and queries in a single-gym Supabase project
 */

async function settle(promise) {
  try { return { value: await promise, error: null } } catch (error) { return { value: null, error } }
}

export async function fetchDashboardMetrics() {
  try {
    const todayStr = businessDate()
    const sevenDaysLaterStr = addDays(todayStr, 6)

    const [totalRes, activeRes, opsRes, ownerRes, msRes, newRes] = await Promise.all([
      supabase.from('members').select('*', { count: 'exact', head: true }),
      supabase.from('members').select('*', { count: 'exact', head: true }).eq('status', 'active'),
      settle(operationsSummary()),
      settle(ownerSummary()),
      supabase.from('memberships').select('id, status, start_date, end_date'),
      supabase.from('members').select('*', { count: 'exact', head: true }).gte('joined_date', `${todayStr.slice(0, 7)}-01`)
    ])
    const totalMembers = totalRes.count
    const activeMembers = activeRes.count
    const membershipsError = msRes.error
    const membershipsData = msRes.data
    const newMembersCount = newRes.count

    if (membershipsError) {
      console.error('[dashboardService] Error querying memberships table for chart:', membershipsError)
    }

    const allMemberships = membershipsData || []
    let activeContractsCount = 0
    let expiringContractsCount = 0
    let expiredContractsCount = 0

    allMemberships.forEach((m) => {
      const status = (m.status || '').toLowerCase()
      if (status === 'cancelled') return
      if (m.start_date > todayStr) return // scheduled terms are not counted yet
      const isCurrentTerm = m.start_date <= todayStr && m.end_date >= todayStr
      if (isCurrentTerm) {
        if (m.end_date <= sevenDaysLaterStr) expiringContractsCount += 1
        else activeContractsCount += 1
      } else if (m.end_date < todayStr) {
        expiredContractsCount += 1
      }
    })

    const ops = opsRes.value
    const owner = ownerRes.value
    // Owners and admins get money figures; other roles get null (not ₹0), so screens hide them.
    // Any other failure is passed on, so the screen can say the figure is unavailable.
    const ownerDenied = ownerRes.error?.code === 'PERMISSION_DENIED'
    const moneyError = ownerRes.error && !ownerDenied ? ownerRes.error.message : null

    // 8. Trainer Operational Metrics (Real Supabase Data)
    const todayObj = new Date(`${todayStr}T12:00:00+05:30`)
    const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const todayDayName = dayKeys[todayObj.getDay()]

    // Count sessions today
    const { count: sessionsToday } = await supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .eq('appointment_date', todayStr)
      .neq('status', 'cancelled')

    // Count upcoming sessions
    const { count: upcomingSessionsCount } = await supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .gte('appointment_date', todayStr)
      .eq('status', 'scheduled')

    // Count sessions this week
    const dayOfWeek = todayObj.getDay()
    const distanceToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const monStr = addDays(todayStr, distanceToMon)
    const sunStr = addDays(monStr, 6)

    const { count: sessionsThisWeekCount } = await supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .gte('appointment_date', monStr)
      .lte('appointment_date', sunStr)
      .neq('status', 'cancelled')

    // Calculate trainers available today
    const { data: activeTrainersList } = await supabase
      .from('trainers')
      .select('id, name, status, weekly_schedule')
      .eq('status', 'active')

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
      totalMembers: totalMembers || 0,
      activeMembers: activeMembers || 0,
      expiringSoon: expiringContractsCount,
      activeContracts: activeContractsCount,
      expiringContracts: expiringContractsCount,
      expiredContracts: expiredContractsCount,
      totalMembershipsCount: allMemberships.length,
      hasMembershipsQueryError: !!membershipsError,
      businessDate: todayStr,
      todayAttendance: ops?.visits_today ?? 0,
      insideNow: ops?.inside_now ?? 0,
      uniqueVisitorsToday: ops?.unique_visitors_today ?? 0,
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
      newMembers: newMembersCount || 0,
      expiredMemberships: expiredContractsCount,
      sessionsToday: sessionsToday || 0,
      trainersAvailableToday: trainersAvailableToday || 0,
      upcomingSessionsCount: upcomingSessionsCount || 0,
      sessionsThisWeekCount: sessionsThisWeekCount || 0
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
