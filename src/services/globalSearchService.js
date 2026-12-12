import { supabase } from '@/lib/supabase'

/**
 * Global Search Service across GymOS Database Tables
 */
export async function searchGlobal(queryStr) {
  if (!queryStr || !queryStr.trim()) {
    return { members: [], payments: [], plans: [], trainers: [] }
  }

  const q = queryStr.trim()
  const term = `%${q}%`

  let members = []
  let payments = []
  let plans = []
  let trainers = []

  // 1. Search Members (Name, Member Code, Phone, Email)
  try {
    const { data: memData, error: memErr } = await supabase
      .from('members')
      .select('*')
      .or(`full_name.ilike.${term},member_code.ilike.${term},phone.ilike.${term},email.ilike.${term}`)
      .order('created_at', { ascending: false })
      .limit(8)

    if (memErr) {
      console.warn('[globalSearchService] Member search query warning:', memErr)
    } else if (memData) {
      members = memData
    }
  } catch (e) {
    console.warn('[globalSearchService] Member search exception:', e)
  }

  // 2. Search Payments (Receipt Number, Transaction Ref, Payment Method)
  try {
    const { data: payData, error: payErr } = await supabase
      .from('payments')
      .select('*, members(full_name, member_code)')
      .or(`receipt_number.ilike.${term},transaction_ref.ilike.${term},payment_method.ilike.${term}`)
      .order('paid_at', { ascending: false })
      .limit(6)

    if (payErr) {
      console.warn('[globalSearchService] Payment search query warning:', payErr)
    } else if (payData) {
      payments = payData
    }
  } catch (e) {
    console.warn('[globalSearchService] Payment search exception:', e)
  }

  // 3. Search Membership Plans (Plan Name)
  try {
    const { data: planData, error: planErr } = await supabase
      .from('membership_plans')
      .select('*')
      .ilike('name', term)
      .limit(5)

    if (planErr) {
      console.warn('[globalSearchService] Plan search query warning:', planErr)
    } else if (planData) {
      plans = planData
    }
  } catch (e) {
    console.warn('[globalSearchService] Plan search exception:', e)
  }

  // 4. Search Trainers (Name, Specialization, Phone)
  try {
    const { data: trnData, error: trnErr } = await supabase
      .from('trainers')
      .select('*')
      .or(`name.ilike.${term},specialization.ilike.${term},phone.ilike.${term}`)
      .limit(5)

    if (trnErr) {
      console.warn('[globalSearchService] Trainer search query warning:', trnErr)
    } else if (trnData) {
      trainers = trnData
    }
  } catch (e) {
    console.warn('[globalSearchService] Trainer search exception:', e)
  }

  return { members, payments, plans, trainers }
}
