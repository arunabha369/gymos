import { supabase } from '@/lib/supabase'

/**
 * Notification Service - Queries real-time operational database alerts in single-gym Supabase project
 */

export async function fetchLiveNotifications() {
  const alerts = []
  const todayStr = new Date().toISOString().split('T')[0]

  try {
    // 1. Expiring memberships (end_date <= next 7 days)
    const sevenDaysLater = new Date()
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7)
    const sevenDaysLaterStr = sevenDaysLater.toISOString().split('T')[0]

    const { count: expiringCount } = await supabase
      .from('memberships')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active')
      .lte('end_date', sevenDaysLaterStr)
      .gte('end_date', todayStr)

    if (expiringCount && expiringCount > 0) {
      alerts.push({
        id: 'n-expiring',
        title: 'Expiring Subscriptions',
        description: `${expiringCount} gym membership contract${expiringCount > 1 ? 's' : ''} expiring within 7 days.`,
        type: 'amber',
        path: '/membership-plans'
      })
    }

    // 2. New uncontacted enquiries
    const { count: newEnquiriesCount } = await supabase
      .from('enquiries')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'new')

    if (newEnquiriesCount && newEnquiriesCount > 0) {
      alerts.push({
        id: 'n-enquiries',
        title: 'New Website Enquiries',
        description: `${newEnquiriesCount} new website prospect lead${newEnquiriesCount > 1 ? 's' : ''} awaiting follow-up.`,
        type: 'sky',
        path: '/enquiries'
      })
    }

    // 3. Pending payment dues
    const { count: pendingDuesCount } = await supabase
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')

    if (pendingDuesCount && pendingDuesCount > 0) {
      alerts.push({
        id: 'n-dues',
        title: 'Pending Member Dues',
        description: `${pendingDuesCount} unpaid transaction record${pendingDuesCount > 1 ? 's' : ''} in ledger.`,
        type: 'rose',
        path: '/payments'
      })
    }

    // 4. Today's appointments
    const { count: todayApptCount } = await supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .eq('appointment_date', todayStr)
      .eq('status', 'scheduled')

    if (todayApptCount && todayApptCount > 0) {
      alerts.push({
        id: 'n-appts',
        title: 'Today Appointments',
        description: `${todayApptCount} trainer personal session${todayApptCount > 1 ? 's' : ''} scheduled today.`,
        type: 'emerald',
        path: '/trainers'
      })
    }

    return alerts
  } catch (error) {
    console.error('[notificationService] Error fetching notifications:', error)
    return []
  }
}
