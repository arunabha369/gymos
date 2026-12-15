import { supabase, blocked } from './client.js'

export async function fetchTeam() {
  const { data } = await supabase.from('profiles').select('*').order('created_at')
  return data
}

export const updateTeamMember = blocked
export const addTeamMember = blocked
