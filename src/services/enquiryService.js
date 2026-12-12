import { supabase } from '@/lib/supabase'

/**
 * Enquiry Service - Single-gym Supabase project
 */

export async function fetchEnquiries({ status = 'all', search = '' } = {}) {
  try {
    let query = supabase
      .from('enquiries')
      .select(`
        id,
        name,
        phone,
        email,
        message,
        preferred_contact_method,
        status,
        notes,
        created_at,
        updated_at,
        membership_plans (id, name, price)
      `)
      .order('created_at', { ascending: false })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`
      query = query.or(`name.ilike.${term},phone.ilike.${term},email.ilike.${term}`)
    }

    const { data: rawEnquiries, error } = await query
    if (error) throw error

    const enquiryList = rawEnquiries || []
    if (enquiryList.length === 0) return []

    // Fetch members to detect leads that have already been converted to registered members
    const { data: members } = await supabase
      .from('members')
      .select('id, full_name, email, phone')

    const memberList = members || []

    const syncedEnquiries = enquiryList.map((e) => {
      // 1. Highest Priority: Exact email match
      let matchingMember = null
      if (e.email && e.email.trim() !== '') {
        matchingMember = memberList.find(
          (m) => m.email && m.email.toLowerCase().trim() === e.email.toLowerCase().trim()
        )
      }

      // 2. Second Priority: Exact full name match
      if (!matchingMember && e.name && e.name.trim() !== '') {
        matchingMember = memberList.find(
          (m) => m.full_name && m.full_name.toLowerCase().trim() === e.name.toLowerCase().trim()
        )
      }

      // 3. Third Priority: Phone number match
      if (!matchingMember && e.phone && e.phone.trim() !== '') {
        const cleanEnquiryPhone = e.phone.replace(/[^0-9]/g, '')
        matchingMember = memberList.find(
          (m) => m.phone && m.phone.replace(/[^0-9]/g, '') === cleanEnquiryPhone
        )
      }

      if (matchingMember) {
        if (e.status !== 'converted') {
          // Auto-sync database record asynchronously to converted
          updateEnquiryStatus(e.id, 'converted').catch(() => {})
        }
        return { ...e, status: 'converted', converted_member: matchingMember }
      }

      return e
    })

    return syncedEnquiries
  } catch (error) {
    console.error('[enquiryService] Error fetching enquiries:', error)
    return []
  }
}

export async function updateEnquiryStatus(enquiryId, status, notes = null) {
  try {
    const payload = {
      status,
      updated_at: new Date().toISOString()
    }

    if (notes !== null) {
      payload.notes = notes
    }

    const { data, error } = await supabase
      .from('enquiries')
      .update(payload)
      .eq('id', enquiryId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[enquiryService] Error updating enquiry status:', error)
    throw error
  }
}

export async function updateEnquiryNotes(enquiryId, notes) {
  try {
    const { data, error } = await supabase
      .from('enquiries')
      .update({ notes, updated_at: new Date().toISOString() })
      .eq('id', enquiryId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[enquiryService] Error updating enquiry notes:', error)
    throw error
  }
}

export async function createEnquiry(enquiryData) {
  try {
    const payload = {
      name: enquiryData.name,
      phone: enquiryData.phone,
      email: enquiryData.email || null,
      message: enquiryData.message || null,
      preferred_contact_method: enquiryData.preferred_contact_method || 'phone',
      plan_id: enquiryData.plan_id || null,
      status: enquiryData.status || 'new',
      notes: enquiryData.notes || null,
      created_at: new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('enquiries')
      .insert([payload])
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[enquiryService] Error creating enquiry:', error)
    throw error
  }
}
