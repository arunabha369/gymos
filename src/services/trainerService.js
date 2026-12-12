import { supabase } from '@/lib/supabase'

/**
 * Trainer & Appointments Service - Single-gym Supabase project
 */

export async function fetchTrainers({ search = '', status = 'all' } = {}) {
  try {
    let query = supabase
      .from('trainers')
      .select('*')
      .order('display_order', { ascending: true })

    if (status && status !== 'all') {
      if (status === 'public') {
        query = query.eq('show_on_website', true)
      } else {
        query = query.eq('status', status)
      }
    }

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`
      query = query.or(`name.ilike.${term},specialization.ilike.${term}`)
    }

    const { data: trainers, error } = await query
    if (error) throw error

    const trainerList = trainers || []
    if (trainerList.length === 0) return []

    // Fetch all appointments to compute real operational metrics per trainer
    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const firstDayOfMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    const { data: allAppts } = await supabase
      .from('appointments')
      .select('id, trainer_id, appointment_date, start_time, end_time, status')

    const appointmentsList = allAppts || []

    return trainerList.map((t) => {
      const trainerAppts = appointmentsList.filter((a) => a.trainer_id === t.id)

      const todaySessions = trainerAppts.filter(
        (a) => a.appointment_date === todayStr && a.status !== 'cancelled'
      ).length

      const upcomingSessions = trainerAppts.filter(
        (a) => a.appointment_date >= todayStr && a.status === 'scheduled'
      ).length

      const completedSessions = trainerAppts.filter((a) => a.status === 'completed').length
      const cancelledSessions = trainerAppts.filter((a) => a.status === 'cancelled').length
      const noShowSessions = trainerAppts.filter((a) => a.status === 'no_show').length

      const monthSessions = trainerAppts.filter(
        (a) => a.appointment_date >= firstDayOfMonthStr && a.status !== 'cancelled'
      ).length

      // Calculate total completed training hours
      let totalMins = 0
      trainerAppts
        .filter((a) => a.status === 'completed')
        .forEach((a) => {
          if (a.start_time && a.end_time) {
            const [h1, m1] = a.start_time.split(':').map(Number)
            const [h2, m2] = a.end_time.split(':').map(Number)
            const diff = (h2 * 60 + m2) - (h1 * 60 + m1)
            totalMins += diff > 0 ? diff : 60
          } else {
            totalMins += 60
          }
        })

      const totalTrainingHours = (totalMins / 60).toFixed(1)

      return {
        ...t,
        todaySessions,
        upcomingSessions,
        completedSessions,
        cancelledSessions,
        noShowSessions,
        monthSessions,
        totalTrainingHours
      }
    })
  } catch (error) {
    console.error('[trainerService] Error fetching trainers:', error)
    return []
  }
}

export const DEFAULT_WEEKLY_SCHEDULE = {
  monday: { is_available: true, start_time: '09:00', end_time: '18:00', has_break: true, break_start: '13:00', break_end: '14:00' },
  tuesday: { is_available: true, start_time: '09:00', end_time: '18:00', has_break: true, break_start: '13:00', break_end: '14:00' },
  wednesday: { is_available: true, start_time: '09:00', end_time: '18:00', has_break: true, break_start: '13:00', break_end: '14:00' },
  thursday: { is_available: true, start_time: '09:00', end_time: '18:00', has_break: true, break_start: '13:00', break_end: '14:00' },
  friday: { is_available: true, start_time: '09:00', end_time: '18:00', has_break: true, break_start: '13:00', break_end: '14:00' },
  saturday: { is_available: true, start_time: '09:00', end_time: '14:00', has_break: false, break_start: '', break_end: '' },
  sunday: { is_available: false, start_time: '09:00', end_time: '18:00', has_break: false, break_start: '', break_end: '' }
}

export function validateTrainerAvailability(trainer, apptDate, startTime, endTime) {
  if (!trainer) throw new Error('Trainer record is required for availability validation.')

  // 1. Is trainer active?
  if (trainer.status !== 'active') {
    throw new Error(`Booking Blocked: "${trainer.name}" is currently inactive/on leave and cannot receive new appointment bookings.`)
  }

  // Read weekly schedule
  const schedule = trainer.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE
  if (!schedule) return true

  // Parse day of week
  const dateObj = new Date(apptDate + 'T00:00:00')
  const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const dayName = dayKeys[dateObj.getDay()]
  const daySchedule = schedule[dayName]

  if (!daySchedule) return true

  const dayCap = dayName.charAt(0).toUpperCase() + dayName.slice(1)

  // 2. Is trainer available on this day?
  if (daySchedule.is_available === false) {
    throw new Error(`Trainer is unavailable during this time (${trainer.name} is off on ${dayCap}s).`)
  }

  const shiftStart = daySchedule.start_time || '00:00'
  const shiftEnd = daySchedule.end_time || '23:59'

  // 3. Starts before working hours?
  if (startTime < shiftStart) {
    throw new Error(`Trainer is unavailable during this time. ${trainer.name}'s working hours on ${dayCap} start at ${shiftStart}.`)
  }

  // 4. Ends after working hours?
  if (endTime > shiftEnd) {
    throw new Error(`Trainer is unavailable during this time. ${trainer.name}'s working hours on ${dayCap} end at ${shiftEnd}.`)
  }

  // 5. Overlaps a break?
  if (daySchedule.has_break && daySchedule.break_start && daySchedule.break_end) {
    const bStart = daySchedule.break_start
    const bEnd = daySchedule.break_end

    // Overlap check: startTime < bEnd AND endTime > bStart
    if (startTime < bEnd && endTime > bStart) {
      throw new Error(`Trainer is unavailable during this time. ${trainer.name} is on break from ${bStart} to ${bEnd}.`)
    }
  }

  return true
}

