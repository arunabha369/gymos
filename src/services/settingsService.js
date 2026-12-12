import { supabase } from '@/lib/supabase'

/**
 * Settings Service - Manages single-row gym_settings configuration in Supabase
 */

export async function fetchGymSettings() {
  try {
    const { data, error } = await supabase
      .from('gym_settings')
      .select('*')
      .limit(1)
      .single()

    if (error && error.code !== 'PGRST116') throw error
    return data || null
  } catch (error) {
    console.error('[settingsService] Error fetching gym settings:', error)
    return null
  }
}

export async function updateGymSettings(settingsId, payload) {
  try {
    // Build update object — only include defined keys to allow partial updates
    const updateData = { updated_at: new Date().toISOString() }

    if ('name' in payload)               updateData.name = payload.name
    if ('logo_path' in payload)          updateData.logo_path = payload.logo_path ?? null
    if ('phone' in payload)              updateData.phone = payload.phone || null
    if ('email' in payload)              updateData.email = payload.email || null
    if ('address' in payload)            updateData.address = payload.address || null
    if ('opening_hours' in payload)      updateData.opening_hours = payload.opening_hours || null
    if ('is_website_enabled' in payload) updateData.is_website_enabled = Boolean(payload.is_website_enabled)
    if ('branding_config' in payload)    updateData.branding_config = payload.branding_config

    const { data, error } = await supabase
      .from('gym_settings')
      .update(updateData)
      .eq('id', settingsId || '00000000-0000-0000-0000-000000000001')
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[settingsService] Error updating gym settings:', error)
    throw error
  }
}

export async function updateProfile(userId, payload) {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: payload.full_name,
        email: payload.email,
        avatar_url: payload.avatar_url || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[settingsService] Error updating user profile:', error)
    throw error
  }
}

export async function updateUserPassword(newPassword) {
  try {
    const { data, error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
    return data
  } catch (error) {
    console.error('[settingsService] Error updating password:', error)
    throw error
  }
}

export async function getCurrentStaffName() {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return 'Staff'

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single()

    if (profile?.full_name) return profile.full_name
    if (user.user_metadata?.full_name) return user.user_metadata.full_name
    if (user.email) return user.email.split('@')[0]
    return 'Staff'
  } catch (err) {
    return 'Staff'
  }
}

export {
  fetchGymSettings as fetchTenantSettings,
  updateGymSettings as updateTenantSettings,
  updateProfile as updateUserProfile
}
