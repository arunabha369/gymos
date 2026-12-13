import { supabase } from '@/lib/supabase'
import { readAllVisits } from '@/lib/reporting'
import {
  uploadMemberPhotoFile,
  deleteMemberPhotoFile,
  uploadMemberDocumentFile,
  deleteMemberDocumentFile
} from '@/services/storageService'
import { businessDate } from '@/lib/businessDate'

/**
 * Member Service - Handles CRUD for Members & Member Documents in a single-gym Supabase project
 */

export async function fetchMembers({ search = '', status = 'all', page = 1, limit = 10 } = {}) {
  try {
    let query = supabase
      .from('members')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`
      query = query.or(`full_name.ilike.${term},member_code.ilike.${term},phone.ilike.${term},email.ilike.${term}`)
    }

    const from = (page - 1) * limit
    const to = from + limit - 1
    query = query.range(from, to)

    const { data, count, error } = await query
    if (error) throw error

    return {
      members: data || [],
      totalCount: count || 0
    }
  } catch (error) {
    console.error('[memberService] Error fetching members:', error)
    return { members: [], totalCount: 0 }
  }
}

export async function fetchMemberById(memberId) {
  if (!memberId) return null

  try {
    // 1. Fetch base member record first
    const { data: member, error: memberError } = await supabase
      .from('members')
      .select('*')
      .eq('id', memberId)
      .single()

    if (memberError || !member) {
      console.error('[memberService] Member base query error:', memberError)
      return null
    }

    // 2. Fetch related tables independently so a missing/unmigrated child table never breaks the page
    const [docsRes, membershipsRes, paymentsRes, attendanceRes, appointmentsRes] = await Promise.allSettled([
      supabase.from('member_documents').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
      supabase.from('memberships').select('*, membership_plans(id, name, price, duration_days)').eq('member_id', memberId).order('created_at', { ascending: false }),
      supabase.from('payments').select('*, members(id, full_name, member_code, phone, email), memberships(*, membership_plans(id, name, price, duration_days))').eq('member_id', memberId).order('paid_at', { ascending: false }),
      readAllVisits((first, last) => supabase.from('attendance_logs')
        .select('id,check_in_time,check_out_time,access_method', { count: 'exact' })
        .eq('member_id', memberId).order('check_in_time', { ascending: false })
        .order('id', { ascending: false }).range(first, last)),
      supabase.from('appointments').select('*, trainers(id, name, specialization, profile_photo)').eq('member_id', memberId).order('appointment_date', { ascending: false })
    ])

    return {
      ...member,
      member_documents: docsRes.status === 'fulfilled' && docsRes.value.data ? docsRes.value.data : [],
      memberships: membershipsRes.status === 'fulfilled' && membershipsRes.value.data ? membershipsRes.value.data : [],
      payments: paymentsRes.status === 'fulfilled' && paymentsRes.value.data ? paymentsRes.value.data : [],
      attendance_logs: attendanceRes.status === 'fulfilled' ? attendanceRes.value : [],
      attendanceUnavailable: attendanceRes.status === 'rejected',
      appointments: appointmentsRes.status === 'fulfilled' && appointmentsRes.value.data ? appointmentsRes.value.data : []
    }
  } catch (error) {
    console.error('[memberService] Error fetching member by id:', error)
    return null
  }
}

export async function createMember(memberData) {
  const code = memberData.member_code || `GYM-${Math.floor(1000 + Math.random() * 9000)}`
  const qrToken = memberData.qr_token || `gymos-qr-${crypto.randomUUID()}`

  const payload = {
    member_code: code,
    full_name: memberData.full_name,
    email: memberData.email && memberData.email.trim() !== '' ? memberData.email.trim() : null,
    phone: memberData.phone,
    gender: memberData.gender || 'male',
    dob: memberData.dob || null,
    emergency_contact: memberData.emergency_contact || null,
    status: memberData.status || 'active',
    joined_date: memberData.joined_date || businessDate(),
    qr_token: qrToken
  }

  if (memberData.photo_path) {
    payload.photo_path = memberData.photo_path
  }

  try {
    const { data, error } = await supabase
      .from('members')
      .insert([payload])
      .select()
      .single()

    if (!error) return data

    // Schema fallback if qr_token column doesn't exist on unmigrated live DB table
    if (error.message?.includes("'qr_token'") || error.message?.includes('column')) {
      delete payload.qr_token
      const { data: retryData, error: retryError } = await supabase
        .from('members')
        .insert([payload])
        .select()
        .single()

      if (retryError) throw retryError
      return { ...retryData, qr_token: qrToken }
    }

    throw error
  } catch (err) {
    console.error('[memberService] Error creating member:', err)
    throw err
  }
}

export async function updateMember(memberId, memberData) {
  const payload = {
    updated_at: new Date().toISOString()
  }

  if ('full_name' in memberData && memberData.full_name !== undefined) payload.full_name = memberData.full_name
  if ('email' in memberData) payload.email = memberData.email && memberData.email.trim() !== '' ? memberData.email.trim() : null
  if ('phone' in memberData && memberData.phone !== undefined) payload.phone = memberData.phone
  if ('gender' in memberData && memberData.gender !== undefined) payload.gender = memberData.gender
  if ('dob' in memberData) payload.dob = memberData.dob || null
  if ('emergency_contact' in memberData) payload.emergency_contact = memberData.emergency_contact || null
  if ('status' in memberData && memberData.status !== undefined) payload.status = memberData.status
  if ('photo_path' in memberData) payload.photo_path = memberData.photo_path || null

  const { data, error } = await supabase
    .from('members')
    .update(payload)
    .eq('id', memberId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function archiveMember(memberId) {
  const { data, error } = await supabase
    .from('members')
    .update({ status: 'inactive', updated_at: new Date().toISOString() })
    .eq('id', memberId)
    .select()
    .single()

  if (error) throw error
  return data
}

// ====================================================================
// MEMBER PROFILE PHOTO HELPERS
// ====================================================================

export async function uploadAndSetMemberPhoto(memberId, file, oldPhotoPath = null) {
  // 1. Upload to Supabase Storage member-photos bucket
  const { path: newPhotoPath } = await uploadMemberPhotoFile(file, memberId)

  // 2. Update member DB record
  try {
    await updateMember(memberId, { photo_path: newPhotoPath })
  } catch (err) {
    // Rollback: delete uploaded file if DB update fails
    await deleteMemberPhotoFile(newPhotoPath)
    throw err
  }

  // 3. Clean up old photo file if it exists and is different
  if (oldPhotoPath && oldPhotoPath !== newPhotoPath) {
    await deleteMemberPhotoFile(oldPhotoPath)
  }

  return newPhotoPath
}

export async function removeMemberPhoto(memberId, currentPhotoPath) {
  if (!currentPhotoPath) return null

  // 1. Clear photo_path in DB
  await updateMember(memberId, { photo_path: null })

  // 2. Delete file from Storage
  await deleteMemberPhotoFile(currentPhotoPath)

  return null
}

// ====================================================================
// MEMBER DOCUMENTS HELPERS
// ====================================================================

export async function fetchMemberDocuments(memberId) {
  if (!memberId) return []

  try {
    const { data, error } = await supabase
      .from('member_documents')
      .select('*')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (err) {
    console.error('[memberService] Error fetching member documents:', err)
    return []
  }
}

export async function uploadMemberDocument(memberId, { file, documentName, documentType }) {
  if (!file || !memberId) throw new Error('File and member ID are required.')

  // 1. Upload file to Storage member-documents bucket
  const { path: filePath, fileName } = await uploadMemberDocumentFile(file, memberId)

  // 2. Insert metadata row into member_documents table
  try {
    const docPayload = {
      member_id: memberId,
      document_name: documentName || file.name,
      document_type: documentType || 'other',
      file_path: filePath,
      file_name: fileName,
      file_size: file.size,
      mime_type: file.type
    }

    const { data, error } = await supabase
      .from('member_documents')
      .insert([docPayload])
      .select()
      .single()

    if (error) throw error
    return data
  } catch (dbError) {
    // Rollback storage upload if DB insert fails
    await deleteMemberDocumentFile(filePath)
    throw dbError
  }
}

export async function deleteMemberDocument(documentId, filePath) {
  if (!documentId) return

  // 1. Delete DB record first
  const { error } = await supabase
    .from('member_documents')
    .delete()
    .eq('id', documentId)

  if (error) throw error

  // 2. Delete file from Storage
  if (filePath) {
    await deleteMemberDocumentFile(filePath)
  }
}

/**
 * Ensures a member has a valid qr_token assigned. If null, generates and saves one.
 */
export async function getOrGenerateMemberQrToken(member) {
  if (!member) return null
  if (member.qr_token) return member.qr_token

  try {
    const newToken = `gymos-qr-${crypto.randomUUID()}`
    const { data, error } = await supabase
      .from('members')
      .update({ qr_token: newToken, updated_at: new Date().toISOString() })
      .eq('id', member.id)
      .select('qr_token')
      .single()

    if (!error && data?.qr_token) {
      return data.qr_token
    }
  } catch (err) {
    console.warn('[memberService] Automatic QR token generation fallback:', err)
  }

  return `gymos-qr-${member.id.substring(0, 8)}-${Date.now()}`
}

/**
 * Regenerates a member's QR token.
 * Invalidates old QR token while preserving historical attendance logs.
 */
export async function regenerateMemberQrToken(memberId) {
  if (!memberId) throw new Error('Member ID is required to regenerate QR token.')

  const newToken = `gymos-qr-${crypto.randomUUID()}`
  const nowIso = new Date().toISOString()

  try {
    const { data, error } = await supabase
      .from('members')
      .update({
        qr_token: newToken,
        updated_at: nowIso
      })
      .eq('id', memberId)
      .select('id, qr_token')
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[memberService] Error regenerating member QR token:', error)
    throw error
  }
}
