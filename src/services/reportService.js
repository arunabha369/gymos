import { supabase } from '@/lib/supabase'

/**
 * Report Service - Fetches live aggregated business metrics in single-gym Supabase project
 */

export async function fetchRevenueReport() {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('amount, payment_method, paid_at, status')
      .order('paid_at', { ascending: true })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[reportService] Error fetching revenue report data:', error)
    return []
  }
}

export async function fetchAttendanceReport() {
  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('check_in_time, check_out_time, access_method')
      .order('check_in_time', { ascending: true })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[reportService] Error fetching attendance report data:', error)
    return []
  }
}

export async function fetchEnquiriesReport() {
  try {
    const { data, error } = await supabase
      .from('enquiries')
      .select('id, status, created_at')

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[reportService] Error fetching enquiries report data:', error)
    return []
  }
}