export async function createTrainer(trainerData) {
  const payload = {
    name: trainerData.name,
    tagline: trainerData.tagline || null,
    phone: trainerData.phone || null,
    email: trainerData.email || null,
    gender: trainerData.gender || null,
    dob: trainerData.dob || null,
    bio: trainerData.bio || null,
    specialization: trainerData.specialization || null,
    expertise: trainerData.expertise || null,
    certifications: trainerData.certifications || null,
    availability: trainerData.availability || null,
    joining_date: trainerData.joining_date || null,
    weekly_schedule: trainerData.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE,
    experience_years: Number(trainerData.experience_years) || 0,
    profile_photo: trainerData.profile_photo || null,
    show_on_website: Boolean(trainerData.show_on_website),
    display_order: Number(trainerData.display_order) || 0,
    status: trainerData.status || 'active'
  }

  let currentPayload = { ...payload }
  let lastError = null

  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase
      .from('trainers')
      .insert([currentPayload])
      .select()
      .single()

    if (!error) return data

    lastError = error
    if (error.code === 'PGRST204') {
      const match = error.message?.match(/Could not find the '([^']+)' column/)
      if (match && match[1] && currentPayload[match[1]] !== undefined) {
        console.warn(`[trainerService] Column '${match[1]}' missing in database, retrying without it...`)
        delete currentPayload[match[1]]
        continue
      }
    }
    throw error
  }
  throw lastError
}

