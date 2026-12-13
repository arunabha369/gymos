import { supabase } from '@/lib/supabase'
import { businessDate } from '@/lib/businessDate'
import { duesSummary, listRenewals } from '@/services/financeService'

/**
 * Notification Service - Queries real-time operational database alerts in single-gym Supabase project
 */

export async function fetchLiveNotifications() {
  const alerts = []
  const todayStr = businessDate()

  try {
    // 1. Terms ending in the next 7 days with no renewal yet (desk and above; trainers get none)
    try {
      const renewals = await listRenewals({ days: 7, lapsedDays: 0 })
      const expiringCount = (renewals.rows || []).length
      if (expiringCount > 0) {
        alerts.push({
          id: 'n-expiring',
          title: 'Renewals Due',
          description: `${expiringCount} membership${expiringCount > 1 ? 's' : ''} end within 7 days with no renewal yet.`,
          type: 'amber',
          path: '/follow-ups'
        })
      }
    } catch (e) {
      if (e?.code !== 'PERMISSION_DENIED') console.error('[notificationService] renewals:', e)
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

    // 3. Instalments due today or overdue (not on hold)
    try {
      const dues = await duesSummary()
      const people = Number(dues?.actionable?.people || 0)
      if (people > 0) {
        alerts.push({
          id: 'n-dues',
          title: 'Dues To Follow Up',
          description: `${people} member${people > 1 ? 's have' : ' has'} an instalment due today or overdue.`,
          type: 'rose',
          path: '/follow-ups'
        })
      }
    } catch (e) {
      if (e?.code !== 'PERMISSION_DENIED') console.error('[notificationService] dues:', e)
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
