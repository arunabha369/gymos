import { supabase } from '@/lib/supabase'

/**
 * Payment Service - Financial transactions & dues in single-gym Supabase project
 */

export async function fetchPayments({ search = '', method = 'all', status = 'all' } = {}) {
  try {
    let query = supabase
      .from('payments')
      .select(`
        *,
        members (id, full_name, member_code, phone, email),
        memberships (id, start_date, end_date, price_paid, membership_plans(name, price))
      `)
      .order('paid_at', { ascending: false })
      .order('created_at', { ascending: false })

    if (method && method !== 'all') {
      query = query.eq('payment_method', method)
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    const { data, error } = await query
    if (error) throw error

    let results = data || []
    if (search && search.trim() !== '') {
      const term = search.trim().toLowerCase()
      results = results.filter((item) =>
        item.members?.full_name?.toLowerCase().includes(term) ||
        item.members?.member_code?.toLowerCase().includes(term) ||
        item.transaction_ref?.toLowerCase().includes(term) ||
        item.receipt_number?.toLowerCase().includes(term)
      )
    }

    return results
  } catch (error) {
    console.error('[paymentService] Error fetching payments:', error)
    return []
  }
}

export async function fetchMemberPaymentHistory(memberId) {
  if (!memberId) return []

  try {
    const { data, error } = await supabase
      .from('payments')
      .select(`
        *,
        memberships (id, start_date, end_date, price_paid, membership_plans(name, price))
      `)
      .eq('member_id', memberId)
      .order('paid_at', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[paymentService] Error fetching member payment history:', error)
    return []
  }
}

export async function fetchMembershipFinancialSummary(membershipId) {
  if (!membershipId) return null

  try {
    const { data: ms, error: msErr } = await supabase
      .from('memberships')
      .select('*, membership_plans(*), members(*)')
      .eq('id', membershipId)
      .single()

    if (msErr || !ms) return null

    const contractAmount = Number(ms.price_paid || ms.membership_plans?.price || 0)

    const { data: payments, error: payErr } = await supabase
      .from('payments')
      .select('id, amount, status, paid_at')
      .eq('membership_id', membershipId)
      .neq('status', 'failed')

    if (payErr) console.warn('[paymentService] Warning fetching payments for financial summary:', payErr)

    const totalPaid = (payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    const outstandingDue = Math.max(0, contractAmount - totalPaid)

    let financialState = 'unpaid'
    if (totalPaid >= contractAmount && contractAmount > 0) {
      financialState = 'paid'
    } else if (totalPaid > 0) {
      financialState = 'partially_paid'
    }

    return {
      membershipId: ms.id,
      member: ms.members,
      membership: ms,
      planName: ms.membership_plans?.name || 'Subscription Contract',
      contractAmount,
      totalPaid,
      outstandingDue,
      financialState, // 'unpaid' | 'partially_paid' | 'paid'
      isFullyPaid: financialState === 'paid',
      paymentsCount: (payments || []).length
    }
  } catch (error) {
    console.error('[paymentService] Error fetching membership financial summary:', error)
    return null
  }
}

export async function fetchPendingDues() {
  try {
    const { data: memberships, error: msErr } = await supabase
      .from('memberships')
      .select(`
        id,
        member_id,
        price_paid,
        status,
        start_date,
        end_date,
        members (id, full_name, member_code, phone, email),
        membership_plans (id, name, price)
      `)
      .in('status', ['active', 'pending', 'expired'])
      .order('end_date', { ascending: true })

    if (msErr) throw msErr
    if (!memberships || memberships.length === 0) return []

    const { data: allPayments, error: payErr } = await supabase
      .from('payments')
      .select('id, amount, status, membership_id, member_id')
      .neq('status', 'failed')

    if (payErr) console.warn('[paymentService] Warning fetching payments for pending dues:', payErr)
    const paymentsList = allPayments || []

    const result = memberships.map((ms) => {
      const recordedContractPrice = Number(ms.price_paid)
      const planPrice = Number(ms.membership_plans?.price || 0)
      
      const totalContractPrice = recordedContractPrice > 0 ? recordedContractPrice : planPrice

      const matchingPayments = paymentsList.filter(
        (p) => p.membership_id === ms.id || (!p.membership_id && p.member_id === ms.member_id)
      )

      const totalPaidAmount = matchingPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
      const dueAmount = Math.max(0, totalContractPrice - totalPaidAmount)

      let financialState = 'unpaid'
      if (totalPaidAmount >= totalContractPrice && totalContractPrice > 0) {
        financialState = 'paid'
      } else if (totalPaidAmount > 0) {
        financialState = 'partially_paid'
      }

      return {
        membershipId: ms.id,
        member: ms.members,
        membership: ms,
        planName: ms.membership_plans?.name || 'Subscription Contract',
        totalPrice: totalContractPrice,
        paidAmount: totalPaidAmount,
        dueAmount,
        dueDate: ms.end_date,
        status: financialState
      }
    })

    return result.filter((item) => item.dueAmount > 0)
  } catch (error) {
    console.error('[paymentService] Error fetching pending dues:', error)
    return []
  }
}

export async function generateUniqueReceiptNumber() {
  try {
    const year = new Date().getFullYear()
    const prefix = `GYM-RCP-${year}-`

    // Fetch all existing receipt numbers starting with GYM-RCP-YYYY-
    const { data, error } = await supabase
      .from('payments')
      .select('receipt_number')
      .ilike('receipt_number', `${prefix}%`)

    let maxSeq = 0
    if (!error && Array.isArray(data) && data.length > 0) {
      data.forEach((row) => {
        if (!row.receipt_number) return
        const parts = row.receipt_number.split('-')
        const seqPart = parts[parts.length - 1]
        const parsed = parseInt(seqPart, 10)
        if (!isNaN(parsed) && parsed > maxSeq) {
          maxSeq = parsed
        }
      })
    }

    let candidateSeq = maxSeq + 1
    let candidate = `${prefix}${String(candidateSeq).padStart(6, '0')}`

    // Loop until we confirm candidate does NOT exist in DB
    let isUnique = false
    let attempts = 0
    while (!isUnique && attempts < 15) {
      attempts++
      const { data: existing, error: checkErr } = await supabase
        .from('payments')
        .select('id')
        .eq('receipt_number', candidate)

      if (!checkErr && (!existing || existing.length === 0)) {
        isUnique = true
      } else {
        candidateSeq++
        candidate = `${prefix}${String(candidateSeq).padStart(6, '0')}`
      }
    }

    if (!isUnique) {
      const rand = Math.floor(Math.random() * 899999 + 100000)
      candidate = `${prefix}${rand}`
    }

    return candidate
  } catch (err) {
    console.error('[paymentService] Error generating receipt number:', err)
    const rand = Math.floor(Math.random() * 899999 + 100000)
    return `GYM-RCP-${new Date().getFullYear()}-${rand}`
  }
}

export async function recordPayment(paymentData) {
  try {
    const amountPaidNow = Math.max(0, Number(paymentData.amount) || 0)

    // 1. Amount Sanity Check
    if (amountPaidNow <= 0) {
      throw new Error('Payment amount must be greater than ₹0.')
    }

    // 2. Membership Contract Requirement & Status Check
    if (!paymentData.membership_id) {
      throw new Error('Membership contract ID is required for recording payments.')
    }

    // 3. Payment Method Validation
    const validMethods = ['cash', 'upi', 'card', 'bank_transfer', 'other']
    const method = (paymentData.payment_method || 'cash').toLowerCase()
    if (!validMethods.includes(method)) {
      throw new Error(`Invalid payment method '${paymentData.payment_method}'. Allowed: ${validMethods.join(', ')}.`)
    }

    // 4. Fetch Real-Time DB Contract & Payment State for Concurrency Lock
    const { data: ms, error: msErr } = await supabase
      .from('memberships')
      .select('*, membership_plans(*)')
      .eq('id', paymentData.membership_id)
      .single()

    if (msErr || !ms) {
      throw new Error(`Membership contract not found (ID: ${paymentData.membership_id}).`)
    }

    if (ms.status === 'cancelled') {
      throw new Error('Cannot record payments for a cancelled membership contract.')
    }

    const contractAmount = Number(ms.price_paid || ms.membership_plans?.price || 0)

    // Real-time sum of existing payments directly from DB (bypassing client cache)
    const { data: existingPayments, error: payErr } = await supabase
      .from('payments')
      .select('id, amount, status, transaction_ref')
      .eq('membership_id', paymentData.membership_id)
      .neq('status', 'failed')

    if (payErr) {
      throw new Error(`Failed to verify contract payment history: ${payErr.message}`)
    }

    const realTimeTotalPaid = (existingPayments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    const realTimeOutstanding = Math.max(0, contractAmount - realTimeTotalPaid)

    if (realTimeOutstanding === 0 && contractAmount > 0) {
      throw new Error(`Membership contract (${ms.membership_plans?.name || 'Subscription'}) is already paid in full. No further payments allowed.`)
    }

    if (amountPaidNow > realTimeOutstanding) {
      throw new Error(
        `Payment amount (₹${amountPaidNow}) exceeds remaining contract balance due (₹${realTimeOutstanding}). ` +
        `If another staff member recorded a payment recently, please refresh the page.`
      )
    }

    // 5. Idempotency & Duplicate Transaction Ref Check
    if (paymentData.transaction_ref && paymentData.transaction_ref.trim()) {
      const trimmedRef = paymentData.transaction_ref.trim()
      const duplicate = (existingPayments || []).find((p) => p.transaction_ref === trimmedRef)

      if (duplicate) {
        console.warn('[paymentService] Duplicate transaction reference detected, returning existing payment record:', duplicate.id)
        return duplicate
      }
    }

    // 6. Generate Unique Receipt Number
    const receiptNumber = paymentData.receipt_number || (await generateUniqueReceiptNumber())

    // 7. Calculate Resulting Balance Snapshot
    const totalPaidAfter = realTimeTotalPaid + amountPaidNow
    const remainingDueAfter = Math.max(0, contractAmount - totalPaidAfter)
    const isFullyCleared = remainingDueAfter === 0 && contractAmount > 0
    const derivedStatus = isFullyCleared ? 'completed' : 'partial'

    let payload = {
      member_id: paymentData.member_id || ms.member_id,
      membership_id: paymentData.membership_id,
      amount: amountPaidNow,
      payment_method: method,
      transaction_ref: paymentData.transaction_ref ? paymentData.transaction_ref.trim() : null,
      receipt_number: receiptNumber,
      receipt_snapshot: paymentData.receipt_snapshot || {},
      notes: paymentData.notes || null,
      status: derivedStatus,
      paid_at: paymentData.paid_at || new Date().toISOString()
    }

    // Try primary insert
    const { data, error } = await supabase
      .from('payments')
      .insert([payload])
      .select('*, members(*), memberships(*, membership_plans(*))')
      .single()

    if (!error) return data

    const errMsg = error.message || ''

    // Retry with fresh receipt number if unique constraint on receipt_number was violated
    if (errMsg.includes('receipt_number') || error.code === '23505') {
      console.warn('[paymentService] Receipt number key collision, retrying with fresh receipt number:', errMsg)
      const freshRcp = await generateUniqueReceiptNumber()
      payload.receipt_number = freshRcp
      if (payload.receipt_snapshot) {
        payload.receipt_snapshot.receipt_number = freshRcp
      }
      const { data: retryData, error: retryError } = await supabase
        .from('payments')
        .insert([payload])
        .select('*, members(*), memberships(*, membership_plans(*))')
        .single()

      if (!retryError) return retryData
    }

    // Fallback if unmigrated schema cache column mismatch occurs
    if (errMsg.includes('schema cache') || errMsg.includes('column')) {
      console.warn('[paymentService] Schema cache column mismatch detected, retrying with core columns:', errMsg)

      if (errMsg.includes("'notes'")) delete payload.notes
      if (errMsg.includes("'receipt_snapshot'")) delete payload.receipt_snapshot
      if (errMsg.includes("'receipt_number'")) delete payload.receipt_number

      const { data: retryData, error: retryError } = await supabase
        .from('payments')
        .insert([payload])
        .select('*, members(*), memberships(*, membership_plans(*))')
        .single()

      if (retryError) throw retryError

      return {
        ...retryData,
        receipt_number: payload.receipt_number || receiptNumber,
        receipt_snapshot: paymentData.receipt_snapshot || {}
      }
    }

    throw error
  } catch (error) {
    console.error('[paymentService] Error recording payment:', error)
    throw error
  }
}