export async function updateTrainer(trainerId, trainerData) {
  const payload = {
    name: trainerData.name,
    tagline: trainerData.tagline || null,
    phone: trainerData.phone || null,
    email: trainerData.email || null,
    gender: trainerData.gender || null,
    dob: trainerData.dob || null,
    bio: trainerData.bio || null,
    specialization: trainerData.specialization || null,
    expertise: trainerData.expertise || null,
    certifications: trainerData.certifications || null,
    availability: trainerData.availability || null,
    joining_date: trainerData.joining_date || null,
    weekly_schedule: trainerData.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE,
    experience_years: Number(trainerData.experience_years) || 0,
    profile_photo: trainerData.profile_photo || null,
    show_on_website: Boolean(trainerData.show_on_website),
    display_order: Number(trainerData.display_order) || 0,
    status: trainerData.status || 'active',
    updated_at: new Date().toISOString()
  }

  let currentPayload = { ...payload }
  let lastError = null

  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase
      .from('trainers')
      .update(currentPayload)
      .eq('id', trainerId)
      .select()
      .single()

    if (!error) return data

    lastError = error
    if (error.code === 'PGRST204') {
      const match = error.message?.match(/Could not find the '([^']+)' column/)
      if (match && match[1] && currentPayload[match[1]] !== undefined) {
        console.warn(`[trainerService] Column '${match[1]}' missing in database, retrying without it...`)
        delete currentPayload[match[1]]
        continue
      }
    }
    throw error
  }
  throw lastError
}

