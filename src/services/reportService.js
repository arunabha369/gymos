import { supabase } from '@/lib/supabase'
import { fetchPayments } from '@/services/paymentService'
import { businessDate, addDays } from '@/lib/businessDate'

/**
 * Report Service - Fetches live aggregated business metrics in single-gym Supabase project
 */

// Money collected in the last year, counted the same way as everywhere else:
// only paid and part-payment receipts count; pending, failed and old refunded rows do not.
// Throws on failure so the screen never shows a silent ₹0.
export async function fetchRevenueReport() {
  const today = businessDate()
  const rows = await fetchPayments({ from: addDays(today, -365), to: today })
  return rows
    .filter((p) => p.is_cash_in)
    .map((p) => ({ amount: Number(p.amount), payment_method: p.payment_method, paid_at: p.paid_at, business_date: p.business_date, status: p.status }))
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
