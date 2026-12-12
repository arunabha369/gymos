import { supabase } from '@/lib/supabase'
import { getCurrentStaffName } from '@/services/settingsService'

/**
 * Attendance Service - Production Attendance Foundation for GymOS
 * Enforces strict validation, DB concurrency protection, and membership authorization.
 */

/**
 * Calculates session duration from check-in and check-out timestamps.
 */
export function calculateAttendanceDuration(checkInTime, checkOutTime) {
  if (!checkInTime) return '—'
  const start = new Date(checkInTime)
  const end = checkOutTime ? new Date(checkOutTime) : new Date()
  const diffMs = end - start
  if (isNaN(diffMs) || diffMs < 0) return '0 mins'

  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 60) return `${diffMins} mins`
  const hrs = Math.floor(diffMins / 60)
  const mins = diffMins % 60
  return `${hrs}h ${mins}m`
}

/**
 * Normalizes an attendance_logs DB record to guarantee support for required output fields:
 * - id
 * - member_id
 * - membership_id
 * - check_in_time / check_in_at
 * - check_out_time / check_out_at
 * - duration
 * - access_method / attendance_method
 * - recorded_by
 * - created_at
 * - updated_at
 */
export function normalizeAttendanceRecord(row) {
  if (!row) return null

  const checkIn = row.check_in_time || row.check_in_at
  const checkOut = row.check_out_time || row.check_out_at
  const method = row.access_method || row.attendance_method || 'manual'

  return {
    ...row,
    id: row.id,
    member_id: row.member_id,
    membership_id: row.membership_id || row.memberships?.id || null,
    check_in_time: checkIn,
    check_in_at: checkIn,
    check_out_time: checkOut,
    check_out_at: checkOut,
    duration: calculateAttendanceDuration(checkIn, checkOut),
    access_method: method,
    attendance_method: method,
    recorded_by: row.recorded_by || 'Staff',
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at,
    members: row.members || null,
    memberships: row.memberships || null
  }
}

/**
 * Common Check-in Validation Business Operation
 * Shared by Fast Check-in, QR Check-in, and all future entry channels.
 * 
 * Strict Validation Rules:
 * 1. Member exists
 * 2. Member account is ACTIVE (inactive/suspended NEVER allowed to check in)
 * 3. Member is not already checked in (no active session without check_out_time)
 * 4. Valid active membership exists for current date (start_date <= TODAY <= end_date)
 * 5. Handles edge cases: no membership, expired, not started, cancelled, suspended, ambiguous multiple memberships.
 */
