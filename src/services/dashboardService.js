import { supabase } from '@/lib/supabase'
import { fetchPendingDues } from '@/services/paymentService'

/**
 * Service module for Dashboard metrics and queries in a single-gym Supabase project
 */

export async function fetchDashboardMetrics() {
  try {
    const todayStr = new Date().toISOString().split('T')[0]
    const sevenDaysLater = new Date()
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7)
    const sevenDaysLaterStr = sevenDaysLater.toISOString().split('T')[0]

    // 1. Total Members
    const { count: totalMembers } = await supabase
      .from('members')
      .select('*', { count: 'exact', head: true })

    // 2. Active Members
    const { count: activeMembers } = await supabase
      .from('members')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active')

    // 3. Complete Membership Status Breakdown from Supabase memberships table (Source of Truth)
    const { data: membershipsData, error: membershipsError } = await supabase
      .from('memberships')
      .select('id, status, start_date, end_date')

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

      const isFuture = m.start_date > todayStr
      if (isFuture) return // Exclude SCHEDULED contracts from active/expiring/expired counts

      const isCurrentTerm = m.start_date <= todayStr && m.end_date >= todayStr
      const isPast = m.end_date < todayStr

      if (isCurrentTerm) {
        if (m.end_date <= sevenDaysLaterStr) {
          expiringContractsCount += 1
        } else {
          activeContractsCount += 1
        }
      } else if (isPast) {
        expiredContractsCount += 1
      }
    })

    // 4. Today's Attendance
    const { count: todayAttendance } = await supabase
      .from('attendance_logs')
      .select('*', { count: 'exact', head: true })
      .gte('check_in_time', `${todayStr}T00:00:00.000Z`)

    // 5. Monthly Revenue strictly calculated from public.payments (matching Payments page)
    const currentMonthStr = new Date().toISOString().slice(0, 7) // YYYY-MM
    const { data: paymentsData, error: payError } = await supabase
      .from('payments')
      .select('amount, paid_at, created_at, status')

    if (payError) console.error('[dashboardService] Error querying payments for revenue:', payError)

    const validPayments = (paymentsData || []).filter((p) => p.status !== 'failed')

    const monthlyRevenue = validPayments.reduce((sum, p) => {
      const paidDateStr = (p.paid_at || p.created_at || '').slice(0, 7)
      return paidDateStr === currentMonthStr ? sum + (Number(p.amount) || 0) : sum
    }, 0)

    // 6. Pending Dues (Outstanding contract balances)
    const pendingDuesList = await fetchPendingDues()
    const pendingDuesTotalAmount = (pendingDuesList || []).reduce((sum, item) => sum + (Number(item.dueAmount) || 0), 0)

    // 7. New Members this month
    const firstDayStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`
    const { count: newMembersCount } = await supabase
      .from('members')
      .select('*', { count: 'exact', head: true })
      .gte('joined_date', firstDayStr)

    // 8. Trainer Operational Metrics (Real Supabase Data)
    const todayObj = new Date()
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
    const monDate = new Date(todayObj)
    monDate.setDate(todayObj.getDate() + distanceToMon)
    const monStr = monDate.toISOString().split('T')[0]

    const sunDate = new Date(monDate)
    sunDate.setDate(monDate.getDate() + 6)
    const sunStr = sunDate.toISOString().split('T')[0]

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
      todayAttendance: todayAttendance || 0,
      monthlyRevenue: monthlyRevenue || 0,
      pendingDues: pendingDuesTotalAmount || 0,
      pendingDuesCount: (pendingDuesList || []).length,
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
  try {
    const todayStr = new Date().toISOString().split('T')[0]
    const sevenDaysLater = new Date()
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7)
    const sevenDaysLaterStr = sevenDaysLater.toISOString().split('T')[0]

    const { data, error } = await supabase
      .from('memberships')
      .select(`
        id,
        start_date,
        end_date,
        status,
        price_paid,
        members (id, full_name, member_code, phone),
        membership_plans (id, name)
      `)
      .order('end_date', { ascending: true })

    if (error) throw error
    const rawList = data || []

    // Filter strictly for ACTIVE contracts currently in effect (start_date <= today && end_date >= today)
    const activeExpiring = rawList.filter((m) => {
      const status = (m.status || '').toLowerCase()
      if (status === 'cancelled') return false
      const isFuture = m.start_date > todayStr
      if (isFuture) return false // EXCLUDE SCHEDULED CONTRACTS!

      const isCurrentTerm = m.start_date <= todayStr && m.end_date >= todayStr
      return isCurrentTerm && m.end_date <= sevenDaysLaterStr
    })

    return activeExpiring.slice(0, limit)
  } catch (error) {
    console.error('[dashboardService] Error fetching expiring memberships:', error)
    return []
  }
}

export async function fetchRecentPayments(limit = 5) {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select(`
        id,
        amount,
        payment_method,
        status,
        paid_at,
        members (id, full_name, member_code)
      `)
      .order('paid_at', { ascending: false })
      .limit(limit)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[dashboardService] Error fetching recent payments:', error)
    return []
  }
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
