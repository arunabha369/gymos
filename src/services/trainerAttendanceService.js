import { supabase } from '@/lib/supabase'
import { businessDate } from '@/lib/businessDate'

/**
 * Trainer Attendance Service — Phase 1 Database & Attendance Model
 * Manages trainer check-in/check-out lifecycle, session duration, method tracking ('manual' | 'QR'),
 * and status tracking ('inside' | 'completed') with strict concurrency protection.
 *
 * NOTE: Member attendance logic remains untouched in attendance_logs.
 */

/**
 * Calculates session duration from check-in and check-out timestamps.
 * Returns formatted string (e.g. "45 mins", "2h 15m") and duration in minutes.
 */
export function calculateTrainerDuration(checkInTime, checkOutTime) {
  if (!checkInTime) return { formatted: '—', minutes: 0 }
  const start = new Date(checkInTime)
  const end = checkOutTime ? new Date(checkOutTime) : new Date()
  const diffMs = end - start
  if (isNaN(diffMs) || diffMs < 0) return { formatted: '0 mins', minutes: 0 }

  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 60) {
    return { formatted: `${diffMins} mins`, minutes: diffMins }
  }
  const hrs = Math.floor(diffMins / 60)
  const mins = diffMins % 60
  return { formatted: `${hrs}h ${mins}m`, minutes: diffMins }
}

/**
 * Normalizes a trainer_attendance record for consistent frontend consumption.
 */
export function normalizeTrainerAttendanceRecord(row) {
  if (!row) return null

  const checkIn = row.check_in_time || row.created_at
  const checkOut = row.check_out_time || null
  const method = row.attendance_method || row.access_method || 'manual'
  const status = row.status || (checkOut ? 'completed' : 'inside')

  const { formatted, minutes } = calculateTrainerDuration(checkIn, checkOut)

  return {
    ...row,
    id: row.id,
    trainer_id: row.trainer_id,
    attendance_date: row.attendance_date || (checkIn ? checkIn.split('T')[0] : businessDate()),
    check_in_time: checkIn,
    check_out_time: checkOut,
    duration: formatted,
    duration_minutes: row.duration ?? minutes,
    attendance_method: method,
    status,
    notes: row.notes || null,
    recorded_by: row.recorded_by || 'Staff',
    trainers: row.trainers || null
  }
}

/**
 * Checks if a trainer currently has an active check-in session (status = 'inside').
 */
export async function getActiveTrainerCheckIn(trainerId) {
  if (!trainerId) return null

  try {
    const { data, error } = await supabase
      .from('trainer_attendance')
      .select(`
        id,
        trainer_id,
        attendance_date,
        check_in_time,
        check_out_time,
        duration,
        attendance_method,
        status,
        notes,
        recorded_by,
        trainers (id, name, specialization, profile_photo)
      `)
      .eq('trainer_id', trainerId)
      .eq('status', 'inside')
      .order('check_in_time', { ascending: false })
      .limit(1)

    if (error) {
      if (error.code === 'PGRST205') {
        console.warn('[trainerAttendanceService] trainer_attendance table not created yet in schema.')
        return null
      }
      throw error
    }

    return data && data.length > 0 ? normalizeTrainerAttendanceRecord(data[0]) : null
  } catch (err) {
    console.error('[trainerAttendanceService] Error fetching active trainer session:', err)
    return null
  }
}

/**
 * Phase 1 Check-In Function:
 * Records a new check-in for a trainer.
 * - Links to trainer record.
 * - Stores attendance_date, check_in_time.
 * - Sets method ('manual' | 'QR') and status ('inside').
 * - Prevents duplicate active check-ins for the same trainer.
 */