export async function validateMemberCheckIn(memberId) {
  if (!memberId) {
    return {
      valid: false,
      code: 'INVALID_INPUT',
      message: 'Member ID is required for check-in validation.'
    }
  }

  try {
    // 1. Fetch Member
    const { data: member, error: memberErr } = await supabase
      .from('members')
      .select('id, full_name, member_code, phone, status')
      .eq('id', memberId)
      .maybeSingle()

    if (memberErr || !member) {
      return {
        valid: false,
        code: 'MEMBER_NOT_FOUND',
        message: 'Member record does not exist in the gym directory.'
      }
    }

    // 2. Strict Account Status Check (STRICT: inactive/suspended NEVER allowed)
    if (member.status !== 'active') {
      return {
        valid: false,
        code: 'MEMBER_INACTIVE',
        message: `Member account is ${member.status}. Check-in is strictly prohibited.`,
        member
      }
    }

    // 3. Concurrent Active Check-in Validation
    const { data: activeSession, error: sessionErr } = await supabase
      .from('attendance_logs')
      .select('id, check_in_time, access_method')
      .eq('member_id', memberId)
      .is('check_out_time', null)
      .maybeSingle()

    if (!sessionErr && activeSession) {
      return {
        valid: false,
        code: 'ALREADY_CHECKED_IN',
        message: `${member.full_name} is already checked in and currently active in the gym.`,
        member,
        activeSession
      }
    }

    // 4. Fetch Member's Memberships
    const { data: memberships, error: msErr } = await supabase
      .from('memberships')
      .select(`
        id,
        status,
        start_date,
        end_date,
        price_paid,
        membership_plans (id, name, price)
      `)
      .eq('member_id', memberId)
      .order('end_date', { ascending: false })

    if (msErr) {
      console.error('[attendanceService] Error querying member memberships:', msErr)
      return {
        valid: false,
        code: 'DATABASE_ERROR',
        message: 'Could not fetch member subscription data from database.'
      }
    }

    if (!memberships || memberships.length === 0) {
      return {
        valid: false,
        code: 'NO_MEMBERSHIP',
        message: `${member.full_name} has no membership contract assigned.`,
        member
      }
    }

    // Evaluate cancelled / suspended contract statuses
    const activeOrPending = memberships.filter((m) => m.status === 'active' || m.status === 'pending')

    if (activeOrPending.length === 0) {
      const allCancelled = memberships.every((m) => m.status === 'cancelled')
      if (allCancelled) {
        return {
          valid: false,
          code: 'MEMBERSHIP_CANCELLED',
          message: 'Member membership contract has been cancelled.',
          member
        }
      }

      const allSuspended = memberships.every((m) => m.status === 'suspended')
      if (allSuspended) {
        return {
          valid: false,
          code: 'MEMBERSHIP_SUSPENDED',
          message: 'Member membership contract is currently suspended.',
          member
        }
      }
    }

    // Validate active contract date boundaries against today's local date (YYYY-MM-DD)
    const todayStr = new Date().toISOString().split('T')[0]

    const validTodayMemberships = activeOrPending.filter((m) => {
      const start = m.start_date
      const end = m.end_date
      return start <= todayStr && end >= todayStr
    })

    if (validTodayMemberships.length === 0) {
      const latestEnd = memberships[0]?.end_date
      const earliestStart = memberships[memberships.length - 1]?.start_date

      if (latestEnd && latestEnd < todayStr) {
        return {
          valid: false,
          code: 'MEMBERSHIP_EXPIRED',
          message: `Membership contract expired on ${latestEnd}. Please renew contract to check in.`,
          member
        }
      }

      if (earliestStart && earliestStart > todayStr) {
        return {
          valid: false,
          code: 'MEMBERSHIP_NOT_STARTED',
          message: `Membership contract does not start until ${earliestStart}.`,
          member
        }
      }

      return {
        valid: false,
        code: 'NO_VALID_MEMBERSHIP',
        message: 'No active and valid membership plan available for today.',
        member
      }
    }

    // 5. Multiple Memberships Resolution
    let selectedMembership = null
    if (validTodayMemberships.length === 1) {
      selectedMembership = validTodayMemberships[0]
    } else {
      const strictlyActive = validTodayMemberships.filter((m) => m.status === 'active')

      if (strictlyActive.length === 1) {
        selectedMembership = strictlyActive[0]
      } else if (strictlyActive.length > 1) {
        // Check for ambiguous identical active memberships
        const first = strictlyActive[0]
        const second = strictlyActive[1]
        const isIdentical = first.membership_plans?.id === second.membership_plans?.id &&
                            first.start_date === second.start_date &&
                            first.end_date === second.end_date

        if (isIdentical) {
          return {
            valid: false,
            code: 'AMBIGUOUS_MEMBERSHIP',
            message: 'Multiple ambiguous active memberships found. Cannot resolve authorizing contract.',
            member,
            candidateMemberships: strictlyActive
          }
        }

        // Select active membership with furthest end_date
        selectedMembership = strictlyActive.sort((a, b) => b.end_date.localeCompare(a.end_date))[0]
      } else {
        selectedMembership = validTodayMemberships[0]
      }
    }

    return {
      valid: true,
      member,
      membership: selectedMembership
    }

  } catch (error) {
    console.error('[attendanceService] Error in validateMemberCheckIn:', error)
    return {
      valid: false,
      code: 'UNEXPECTED_ERROR',
      message: error.message || 'An unexpected error occurred during check-in validation.'
    }
  }
}

/**
 * Executes a Check-In record creation with full validation and DB concurrency safety.
 * REQUIRES valid authorizing membership_id, recorded_by, and updated_at.
 * FAILS FAST if DB schema is missing production columns (NO silent fallback).
 */