export async function toggleTrainerWebsiteShowcase(trainerId, showOnWebsite) {
  const { data, error } = await supabase
    .from('trainers')
    .update({ show_on_website: showOnWebsite, updated_at: new Date().toISOString() })
    .eq('id', trainerId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function toggleTrainerStatus(trainerId, currentStatus) {
  const newStatus = currentStatus === 'active' ? 'inactive' : 'active'
  const { data, error } = await supabase
    .from('trainers')
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq('id', trainerId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function fetchAppointments({ dateFilter = '', status = 'all' } = {}) {
  try {
    let query = supabase
      .from('appointments')
      .select(`
        id,
        member_id,
        trainer_id,
        appointment_date,
        start_time,
        end_time,
        type,
        status,
        notes,
        created_at,
        members (id, full_name, member_code, phone, email, photo_path),
        trainers (id, name, specialization, profile_photo)
      `)
      .order('appointment_date', { ascending: true })

    if (dateFilter) {
      query = query.eq('appointment_date', dateFilter)
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    const { data, error } = await query
    
    if (error || !data || data.length === 0) {
      console.warn('[trainerService] Join query returned error or null, using direct hydration fallback:', error)

      let rawQuery = supabase
        .from('appointments')
        .select('*')
        .order('appointment_date', { ascending: true })

      if (dateFilter) rawQuery = rawQuery.eq('appointment_date', dateFilter)
      if (status && status !== 'all') rawQuery = rawQuery.eq('status', status)

      const { data: rawAppts, error: rawErr } = await rawQuery
      if (rawErr) throw rawErr

      // Manual hydration of members and trainers
      const { data: memberList } = await supabase.from('members').select('id, full_name, member_code, phone, email, photo_path')
      const { data: trainerList } = await supabase.from('trainers').select('id, name, specialization, profile_photo')

      const memberMap = new Map((memberList || []).map((m) => [m.id, m]))
      const trainerMap = new Map((trainerList || []).map((t) => [t.id, t]))

      return (rawAppts || []).map((a) => ({
        ...a,
        members: memberMap.get(a.member_id) || null,
        trainers: trainerMap.get(a.trainer_id) || null
      }))
    }

    return data || []
  } catch (error) {
    console.error('[trainerService] Error fetching appointments:', error)
    return []
  }
}

export function formatTimeAmPm(timeStr) {
  if (!timeStr) return ''
  const parts = timeStr.split(':')
  let hours = parseInt(parts[0], 10)
  const minutes = parts[1] || '00'
  const ampm = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12
  hours = hours ? hours : 12
  return `${hours.toString().padStart(2, '0')}:${minutes} ${ampm}`
}

export async function createAppointment(apptData) {
  // 1. Check Member exists & status
  const { data: member, error: mErr } = await supabase
    .from('members')
    .select('id, full_name, status')
    .eq('id', apptData.member_id)
    .single()

  if (mErr || !member) {
    throw new Error('Member Error: Selected gym member could not be found.')
  }

  if (member.status !== 'active') {
    throw new Error(`Booking Blocked: Member "${member.full_name}" is currently inactive or suspended.`)
  }

  // 2. Check Member has active membership contract
  const todayStr = new Date().toISOString().split('T')[0]
  const { data: activeContracts } = await supabase
    .from('memberships')
    .select('id, end_date')
    .eq('member_id', apptData.member_id)
    .gte('end_date', todayStr)
    .limit(1)

  if (!activeContracts || activeContracts.length === 0) {
    throw new Error(`Booking Blocked: Member "${member.full_name}" does not have an active membership contract.`)
  }

  // 3. Check Trainer exists & status
  const { data: targetTrainer, error: tErr } = await supabase
    .from('trainers')
    .select('*')
    .eq('id', apptData.trainer_id)
    .single()

  if (tErr || !targetTrainer) {
    throw new Error('Trainer Error: Selected trainer could not be found.')
  }

  if (targetTrainer.status !== 'active') {
    throw new Error(`Booking Blocked: Trainer "${targetTrainer.name}" is currently inactive/on leave.`)
  }

  // 4. Check Date is valid & not in the past
  if (!apptData.appointment_date || isNaN(Date.parse(apptData.appointment_date))) {
    throw new Error('Invalid Date: Please select a valid appointment date.')
  }

  const now = new Date()
  const apptStartDateTime = new Date(`${apptData.appointment_date}T${apptData.start_time}:00`)
  if (apptStartDateTime < now) {
    throw new Error('Booking Blocked: Cannot schedule appointments in the past.')
  }

  // 5. Check Start time < End time
  if (apptData.start_time >= apptData.end_time) {
    throw new Error('Invalid Time Window: Session start time must be earlier than end time.')
  }

  // 6. Validate Trainer Working Hours, Days Off & Breaks
  validateTrainerAvailability(
    targetTrainer,
    apptData.appointment_date,
    apptData.start_time,
    apptData.end_time
  )

  // 7. Check Trainer Overlapping Double Booking
  const { data: trainerConflicts } = await supabase
    .from('appointments')
    .select('start_time, end_time')
    .eq('trainer_id', apptData.trainer_id)
    .eq('appointment_date', apptData.appointment_date)
    .neq('status', 'cancelled')
    .lt('start_time', apptData.end_time)
    .gt('end_time', apptData.start_time)
    .limit(1)

  if (trainerConflicts && trainerConflicts.length > 0) {
    const c = trainerConflicts[0]
    throw new Error(`Trainer is already booked from ${formatTimeAmPm(c.start_time)} to ${formatTimeAmPm(c.end_time)}.`)
  }

  // 8. Check Member Overlapping Double Booking
  const { data: memberConflicts } = await supabase
    .from('appointments')
    .select('start_time, end_time')
    .eq('member_id', apptData.member_id)
    .eq('appointment_date', apptData.appointment_date)
    .neq('status', 'cancelled')
    .lt('start_time', apptData.end_time)
    .gt('end_time', apptData.start_time)
    .limit(1)

  if (memberConflicts && memberConflicts.length > 0) {
    const c = memberConflicts[0]
    throw new Error(`Member already has another session during this time (from ${formatTimeAmPm(c.start_time)} to ${formatTimeAmPm(c.end_time)}).`)
  }

  // Insert Appointment Record
  const payload = {
    member_id: apptData.member_id,
    trainer_id: apptData.trainer_id,
    appointment_date: apptData.appointment_date,
    start_time: apptData.start_time,
    end_time: apptData.end_time,
    type: apptData.type || 'personal_training',
    status: apptData.status || 'scheduled',
    notes: apptData.notes || null,
    created_by: apptData.created_by || 'Admin Staff'
  }

  let data = null
  let error = null

  const res1 = await supabase
    .from('appointments')
    .insert([payload])
    .select()
    .single()

  if (res1.error && res1.error.message?.includes('created_by')) {
    const fallbackPayload = { ...payload }
    delete fallbackPayload.created_by
    const res2 = await supabase
      .from('appointments')
      .insert([fallbackPayload])
      .select()
      .single()

    data = res2.data
    error = res2.error
  } else {
    data = res1.data
    error = res1.error
  }

  if (error) {
    console.error('[trainerService] Error creating appointment:', error)
    if (error.message?.includes('tenant_id')) {
      throw new Error('Database Schema Error: Legacy tenant_id column detected on appointments table. Please run the provided SQL migration in Supabase SQL editor.')
    }
    throw error
  }

  // Phase 10: Log Notification Event Queue records (Zero cost, no external API)
  logAppointmentNotificationEvent({
    appointment_id: data.id,
    member_id: data.member_id,
    trainer_id: data.trainer_id,
    event_type: 'appointment_created',
    event_data: {
      member_name: member.full_name,
      trainer_name: targetTrainer.name,
      appointment_date: data.appointment_date,
      start_time: data.start_time,
      end_time: data.end_time,
      type: data.type
    }
  })

  // Schedule upcoming session reminder event 24h prior
  const reminderTime = new Date(`${data.appointment_date}T${data.start_time}:00`)
  reminderTime.setHours(reminderTime.getHours() - 24)

  logAppointmentNotificationEvent({
    appointment_id: data.id,
    member_id: data.member_id,
    trainer_id: data.trainer_id,
    event_type: 'upcoming_session',
    scheduled_for: reminderTime > new Date() ? reminderTime.toISOString() : new Date().toISOString(),
    event_data: {
      member_name: member.full_name,
      trainer_name: targetTrainer.name,
      appointment_date: data.appointment_date,
      start_time: data.start_time
    }
  })

  return data
}

export async function cancelAppointment(apptId, { reason = 'Member requested', cancelled_by = 'Admin Staff' } = {}) {
  const { data, error } = await supabase
    .from('appointments')
    .update({
      status: 'cancelled',
      cancellation_reason: reason,
      cancelled_at: new Date().toISOString(),
      cancelled_by: cancelled_by,
      updated_at: new Date().toISOString()
    })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error

  // Log appointment_cancelled notification event
  logAppointmentNotificationEvent({
    appointment_id: data.id,
    member_id: data.member_id,
    trainer_id: data.trainer_id,
    event_type: 'appointment_cancelled',
    event_data: {
      reason,
      cancelled_by,
      cancelled_at: data.cancelled_at
    }
  })

  return data
}

export async function rescheduleAppointment(
  apptId,
  { appointment_date, start_time, end_time, trainer_id = null, rescheduled_by = 'Admin Staff' }
) {
  // 1. Fetch existing appointment record
  const { data: existing, error: fetchErr } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', apptId)
    .single()

  if (fetchErr || !existing) throw new Error('Appointment Error: Existing session record not found.')

  const targetTrainerId = trainer_id || existing.trainer_id

  // 2. Validate Member active status & membership validity
  const { data: member, error: mErr } = await supabase
    .from('members')
    .select('id, full_name, status')
    .eq('id', existing.member_id)
    .single()

  if (mErr || !member) throw new Error('Member Error: Gym member not found.')
  if (member.status !== 'active') throw new Error(`Booking Blocked: Member "${member.full_name}" is currently inactive.`)

  const todayStr = new Date().toISOString().split('T')[0]
  const { data: activeContracts } = await supabase
    .from('memberships')
    .select('id, end_date')
    .eq('member_id', existing.member_id)
    .gte('end_date', todayStr)
    .limit(1)

  if (!activeContracts || activeContracts.length === 0) {
    throw new Error(`Booking Blocked: Member "${member.full_name}" does not have an active membership contract.`)
  }

  // 3. Validate Trainer active status & working hours availability
  const { data: targetTrainer, error: tErr } = await supabase
    .from('trainers')
    .select('*')
    .eq('id', targetTrainerId)
    .single()

  if (tErr || !targetTrainer) throw new Error('Trainer Error: Target trainer not found.')
  if (targetTrainer.status !== 'active') throw new Error(`Booking Blocked: Trainer "${targetTrainer.name}" is currently inactive/on leave.`)

  // 4. Validate Date is valid & not in the past
  if (!appointment_date || isNaN(Date.parse(appointment_date))) {
    throw new Error('Invalid Date: Please select a valid appointment date.')
  }

  const now = new Date()
  const apptStartDateTime = new Date(`${appointment_date}T${start_time}:00`)
  if (apptStartDateTime < now) {
    throw new Error('Booking Blocked: Cannot reschedule appointments to a past date/time.')
  }

  // 5. Validate Start time < End time
  if (start_time >= end_time) {
    throw new Error('Invalid Time Window: Session start time must be earlier than end time.')
  }

  // 6. Validate Trainer Working Hours, Days Off & Breaks
  validateTrainerAvailability(targetTrainer, appointment_date, start_time, end_time)

  // 7. Check Trainer Double Booking (excluding current apptId)
  const { data: trainerConflicts } = await supabase
    .from('appointments')
    .select('start_time, end_time')
    .eq('trainer_id', targetTrainerId)
    .eq('appointment_date', appointment_date)
    .neq('id', apptId)
    .neq('status', 'cancelled')
    .lt('start_time', end_time)
    .gt('end_time', start_time)
    .limit(1)

  if (trainerConflicts && trainerConflicts.length > 0) {
    const c = trainerConflicts[0]
    throw new Error(`Trainer is already booked from ${formatTimeAmPm(c.start_time)} to ${formatTimeAmPm(c.end_time)}.`)
  }

  // 8. Check Member Double Booking (excluding current apptId)
  const { data: memberConflicts } = await supabase
    .from('appointments')
    .select('start_time, end_time')
    .eq('member_id', existing.member_id)
    .eq('appointment_date', appointment_date)
    .neq('id', apptId)
    .neq('status', 'cancelled')
    .lt('start_time', end_time)
    .gt('end_time', start_time)
    .limit(1)

  if (memberConflicts && memberConflicts.length > 0) {
    const c = memberConflicts[0]
    throw new Error(`Member already has another session during this time (from ${formatTimeAmPm(c.start_time)} to ${formatTimeAmPm(c.end_time)}).`)
  }

  // Record audit history before overwriting
  const rescheduledFromHistory = {
    date: existing.appointment_date,
    start_time: existing.start_time,
    end_time: existing.end_time,
    trainer_id: existing.trainer_id
  }

  const { data, error } = await supabase
    .from('appointments')
    .update({
      appointment_date,
      start_time,
      end_time,
      trainer_id: targetTrainerId,
      status: 'scheduled',
      rescheduled_from: rescheduledFromHistory,
      rescheduled_at: new Date().toISOString(),
      rescheduled_by,
      updated_at: new Date().toISOString()
    })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error

  // Log appointment_rescheduled event
  logAppointmentNotificationEvent({
    appointment_id: data.id,
    member_id: data.member_id,
    trainer_id: data.trainer_id,
    event_type: 'appointment_rescheduled',
    event_data: {
      previous_date: existing.appointment_date,
      previous_start_time: existing.start_time,
      new_date: data.appointment_date,
      new_start_time: data.start_time,
      rescheduled_by
    }
  })

  return data
}

export async function fetchMemberContext(memberId) {
  if (!memberId) return null

  try {
    // 1. Fetch member basic profile
    const { data: member, error: mErr } = await supabase
      .from('members')
      .select('id, full_name, member_code, phone, email, photo_path, status')
      .eq('id', memberId)
      .single()

    if (mErr || !member) {
      console.warn('[trainerService] Member basic profile query error:', mErr)
      return null
    }

    // 2. Fetch active membership contract
    const todayStr = new Date().toISOString().split('T')[0]
    const { data: contracts } = await supabase
      .from('memberships')
      .select(`
        id,
        start_date,
        end_date,
        status,
        membership_plans (name)
      `)
      .eq('member_id', memberId)
      .order('end_date', { ascending: false })
      .limit(1)

    const activeContract = contracts && contracts.length > 0 ? contracts[0] : null
    let membershipStatus = 'No Contract'
    let planName = 'None'
    let expiryText = 'N/A'

    if (activeContract) {
      planName = activeContract.membership_plans?.name || 'Membership Plan'
      const endDate = new Date(activeContract.end_date)
      const today = new Date(todayStr)
      const diffDays = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24))

      if (diffDays > 7) membershipStatus = 'Active'
      else if (diffDays > 0) membershipStatus = 'Expiring'
      else membershipStatus = 'Expired'

      expiryText = `${activeContract.end_date} (${diffDays > 0 ? diffDays + ' days left' : 'Expired'})`
    }

    // 3. Count completed sessions
    const { count: completedSessionsCount } = await supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('member_id', memberId)
      .eq('status', 'completed')

    // 4. Fetch last appointment
    const { data: lastAppt } = await supabase
      .from('appointments')
      .select('appointment_date, start_time')
      .eq('member_id', memberId)
      .order('appointment_date', { ascending: false })
      .limit(2)

    const prevAppt = lastAppt && lastAppt.length > 1 ? lastAppt[1] : (lastAppt && lastAppt.length > 0 ? lastAppt[0] : null)

    return {
      ...member,
      planName,
      membershipStatus,
      expiryText,
      completedSessionsCount: completedSessionsCount || 0,
      lastAppointment: prevAppt ? `${prevAppt.appointment_date} (${formatTimeAmPm(prevAppt.start_time)})` : 'First Session'
    }
  } catch (error) {
    console.error('[trainerService] Error fetching member context:', error)
    return null
  }
}

export async function completeAppointment(
  apptId,
  { notes = '', progress_observations = '', recommendations = '', follow_up_notes = '', completed_by = 'Staff' } = {}
) {
  const { data, error } = await supabase
    .from('appointments')
    .update({
      status: 'completed',
      notes,
      progress_observations,
      recommendations,
      follow_up_notes,
      completed_at: new Date().toISOString(),
      completed_by,
      updated_at: new Date().toISOString()
    })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function markNoShowAppointment(apptId, { no_show_by = 'Staff' } = {}) {
  const { data, error } = await supabase
    .from('appointments')
    .update({
      status: 'no_show',
      no_show_at: new Date().toISOString(),
      no_show_by,
      updated_at: new Date().toISOString()
    })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateSessionNotes(
  apptId,
  { notes = '', progress_observations = '', recommendations = '', follow_up_notes = '' } = {}
) {
  const { data, error } = await supabase
    .from('appointments')
    .update({
      notes,
      progress_observations,
      recommendations,
      follow_up_notes,
      updated_at: new Date().toISOString()
    })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function fetchMemberTrainerHistory(memberId) {
  if (!memberId) {
    return { currentTrainer: null, previousTrainers: [], upcomingSessions: [], completedSessions: [], cancelledSessions: [] }
  }

  try {
    const { data: appointments } = await supabase
      .from('appointments')
      .select(`
        id,
        appointment_date,
        start_time,
        end_time,
        type,
        status,
        notes,
        trainers (id, name, specialization, profile_photo, phone)
      `)
      .eq('member_id', memberId)
      .order('appointment_date', { ascending: false })

    const list = appointments || []
    const todayStr = new Date().toISOString().split('T')[0]

    const upcomingSessions = list.filter((a) => a.appointment_date >= todayStr && a.status === 'scheduled')
    const completedSessions = list.filter((a) => a.status === 'completed')
    const cancelledSessions = list.filter((a) => a.status === 'cancelled')

    // Current trainer is the trainer from the latest upcoming or most recent active session
    const currentTrainer = upcomingSessions.length > 0
      ? upcomingSessions[0].trainers
      : (list.length > 0 ? list[0].trainers : null)

    // Previous trainers: distinct trainers from completed sessions
    const trainerMap = new Map()
    completedSessions.forEach((a) => {
      if (a.trainers?.id && !trainerMap.has(a.trainers.id)) {
        trainerMap.set(a.trainers.id, a.trainers)
      }
    })
    const previousTrainers = Array.from(trainerMap.values())

    return {
      currentTrainer,
      previousTrainers,
      upcomingSessions,
      completedSessions,
      cancelledSessions,
      totalSessionsCount: list.length
    }
  } catch (error) {
    console.error('[trainerService] Error fetching member trainer history:', error)
    return { currentTrainer: null, previousTrainers: [], upcomingSessions: [], completedSessions: [], cancelledSessions: [] }
  }
}

export async function fetchTrainerMemberSchedule(trainerId) {
  if (!trainerId) {
    return { scheduledMembers: [], todayAppointments: [], upcomingAppointments: [], recentAppointments: [] }
  }

  try {
    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    const { data: appointments } = await supabase
      .from('appointments')
      .select(`
        id,
        appointment_date,
        start_time,
        end_time,
        type,
        status,
        notes,
        members (id, full_name, member_code, phone, photo_path, status)
      `)
      .eq('trainer_id', trainerId)
      .order('appointment_date', { ascending: true })

    const list = appointments || []

    const todayAppointments = list
      .filter((a) => a.appointment_date === todayStr && a.status !== 'cancelled')
      .sort((a, b) => a.start_time.localeCompare(b.start_time))

    const upcomingAppointments = list
      .filter((a) => a.appointment_date >= todayStr && a.status === 'scheduled')
      .sort((a, b) => a.appointment_date.localeCompare(b.appointment_date) || a.start_time.localeCompare(b.start_time))

    const recentAppointments = list
      .filter((a) => a.status === 'completed' || a.status === 'cancelled')
      .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))

    // Scheduled members: distinct members with upcoming scheduled sessions
    const memberMap = new Map()
    upcomingAppointments.forEach((a) => {
      if (a.members?.id && !memberMap.has(a.members.id)) {
        memberMap.set(a.members.id, a.members)
      }
    })
    const scheduledMembers = Array.from(memberMap.values())

    return {
      scheduledMembers,
      todayAppointments,
      upcomingAppointments,
      recentAppointments
    }
  } catch (error) {
    console.error('[trainerService] Error fetching trainer member schedule:', error)
    return { scheduledMembers: [], todayAppointments: [], upcomingAppointments: [], recentAppointments: [] }
  }
}

export async function logAppointmentNotificationEvent({
  appointment_id = null,
  member_id = null,
  trainer_id = null,
  event_type,
  scheduled_for = new Date().toISOString(),
  event_data = {}
}) {
  try {
    const payload = {
      appointment_id,
      member_id,
      trainer_id,
      event_type,
      scheduled_for,
      event_data
    }

    const { data, error } = await supabase
      .from('appointment_notifications')
      .insert([payload])
      .select()

    if (error) {
      console.warn('[trainerService] Notification Event log warning:', error.message)
    }
    return data
  } catch (err) {
    console.warn('[trainerService] Failed to log notification event:', err)
    return null
  }
}

export async function fetchAppointmentNotifications({ appointment_id = null, limit = 20 } = {}) {
  try {
    let query = supabase
      .from('appointment_notifications')
      .select(`
        id,
        event_type,
        status,
        scheduled_for,
        event_data,
        created_at,
        members (full_name, phone),
        trainers (name)
      `)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (appointment_id) {
      query = query.eq('appointment_id', appointment_id)
    }

    const { data, error } = await query
    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[trainerService] Error fetching notifications log:', error)
    return []
  }
}

export async function updateAppointmentStatus(apptId, status) {
  const { data, error } = await supabase
    .from('appointments')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', apptId)
    .select()
    .single()

  if (error) throw error
  return data
}

export { toggleTrainerWebsiteShowcase as toggleTrainerPublic }
