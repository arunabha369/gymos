import { supabase } from '@/lib/supabase'

/**
 * Plan Service - Handles CRUD for Membership Plans in single-gym Supabase project
 */

export async function fetchPlans({ search = '', status = 'all', publicOnly = false } = {}) {
  try {
    let query = supabase
      .from('membership_plans')
      .select('*')
      .order('display_order', { ascending: true })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (publicOnly) {
      query = query.eq('is_public', true)
    }

    if (search && search.trim() !== '') {
      query = query.ilike('name', `%${search.trim()}%`)
    }

    const { data, error } = await query
    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[planService] Error fetching plans:', error)
    return []
  }
}

export async function createPlan(planData) {
  const featuresArray = Array.isArray(planData.features)
    ? planData.features
    : typeof planData.features === 'string'
    ? planData.features.split(',').map((f) => f.trim()).filter(Boolean)
    : []

  const payload = {
    name: planData.name,
    price: Number(planData.price) || 0,
    duration_days: Number(planData.duration_days) || 30,
    description: planData.description || null,
    features: featuresArray,
    is_public: Boolean(planData.is_public),
    display_order: Number(planData.display_order) || 0,
    status: planData.status || 'active'
  }

  const { data, error } = await supabase
    .from('membership_plans')
    .insert([payload])
    .select()
    .single()

  if (error) {
    if (error.code === '23514' || error.message?.includes('membership_plans_status_check')) {
      throw new Error('Please run the 2-line SQL script in Supabase SQL Editor to enable "inactive" status in your database.')
    }
    throw error
  }
  return data
}

export async function updatePlan(planId, planData) {
  const featuresArray = Array.isArray(planData.features)
    ? planData.features
    : typeof planData.features === 'string'
    ? planData.features.split(',').map((f) => f.trim()).filter(Boolean)
    : []

  const payload = {
    name: planData.name,
    price: Number(planData.price) || 0,
    duration_days: Number(planData.duration_days) || 30,
    description: planData.description || null,
    features: featuresArray,
    is_public: Boolean(planData.is_public),
    display_order: Number(planData.display_order) || 0,
    status: planData.status || 'active',
    updated_at: new Date().toISOString()
  }

  const { data, error } = await supabase
    .from('membership_plans')
    .update(payload)
    .eq('id', planId)
    .select()
    .single()

  if (error) {
    if (error.code === '23514' || error.message?.includes('membership_plans_status_check')) {
      throw new Error('Please run the 2-line SQL script in Supabase SQL Editor to enable "inactive" status in your database.')
    }
    throw error
  }
  return data
}

export async function togglePlanPublic(planId, isPublic) {
  const { data, error } = await supabase
    .from('membership_plans')
    .update({ is_public: isPublic, updated_at: new Date().toISOString() })
    .eq('id', planId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function togglePlanStatus(planId, currentStatus) {
  const newStatus = currentStatus === 'active' ? 'archived' : 'active'
  const { data, error } = await supabase
    .from('membership_plans')
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq('id', planId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deletePlan(planId) {
  const { data, error } = await supabase
    .from('membership_plans')
    .delete()
    .eq('id', planId)
    .select()

  if (error) throw error
  return data
}

export {
  fetchPlans as fetchMembershipPlans,
  togglePlanPublic as togglePlanPublicStatus,
  togglePlanStatus as archivePlan
}