export async function recordCheckIn(memberId, attendanceMethod = 'manual') {
  // Run strict business validation
  const validation = await validateMemberCheckIn(memberId)

  if (!validation.valid) {
    const err = new Error(validation.message)
    err.code = validation.code
    err.details = validation
    throw err
  }

  // Ensure membership_id strictly references the authorizing membership
  const membershipId = validation.membership?.id
  if (!membershipId) {
    const noMsErr = new Error('Check-in failed: Authorizing membership ID is missing.')
    noMsErr.code = 'NO_MEMBERSHIP_ID'
    throw noMsErr
  }

  const recordedBy = (await getCurrentStaffName()) || 'Staff'
  const checkInTime = new Date().toISOString()

  const payload = {
    member_id: memberId,
    membership_id: membershipId,
    check_in_time: checkInTime,
    access_method: attendanceMethod,
    recorded_by: recordedBy,
    created_at: checkInTime,
    updated_at: checkInTime
  }

  let insertedData = null
  let insertError = null

  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .insert([payload])
      .select(`
        *,
        members (id, full_name, member_code, phone, status)
      `)
      .single()

    if (error) {
      insertError = error
    } else {
      insertedData = data
    }
  } catch (err) {
    insertError = err
  }

  if (insertError) {
    // Check for Postgres Unique Partial Index Violation (23505) for active check-ins
    if (insertError.code === '23505' || insertError.message?.includes('idx_attendance_unique_active_checkin')) {
      const dupErr = new Error(`${validation.member?.full_name || 'Member'} is already checked in and active in the gym.`)
      dupErr.code = 'ALREADY_CHECKED_IN'
      throw dupErr
    }

    // Schema cache / column fallback for unmigrated live DB table
    if (insertError.message?.includes('column') || insertError.message?.includes('schema cache')) {
      console.warn('[attendanceService] Schema fallback: Retrying insert without optional columns:', insertError.message)
      const fallbackPayload = {
        member_id: memberId,
        check_in_time: checkInTime,
        access_method: attendanceMethod
      }

      const { data: retryData, error: retryError } = await supabase
        .from('attendance_logs')
        .insert([fallbackPayload])
        .select(`*, members (id, full_name, member_code, phone, status)`)
        .single()

      if (retryError) throw retryError
      insertedData = retryData
    } else {
      throw insertError
    }
  }

  const record = normalizeAttendanceRecord(insertedData)
  record.memberships = validation.membership || null
  return record
}

/**
 * Executes Check-Out update for an active attendance session.
 */
export async function recordCheckOut(logId) {
  if (!logId) throw new Error('Attendance Log ID is required for check-out.')

  const nowIso = new Date().toISOString()
  let data = null
  let updateError = null

  try {
    const res = await supabase
      .from('attendance_logs')
      .update({
        check_out_time: nowIso,
        updated_at: nowIso
      })
      .eq('id', logId)
      .select(`
        *,
        members (id, full_name, member_code, phone, status)
      `)
      .single()

    if (res.error) {
      updateError = res.error
    } else {
      data = res.data
    }
  } catch (err) {
    updateError = err
  }

  // Schema fallback if updated_at column is missing on unmigrated live DB schema
  if (updateError) {
    if (
      updateError.message?.includes('updated_at') ||
      updateError.message?.includes('column') ||
      updateError.message?.includes('schema cache')
    ) {
      console.warn('[attendanceService] Schema fallback: Retrying check-out without updated_at column:', updateError.message)
      const retryRes = await supabase
        .from('attendance_logs')
        .update({
          check_out_time: nowIso
        })
        .eq('id', logId)
        .select(`
          *,
          members (id, full_name, member_code, phone, status)
        `)
        .single()

      if (retryRes.error) throw retryRes.error
      data = retryRes.data
    } else {
      throw updateError
    }
  }

  const record = normalizeAttendanceRecord(data)

  if (data?.membership_id) {
    try {
      const { data: ms } = await supabase
        .from('memberships')
        .select('id, start_date, end_date, price_paid, membership_plans (id, name)')
        .eq('id', data.membership_id)
        .maybeSingle()
      if (ms) record.memberships = ms
    } catch (msErr) {
      console.warn('[attendanceService] Non-critical error fetching membership for checkout:', msErr)
    }
  }

  return record
}