export async function checkInTrainer({
  trainerId,
  attendanceMethod = 'manual',
  notes = '',
  recordedBy = 'Staff'
}) {
  if (!trainerId) {
    throw new Error('Check-In Failed: Valid Trainer ID is required.')
  }

  // 1. Concurrency Check: Prevent duplicate active check-in for the same trainer
  const activeSession = await getActiveTrainerCheckIn(trainerId)
  if (activeSession) {
    throw new Error(`Trainer is already checked in (Active session started at ${new Date(activeSession.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}). Please check out current session first.`)
  }

  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const todayStr = `${year}-${month}-${day}`
  const checkInIso = now.toISOString()

  const payload = {
    trainer_id: trainerId,
    attendance_date: todayStr,
    check_in_time: checkInIso,
    check_out_time: null,
    duration: null,
    attendance_method: attendanceMethod,
    status: 'inside',
    notes: notes.trim() || null,
    recorded_by: recordedBy,
    created_at: checkInIso,
    updated_at: checkInIso
  }

  try {
    const { data, error } = await supabase
      .from('trainer_attendance')
      .insert([payload])
      .select(`
        id,
        trainer_id,
        attendance_date,
        check_in_time,
        check_out_time,
        duration,
        attendance_method,
        status,
        notes,
        recorded_by,
        trainers (id, name, specialization, profile_photo)
      `)
      .single()

    if (error) {
      if (error.code === '23505' || error.message?.includes('unique')) {
        throw new Error('Duplicate Check-In Protection: Trainer is already checked in.')
      }
      if (error.code === 'PGRST205') {
        throw new Error('Database Table Missing: Please run the provided SQL migration in Supabase SQL editor to create trainer_attendance table.')
      }
      throw error
    }

    return normalizeTrainerAttendanceRecord(data)
  } catch (err) {
    console.error('[trainerAttendanceService] Error checking in trainer:', err)
    throw err
  }
}

/**
 * Phase 1 Check-Out Function:
 * Records check-out for an active trainer session.
 * - Stores check_out_time.
 * - Calculates duration in minutes.
 * - Updates status from 'inside' to 'completed'.
 */
export async function checkOutTrainer(attendanceId, { notes = '', recordedBy = 'Staff' } = {}) {
  if (!attendanceId) {
    throw new Error('Check-Out Failed: Valid Attendance Session ID is required.')
  }

  try {
    // 1. Fetch current session to calculate exact duration
    const { data: sessionData, error: fetchErr } = await supabase
      .from('trainer_attendance')
      .select('check_in_time, status')
      .eq('id', attendanceId)
      .single()

    if (fetchErr) throw fetchErr
    if (!sessionData) throw new Error('Attendance session record not found.')
    if (sessionData.status === 'completed') {
      throw new Error('Trainer session has already been checked out.')
    }

    const checkOutIso = new Date().toISOString()
    const { minutes } = calculateTrainerDuration(sessionData.check_in_time, checkOutIso)

    const updatePayload = {
      check_out_time: checkOutIso,
      duration: minutes,
      status: 'completed',
      updated_at: checkOutIso
    }

    if (notes && notes.trim()) {
      updatePayload.notes = notes.trim()
    }

    const { data, error } = await supabase
      .from('trainer_attendance')
      .update(updatePayload)
      .eq('id', attendanceId)
      .select(`
        id,
        trainer_id,
        attendance_date,
        check_in_time,
        check_out_time,
        duration,
        attendance_method,
        status,
        notes,
        recorded_by,
        trainers (id, name, specialization, profile_photo)
      `)
      .single()

    if (error) throw error
    return normalizeTrainerAttendanceRecord(data)
  } catch (err) {
    console.error('[trainerAttendanceService] Error checking out trainer:', err)
    throw err
  }
}

/**
 * Fetches trainer attendance logs with optional date and status filters.
 */
export async function fetchTrainerAttendanceLogs({
  trainerId = null,
  dateFilter = null,
  statusFilter = 'all',
  limit = 50
} = {}) {
  try {
    let query = supabase
      .from('trainer_attendance')
      .select(`
        id,
        trainer_id,
        attendance_date,
        check_in_time,
        check_out_time,
        duration,
        attendance_method,
        status,
        notes,
        recorded_by,
        trainers (id, name, specialization, profile_photo)
      `)
      .order('check_in_time', { ascending: false })
      .limit(limit)

    if (trainerId) {
      query = query.eq('trainer_id', trainerId)
    }

    if (dateFilter) {
      query = query.eq('attendance_date', dateFilter)
    }

    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter)
    }

    const { data, error } = await query

    if (error) {
      if (error.code === 'PGRST205') {
        console.warn('[trainerAttendanceService] Table public.trainer_attendance does not exist yet.')
        return []
      }
      throw error
    }

    return (data || []).map(normalizeTrainerAttendanceRecord)
  } catch (err) {
    console.error('[trainerAttendanceService] Error fetching trainer attendance logs:', err)
    return []
  }
}

/**
 * Fetches all currently checked-in trainers (status = 'inside').
 */
