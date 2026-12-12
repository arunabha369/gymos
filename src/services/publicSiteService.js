import { supabase } from '@/lib/supabase'

// Data for the public gym website. Visitors are not signed in, so these
// queries only reach what the database opens to the public: gym details
// (when the website is switched on), public active plans and the
// public_trainers view.
export async function fetchPublicSite() {
  const [settingsRes, plansRes, trainersRes] = await Promise.all([
    supabase.from('gym_settings').select('*').limit(1).maybeSingle(),
    supabase
      .from('membership_plans')
      .select('id, name, price, duration_days, description, features, display_order')
      .eq('is_public', true)
      .eq('status', 'active')
      .order('display_order', { ascending: true })
      .order('price', { ascending: true }),
    supabase.from('public_trainers').select('*')
  ])

  return {
    settings: settingsRes.data || null,
    plans: plansRes.data || [],
    trainers: trainersRes.data || [],
    error: settingsRes.error || plansRes.error || trainersRes.error || null
  }
}

export async function submitPublicEnquiry({ name, phone, email, message, planId, contactMethod }) {
  const { data, error } = await supabase.rpc('submit_public_enquiry', {
    p_name: name,
    p_phone: phone,
    p_email: email || null,
    p_message: message || null,
    p_interested_plan_id: planId || null,
    p_preferred_contact_method: contactMethod || 'phone'
  })
  if (error) throw error
  return data
}