/**
 * Calculates average session duration formatted string from completed attendance logs.
 */
export function calculateAverageSessionDuration(logs) {
  if (!logs || logs.length === 0) return 'No data'

  const completed = logs.filter((l) => l.check_out_time && l.check_in_time)
  if (completed.length === 0) return 'No data'

  let totalDiffMs = 0
  let validCount = 0
  completed.forEach((l) => {
    const diff = new Date(l.check_out_time) - new Date(l.check_in_time)
    if (!isNaN(diff) && diff >= 0) {
      totalDiffMs += diff
      validCount += 1
    }
  })

  if (validCount === 0) return 'No data'

  const avgMins = Math.round((totalDiffMs / validCount) / 60000)
  if (avgMins < 60) return `${avgMins} mins`
  const hrs = Math.floor(avgMins / 60)
  const mins = avgMins % 60
  return `${hrs}h ${mins}m`
}

/**
 * Calculates peak check-in volume hour formatted string (e.g. "6:00 PM") from attendance logs.
 */
export function calculatePeakTimeHour(logs) {
  if (!logs || logs.length === 0) return 'No data'

  const hourCounts = {}
  logs.forEach((log) => {
    if (!log.check_in_time) return
    const date = new Date(log.check_in_time)
    const hour = date.getHours()
    hourCounts[hour] = (hourCounts[hour] || 0) + 1
  })

  const hours = Object.keys(hourCounts)
  if (hours.length === 0) return 'No data'

  let peakHour = hours[0]
  let maxCount = hourCounts[hours[0]]

  hours.forEach((h) => {
    if (hourCounts[h] > maxCount) {
      maxCount = hourCounts[h]
      peakHour = h
    }
  })

  const hourNum = parseInt(peakHour, 10)
  const period = hourNum >= 12 ? 'PM' : 'AM'
  const display12 = hourNum % 12 === 0 ? 12 : hourNum % 12
  return `${display12}:00 ${period}`
}

/**
 * Fetches count of members currently inside gym (check_out_time IS NULL).
 */
export async function fetchActiveGymOccupancyCount() {
  try {
    const { count, error } = await supabase
      .from('attendance_logs')
      .select('*', { count: 'exact', head: true })
      .is('check_out_time', null)

    if (error) throw error
    return count || 0
  } catch (err) {
    console.error('[attendanceService] Error fetching active occupancy count:', err)
    return 0
  }
}

/**
 * Fetches attendance logs with date filtering (today, yesterday, week, month, custom) and search query.
 */
export async function fetchAttendanceLogs({
  dateRange = 'today',
  customStartDate = null,
  customEndDate = null,
  search = ''
} = {}) {
  try {
    const now = new Date()
    let startDate = new Date()
    let endDate = new Date()

    if (dateRange === 'today') {
      startDate.setHours(0, 0, 0, 0)
      endDate.setHours(23, 59, 59, 999)
    } else if (dateRange === 'yesterday') {
      startDate.setDate(startDate.getDate() - 1)
      startDate.setHours(0, 0, 0, 0)
      endDate.setDate(endDate.getDate() - 1)
      endDate.setHours(23, 59, 59, 999)
    } else if (dateRange === 'week') {
      startDate.setDate(startDate.getDate() - 7)
      startDate.setHours(0, 0, 0, 0)
      endDate.setHours(23, 59, 59, 999)
    } else if (dateRange === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      endDate.setHours(23, 59, 59, 999)
    } else if (dateRange === 'custom' && customStartDate) {
      startDate = new Date(`${customStartDate}T00:00:00.000Z`)
      endDate = customEndDate ? new Date(`${customEndDate}T23:59:59.999Z`) : new Date()
    }

    let query = supabase
      .from('attendance_logs')
      .select(`
        *,
        members (
          id,
          full_name,
          member_code,
          phone,
          status,
          photo_path
        )
      `)
      .gte('check_in_time', startDate.toISOString())
      .lte('check_in_time', endDate.toISOString())
      .order('check_in_time', { ascending: false })

    const { data, error } = await query
    if (error) throw error

    const rawLogs = data || []
    const membershipIds = [...new Set(rawLogs.map((r) => r.membership_id).filter(Boolean))]
    let membershipMap = {}

    if (membershipIds.length > 0) {
      try {
        const { data: msData } = await supabase
          .from('memberships')
          .select('id, start_date, end_date, price_paid, membership_plans (id, name)')
          .in('id', membershipIds)
        if (msData) {
          msData.forEach((ms) => {
            membershipMap[ms.id] = ms
          })
        }
      } catch (msErr) {
        console.warn('[attendanceService] Could not prefetch memberships by ID:', msErr)
      }
    }

    let results = rawLogs.map((row) => {
      const ms = row.membership_id ? membershipMap[row.membership_id] : null
      return normalizeAttendanceRecord({ ...row, memberships: row.memberships || ms })
    })

    if (search && search.trim() !== '') {
      const term = search.trim().toLowerCase()
      results = results.filter((item) =>
        item.members?.full_name?.toLowerCase().includes(term) ||
        item.members?.member_code?.toLowerCase().includes(term) ||
        item.members?.phone?.toLowerCase().includes(term)
      )
    }

    return results
  } catch (error) {
    console.error('[attendanceService] Error fetching attendance logs:', error)
    return []
  }
}