export async function fetchCurrentlyCheckedInTrainers() {
  try {
    const { data, error } = await supabase
      .from('trainer_attendance')
      .select(`
        id,
        trainer_id,
        attendance_date,
        check_in_time,
        check_out_time,
        duration,
        attendance_method,
        status,
        notes,
        recorded_by,
        trainers (id, name, specialization, profile_photo)
      `)
      .eq('status', 'inside')
      .order('check_in_time', { ascending: false })

    if (error) {
      if (error.code === 'PGRST205') return []
      throw error
    }

    return (data || []).map(normalizeTrainerAttendanceRecord)
  } catch (err) {
    console.error('[trainerAttendanceService] Error fetching active checked-in trainers:', err)
    return []
  }
}

/**
 * Computes attendance summary statistics for a trainer.
 */
export async function calculateTrainerAttendanceStats(trainerId) {
  if (!trainerId) return { totalSessions: 0, totalHours: '0.0h', isInside: false, activeSession: null }

  try {
    const logs = await fetchTrainerAttendanceLogs({ trainerId, limit: 200 })
    const activeSession = logs.find((l) => l.status === 'inside') || null

    let totalMins = 0
    logs.forEach((l) => {
      if (l.duration_minutes) {
        totalMins += l.duration_minutes
      }
    })

    const totalHours = (totalMins / 60).toFixed(1) + 'h'

    return {
      totalSessions: logs.length,
      totalHours,
      isInside: Boolean(activeSession),
      activeSession
    }
  } catch (err) {
    console.error('[trainerAttendanceService] Error calculating trainer stats:', err)
    return { totalSessions: 0, totalHours: '0.0h', isInside: false, activeSession: null }
  }
}

/**
 * Phase 3: Process Trainer QR Scan
 * 1. Parses raw QR payload (JSON string or plain token/ID). Never trusts client-provided name/status.
 * 2. Validates QR token against actual trainer record in Supabase.
 * 3. Checks trainer active status.
 * 4. Determines today's attendance state:
 *    - If not checked in & no active session -> Creates check-in (method: 'QR').
 *    - If already checked in (status = 'inside') -> Executes check-out.
 *    - If already completed shift today -> Returns shift summary notice without duplicating records.
 */
