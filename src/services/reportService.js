import { supabase } from '@/lib/supabase'

// Count in PostgreSQL under the signed-in user's policies, without transferring logs.
export async function exactCount(query) {
  const { count, error } = await query
  if (error) throw error
  if (!Number.isInteger(count)) throw new Error('Count unavailable. Please retry.')
  return count
}

function periodCount(table, column, range) {
  return supabase.from(table).select('id', { count: 'exact', head: true })
    .gte(column, range.start).lt(column, range.until)
}

export async function fetchAttendanceReport(range) {
  const visits = () => periodCount('attendance_logs', 'check_in_time', range)
  const [total, qr, manual] = await Promise.all([
    exactCount(visits()), exactCount(visits().eq('access_method', 'qr')),
    exactCount(visits().eq('access_method', 'manual'))
  ])
  if (qr + manual > total) throw new Error('Attendance changed. Please retry.')
  return { total, qr, manual, other: total - qr - manual }
}

export async function fetchEnquiriesReport(range) {
  const leads = () => periodCount('enquiries', 'created_at', range)
  const [total, converted] = await Promise.all([
    exactCount(leads()), exactCount(leads().eq('status', 'converted'))
  ])
  return { total, converted }
}