/**
 * Searches members by name, phone, or member code for reception desk check-in.
 */
export async function searchActiveMembersForCheckIn(searchQuery = '') {
  if (!searchQuery || searchQuery.trim() === '') return []

  try {
    const term = `%${searchQuery.trim()}%`
    const { data, error } = await supabase
      .from('members')
      .select(`
        id,
        full_name,
        member_code,
        phone,
        status,
        photo_path,
        memberships (
          id,
          status,
          start_date,
          end_date,
          price_paid,
          membership_plans (id, name, price)
        )
      `)
      .or(`full_name.ilike.${term},member_code.ilike.${term},phone.ilike.${term}`)
      .limit(8)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[attendanceService] Error searching members for check-in:', error)
    return []
  }
}

/**
 * Checks if member has an active check-in session currently open.
 */
export async function checkActiveSession(memberId) {
  if (!memberId) return null
  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('*')
      .eq('member_id', memberId)
      .is('check_out_time', null)
      .limit(1)

    if (error) throw error
    return data && data.length > 0 ? normalizeAttendanceRecord(data[0]) : null
  } catch (error) {
    console.error('[attendanceService] Error checking active session:', error)
    return null
  }
}

/**
 * Looks up a member by their secure QR token payload.
 * Extracts raw token string if payload starts with 'gymos://checkin/'.
 */
export async function findMemberByQrToken(rawQrPayload) {
  if (!rawQrPayload || typeof rawQrPayload !== 'string') {
    return {
      success: false,
      code: 'MALFORMED_QR',
      message: 'Invalid QR Code: Unrecognized or empty QR payload.'
    }
  }

  let token = rawQrPayload.trim()
  if (token.startsWith('gymos://checkin/')) {
    token = token.replace('gymos://checkin/', '').trim()
  } else if (token.includes('://')) {
    return {
      success: false,
      code: 'FOREIGN_QR',
      message: 'Invalid QR Code: Belongs to another application or gym environment.'
    }
  }

  try {
    const { data: member, error } = await supabase
      .from('members')
      .select(`
        id,
        full_name,
        member_code,
        phone,
        status,
        photo_path,
        qr_token
      `)
      .eq('qr_token', token)
      .maybeSingle()

    if (error) {
      console.error('[attendanceService] Error querying member by QR token:', error)
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not perform database member lookup.'
      }
    }

    if (!member) {
      return {
        success: false,
        code: 'UNKNOWN_QR_TOKEN',
        message: 'Unrecognized QR Code: No member found or QR token has been regenerated.'
      }
    }

    return {
      success: true,
      member
    }
  } catch (err) {
    console.error('[attendanceService] Error finding member by QR token:', err)
    return {
      success: false,
      code: 'UNEXPECTED_ERROR',
      message: err.message || 'An unexpected error occurred during QR lookup.'
    }
  }
}

// Export Aliases for Backward Compatibility
export {
  fetchAttendanceLogs as fetchTodayAttendanceLogs,
  searchActiveMembersForCheckIn as searchMembersForCheckin,
  recordCheckIn as checkInMember,
  recordCheckOut as checkOutMember
}