export async function processTrainerQrScan(rawQrPayload, recordedBy = 'Staff') {
  if (!rawQrPayload || typeof rawQrPayload !== 'string' || !rawQrPayload.trim()) {
    throw new Error('Invalid QR Code: Empty or corrupted QR payload.')
  }

  // 1. Extract potential trainer ID or token from payload securely
  let targetId = rawQrPayload.trim()

  try {
    const parsed = JSON.parse(rawQrPayload)
    if (parsed && typeof parsed === 'object') {
      targetId = parsed.trainerId || parsed.id || parsed.token || targetId
    }
  } catch (e) {
    // Plain text token format
    if (targetId.startsWith('gymos-trainer-qr-')) {
      targetId = targetId.replace('gymos-trainer-qr-', '')
    }
  }

  // 2. Validate token against actual Supabase trainer record
  let { data: trainer, error } = await supabase
    .from('trainers')
    .select('id, name, specialization, profile_photo, status')
    .eq('id', targetId)
    .maybeSingle()

  if (error || !trainer) {
    throw new Error(`Invalid QR Code: No trainer record found matching token "${targetId}".`)
  }

  // 3. Validate active status
  if (trainer.status !== 'active') {
    throw new Error(`QR Check-In Denied: Trainer ${trainer.name} is currently inactive or on leave.`)
  }

  // 4. Determine today's attendance state
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const todayStr = `${year}-${month}-${day}`

  const activeSession = await getActiveTrainerCheckIn(trainer.id)

  // STATE 1: Currently inside -> Execute Check-Out
  if (activeSession) {
    const checkOutRes = await checkOutTrainer(activeSession.id, { recordedBy })
    return {
      action: 'CHECK_OUT',
      trainer,
      attendanceRecord: checkOutRes,
      message: `Check-Out Recorded: ${trainer.name} checked out via QR Scanner. Shift Duration: ${checkOutRes.duration}.`
    }
  }

  // STATE 2: Check if shift completed today
  const todayLogs = await fetchTrainerAttendanceLogs({ trainerId: trainer.id, dateFilter: todayStr, limit: 10 })
  const completedToday = todayLogs.find((l) => l.status === 'completed')

  if (completedToday) {
    return {
      action: 'ALREADY_COMPLETED',
      trainer,
      attendanceRecord: completedToday,
      message: `Shift Already Completed: ${trainer.name} completed today's shift (${completedToday.duration}). Check-in: ${new Date(completedToday.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}, Check-out: ${new Date(completedToday.check_out_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
    }
  }

  // STATE 3: Not checked in -> Execute Check-In with method = 'QR'
  const checkInRes = await checkInTrainer({
    trainerId: trainer.id,
    attendanceMethod: 'QR',
    recordedBy
  })

  return {
    action: 'CHECK_IN',
    trainer,
    attendanceRecord: checkInRes,
    message: `Welcome, ${trainer.name}! Checked in via QR Scanner at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
  }
}

/**
 * Phase 5: Fetch & Calculate Detailed Attendance History & Metrics for Trainer Profile
 */
export async function fetchTrainerProfileAttendanceData(trainerId, startDate = null, endDate = null) {
  if (!trainerId) {
    return {
      todayAttendance: 'Not Checked In',
      weekPresentCount: 0,
      monthPresentCount: 0,
      totalDaysPresent: 0,
      totalHours: '0.0h',
      averageDailyDuration: '—',
      lastCheckIn: '—',
      logs: []
    }
  }

  try {
    const logs = await fetchTrainerAttendanceLogs({ trainerId, limit: 500 })
    if (!logs || logs.length === 0) {
      return {
        todayAttendance: 'Not Checked In',
        weekPresentCount: 0,
        monthPresentCount: 0,
        totalDaysPresent: 0,
        totalHours: '0.0h',
        averageDailyDuration: '—',
        lastCheckIn: '—',
        logs: []
      }
    }

    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    // Calculate Week Start (Monday)
    const dayOfWeek = now.getDay()
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek
    const monday = new Date(now)
    monday.setDate(now.getDate() + diffToMonday)
    const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`

    // Calculate Month Start (1st of month)
    const firstDayMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    // Today's Attendance State
    const todayLog = logs.find((l) => l.attendance_date === todayStr)
    let todayAttendance = 'Not Checked In'
    if (todayLog) {
      if (todayLog.status === 'inside') {
        const timeStr = new Date(todayLog.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        todayAttendance = `Checked In (${timeStr})`
      } else if (todayLog.status === 'completed') {
        todayAttendance = `Completed (${todayLog.duration})`
      }
    }

    // Week & Month Days Present
    const weekDates = new Set(logs.filter((l) => l.attendance_date >= mondayStr).map((l) => l.attendance_date))
    const monthDates = new Set(logs.filter((l) => l.attendance_date >= firstDayMonthStr).map((l) => l.attendance_date))
    const totalDates = new Set(logs.map((l) => l.attendance_date))

    // Total Hours & Average Daily Duration
    let totalMins = 0
    logs.forEach((l) => {
      if (l.duration_minutes) {
        totalMins += l.duration_minutes
      }
    })

    const totalHours = (totalMins / 60).toFixed(1) + 'h'

    let averageDailyDuration = '—'
    if (totalDates.size > 0 && totalMins > 0) {
      const avgMins = Math.round(totalMins / totalDates.size)
      if (avgMins < 60) {
        averageDailyDuration = `${avgMins} mins`
      } else {
        const h = Math.floor(avgMins / 60)
        const m = avgMins % 60
        averageDailyDuration = `${h}h ${m}m`
      }
    }

    // Last Check-In Timestamp
    const lastLog = logs[0] // Sorted by check_in_time desc
    let lastCheckIn = '—'
    if (lastLog && lastLog.check_in_time) {
      const d = new Date(lastLog.check_in_time)
      const datePart = lastLog.attendance_date
      const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      lastCheckIn = `${datePart} at ${timePart}`
    }

    // Date Range Filtering on Logs
    let filteredLogs = logs
    if (startDate) {
      filteredLogs = filteredLogs.filter((l) => l.attendance_date >= startDate)
    }
    if (endDate) {
      filteredLogs = filteredLogs.filter((l) => l.attendance_date <= endDate)
    }

    return {
      todayAttendance,
      weekPresentCount: weekDates.size,
      monthPresentCount: monthDates.size,
      totalDaysPresent: totalDates.size,
      totalHours,
      averageDailyDuration,
      lastCheckIn,
      logs: filteredLogs
    }
  } catch (err) {
    console.error('[trainerAttendanceService] Error fetching trainer profile attendance:', err)
    return {
      todayAttendance: 'Not Checked In',
      weekPresentCount: 0,
      monthPresentCount: 0,
      totalDaysPresent: 0,
      totalHours: '0.0h',
      averageDailyDuration: '—',
      lastCheckIn: '—',
      logs: []
    }
  }
}
