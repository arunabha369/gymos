import { createClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export async function fetchTeam() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function updateTeamMember(id, changes) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .maybeSingle()
  if (error) throw error
  return data
}

// Creates a login for a new staff member without signing the current admin out.
// A separate client is used so the admin's own session is left alone.
export async function addTeamMember({ fullName, email, password, role }) {
  const url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const signupClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gymos-team-signup' }
  })

  const { data, error } = await signupClient.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${window.location.origin}/login`
    }
  })
  if (error) throw error
  const newUser = data?.user
  if (!newUser?.id || (Array.isArray(newUser.identities) && newUser.identities.length === 0)) {
    throw new Error('An account with this email already exists. Ask them to sign in, then approve them here.')
  }

  // The database creates the profile as pending staff; approve it with the chosen role.
  let profile = null
  for (let attempt = 0; attempt < 3 && !profile; attempt++) {
    try {
      profile = await updateTeamMember(newUser.id, { full_name: fullName, role, is_active: true })
    } catch (err) {
      if (attempt === 2) throw err
    }
    if (!profile) await new Promise((r) => setTimeout(r, 500))
  }
  return { profile, needsEmailConfirmation: !data.session }
}
