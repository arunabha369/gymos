import { supabase } from '@/lib/supabase'
import { generateUniqueReceiptNumber } from '@/services/paymentService'
import { fetchGymSettings, getCurrentStaffName } from '@/services/settingsService'

/**
 * Dynamic Membership Status Evaluator & Auto-Transitioner
 * Handles lifecycle transitions:
 * - 'scheduled' -> 'active' (when start_date arrives)
 * - 'active' -> 'renewed' (when replaced by a newer active/scheduled contract whose term has arrived)
 * - 'active' -> 'expired' (when end_date has passed with no subsequent renewal)
 */
export async function evaluateAndUpdateMembershipStatuses(memberId = null) {
  try {
    const todayStr = new Date().toISOString().split('T')[0]

    let query = supabase
      .from('memberships')
      .select('id, member_id, start_date, end_date, status, created_at')
      .order('start_date', { ascending: true })

    if (memberId) {
      query = query.eq('member_id', memberId)
    }

    const { data: contracts, error } = await query
    if (error || !contracts || contracts.length === 0) return

    // Group by member_id
    const memberMap = {}
    contracts.forEach((c) => {
      if (!memberMap[c.member_id]) memberMap[c.member_id] = []
      memberMap[c.member_id].push(c)
    })

    const updates = []

    Object.values(memberMap).forEach((memberContracts) => {
      // Sort chronologically by start_date
      memberContracts.sort((a, b) => new Date(a.start_date) - new Date(b.start_date))

      for (let i = 0; i < memberContracts.length; i++) {
        const contract = memberContracts[i]
        const { id, start_date, end_date, status } = contract

        // Skip cancelled contracts
        if (status === 'cancelled') continue

        const isFutureStart = start_date > todayStr
        const isPastEnd = end_date < todayStr
        const isCurrentTerm = start_date <= todayStr && end_date >= todayStr

        // Check if there is a newer contract that has started or is current
        const hasNextStartedContract = memberContracts.slice(i + 1).some(
          (next) => next.status !== 'cancelled' && next.start_date <= todayStr
        )

        let targetStatus = status

        if (isFutureStart) {
          // If future start date, target dynamic display is 'scheduled', but keep 'active' in DB to respect check constraint
          targetStatus = 'active'
        } else if (isCurrentTerm || (!isPastEnd && start_date <= todayStr)) {
          if (hasNextStartedContract) {
            targetStatus = 'renewed'
          } else {
            targetStatus = 'active'
          }
        } else if (isPastEnd) {
          if (hasNextStartedContract) {
            targetStatus = 'renewed'
          } else {
            targetStatus = 'expired'
          }
        }

        if (targetStatus !== status && targetStatus !== 'scheduled') {
          updates.push(
            supabase
              .from('memberships')
              .update({ status: targetStatus, updated_at: new Date().toISOString() })
              .eq('id', id)
          )
        }
      }
    })

    if (updates.length > 0) {
      await Promise.all(updates.map(u => u.catch(err => console.warn('[membershipService] Safe status update ignored:', err.message))))
    }
  } catch (err) {
    console.warn('[membershipService] Status evaluation warning:', err)
  }
}

export async function fetchMemberships({ memberId = null, status = 'all' } = {}) {
  try {
    // Run status evaluator before query
    await evaluateAndUpdateMembershipStatuses(memberId)

    let query = supabase
      .from('memberships')
      .select(`
        id,
        start_date,
        end_date,
        price_paid,
        status,
        created_at,
        members (id, full_name, member_code, phone),
        membership_plans (id, name, duration_days, price, features)
      `)
      .order('end_date', { ascending: false })

    if (memberId) {
      query = query.eq('member_id', memberId)
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    const { data, error } = await query
    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[membershipService] Error fetching memberships:', error)
    return []
  }
}

export async function assignMembership(params) {
  try {
    const member_id = params.memberId || params.member_id
    const plan_id = params.planId || params.plan_id
    const start_date = params.startDate || params.start_date
    const custom_end_date = params.endDate || params.end_date

    const finalAmount = params.finalAmount !== undefined 
      ? Number(params.finalAmount) 
      : (params.pricePaid !== undefined ? Number(params.pricePaid) : Number(params.price_paid || 0))

    const amountPaid = params.amountPaid !== undefined 
      ? Number(params.amountPaid) 
      : (params.pricePaid !== undefined ? Number(params.pricePaid) : finalAmount)

    const paymentMethod = params.paymentMethod || params.payment_method || 'cash'
    const transactionRef = params.transactionRef || params.transaction_ref || ''
    const paymentDate = params.paymentDate || params.payment_date || new Date().toISOString()
    
    const todayStr = new Date().toISOString().split('T')[0]
    // Use 'active' for DB payload so Postgres memberships_status_check passes cleanly
    const dbStatus = 'active'

    if (!member_id) throw new Error('Target member is required.')
    if (!plan_id) throw new Error('Membership Plan is required.')
    if (!start_date) throw new Error('Contract Start Date is required.')
    if (!custom_end_date) throw new Error('Contract End Date is required.')

    if (new Date(custom_end_date) < new Date(start_date)) {
      throw new Error('Contract End Date cannot be before Start Date.')
    }

    if (finalAmount < 0) throw new Error('Final contract amount cannot be negative.')
    if (amountPaid < 0) throw new Error('Amount paid cannot be negative.')

    const { data: plan, error: planError } = await supabase
      .from('membership_plans')
      .select('*')
      .eq('id', plan_id)
      .single()

    if (planError || !plan) throw new Error('Selected membership plan was not found in database.')

    const membershipPayload = {
      member_id,
      plan_id,
      start_date,
      end_date: custom_end_date,
      price_paid: finalAmount,
      status: dbStatus
    }

    const { data: newMembership, error: msError } = await supabase
      .from('memberships')
      .insert([membershipPayload])
      .select('*, membership_plans(*)')
      .single()

    if (msError) {
      console.error('[membershipService] Error creating membership contract:', msError)
      throw msError
    }

    if (amountPaid > 0) {
      const isPartial = amountPaid < finalAmount
      const paymentStatus = isPartial ? 'partial' : 'completed'
      const ref = transactionRef.trim() || `INIT-${newMembership.id.substring(0, 8).toUpperCase()}`

      let memberObj = null
      let gymInfo = { name: 'Gym Organization', phone: '—', email: '—', address: '—' }
      let receiptNum = `GYM-RCP-${new Date().getFullYear()}-000001`
      let staffName = 'Authorized Staff'

      try {
        const [memRes, settingsRes, rcpNum, stfName] = await Promise.all([
          supabase.from('members').select('*').eq('id', member_id).single(),
          fetchGymSettings(),
          generateUniqueReceiptNumber(),
          getCurrentStaffName()
        ])
        if (memRes.data) memberObj = memRes.data
        if (settingsRes) {
          gymInfo = {
            name: settingsRes.name || 'Gym Organization',
            phone: settingsRes.phone || '—',
            email: settingsRes.email || '—',
            address: settingsRes.address || '—',
            logo_url: settingsRes.logo_path || settingsRes.branding_config?.logoUrl || null
          }
        }
        if (rcpNum) receiptNum = rcpNum
        if (stfName) staffName = stfName
      } catch (snapErr) {
        console.warn('[membershipService] Snapshot helper warning:', snapErr)
      }

      const planActualPrice = Number(plan.price || finalAmount)
      const discountGiven = Math.max(0, planActualPrice - finalAmount)
      const remainingDue = Math.max(0, finalAmount - amountPaid)

      const receiptSnapshot = {
        receipt_number: receiptNum,
        payment_date: new Date(paymentDate).toISOString(),
        gym_info: gymInfo,
        member_info: {
          id: member_id,
          full_name: memberObj?.full_name || 'Valued Member',
          member_code: memberObj?.member_code || 'GYM-MEMBER',
          phone: memberObj?.phone || '—',
          email: memberObj?.email || '—'
        },
        membership_info: {
          id: newMembership.id,
          plan_name: plan.name || 'Subscription Tier',
          start_date,
          end_date: custom_end_date,
          plan_actual_price: planActualPrice,
          discount_amount: discountGiven,
          final_contract_price: finalAmount
        },
        payment_breakdown: {
          plan_actual_price: planActualPrice,
          discount_amount: discountGiven,
          final_contract_price: finalAmount,
          previously_paid: 0,
          amount_paid_now: amountPaid,
          total_paid_after: amountPaid,
          remaining_due: remainingDue,
          payment_method: paymentMethod,
          transaction_ref: ref,
          status: paymentStatus
        },
        recorded_by: staffName || 'Authorized Staff'
      }

      const paymentPayload = {
        membership_id: newMembership.id,
        member_id,
        amount: amountPaid,
        payment_method: paymentMethod,
        transaction_ref: ref,
        receipt_number: receiptNum,
        receipt_snapshot: receiptSnapshot,
        status: paymentStatus,
        paid_at: new Date(paymentDate).toISOString()
      }

      let { error: payError } = await supabase.from('payments').insert([paymentPayload])

      // Auto-retry with fresh receipt number if unique constraint on receipt_number was violated
      if (payError && (payError.message?.includes('receipt_number') || payError.code === '23505')) {
        console.warn('[membershipService] Receipt number key collision in assignMembership, retrying with fresh receipt number...')
        const freshRcp = await generateUniqueReceiptNumber()
        paymentPayload.receipt_number = freshRcp
        if (paymentPayload.receipt_snapshot) {
          paymentPayload.receipt_snapshot.receipt_number = freshRcp
        }
        const retryRes = await supabase.from('payments').insert([paymentPayload])
        payError = retryRes.error
      }

      if (payError && (payError.message?.includes('schema cache') || payError.message?.includes('column'))) {
        delete paymentPayload.receipt_number
        delete paymentPayload.receipt_snapshot
        const retryRes = await supabase.from('payments').insert([paymentPayload])
        payError = retryRes.error
      }

      if (payError) {
        console.error('[membershipService] Payment ledger error, rolling back contract:', payError)
        await supabase.from('memberships').delete().eq('id', newMembership.id)
        throw new Error(`Failed to record financial transaction (${payError.message}). Contract creation was rolled back to maintain ledger integrity.`)
      }
    }

    return newMembership
  } catch (error) {
    console.error('[membershipService] Error assigning membership:', error)
    throw error
  }
}

export async function renewMembership(membershipIdOrParams, options = {}) {
  try {
    let actualId = null
    let params = {}

    if (typeof membershipIdOrParams === 'string') {
      actualId = membershipIdOrParams
      params = options || {}
    } else if (typeof membershipIdOrParams === 'object' && membershipIdOrParams !== null) {
      params = membershipIdOrParams
      actualId = params.membershipId || params.membership_id || params.id
    }

    const start_date = params.startDate || params.start_date
    const custom_end_date = params.endDate || params.end_date
    const plan_id = params.planId || params.plan_id
    const price_paid = params.pricePaid !== undefined ? params.pricePaid : params.price_paid
    const amount_paid_today = params.amountPaid !== undefined ? params.amountPaid : (price_paid || 0)
    const payment_method = params.paymentMethod || params.payment_method || 'cash'
    const transaction_ref = params.transactionRef || params.transaction_ref || ''
    const member_id = params.memberId || params.member_id

    let existingContract = null
    if (actualId) {
      const { data } = await supabase
        .from('memberships')
        .select('*')
        .eq('id', actualId)
        .single()
      existingContract = data
    }

    const targetMemberId = member_id || existingContract?.member_id
    if (!targetMemberId) throw new Error('Member ID is required for renewal.')

    const todayStr = new Date().toISOString().split('T')[0]
    const effectiveStart = start_date || (existingContract?.end_date ? (() => {
      const exp = new Date(existingContract.end_date)
      exp.setDate(exp.getDate() + 1)
      return exp.toISOString().split('T')[0]
    })() : todayStr)

    // INITIAL RENEWAL STATUS:
    // If effectiveStart > todayStr -> 'scheduled' (starts in future, current active stays active!)
    // If effectiveStart <= todayStr -> 'active' (starts today/past, update previous contract to 'renewed')
    const isScheduled = effectiveStart > todayStr
    const renewalStatus = isScheduled ? 'scheduled' : 'active'

    // Only update previous contract to 'renewed' IF the renewal is active today
    if (actualId && !isScheduled) {
      await supabase
        .from('memberships')
        .update({ status: 'renewed', updated_at: new Date().toISOString() })
        .eq('id', actualId)
    }

    const contractPrice = Number(price_paid !== undefined ? price_paid : (existingContract?.price_paid || 0))
    const numericPaidToday = Number(amount_paid_today)

    const newContractPayload = {
      member_id: targetMemberId,
      plan_id: plan_id || existingContract?.plan_id,
      start_date: effectiveStart,
      end_date: custom_end_date,
      price_paid: contractPrice,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }

    const { data: newMembership, error: insertErr } = await supabase
      .from('memberships')
      .insert([newContractPayload])
      .select('*, membership_plans(*)')
      .single()

    if (insertErr) {
      console.error('[membershipService] Error creating renewal contract:', insertErr)
      throw insertErr
    }

    // Record renewal payment in financial ledger IF money collected
    if (newMembership && numericPaidToday > 0) {
      try {
        const ref = transaction_ref.trim() || `RENEW-${newMembership.id.substring(0, 8).toUpperCase()}`
        const receiptNum = await generateUniqueReceiptNumber()
        const staffName = await getCurrentStaffName()
        const settingsRes = await fetchGymSettings()
        const { data: memberObj } = await supabase.from('members').select('*').eq('id', targetMemberId).single()

        const isPartial = numericPaidToday < contractPrice
        const paymentStatus = isPartial ? 'partial' : 'completed'

        const receiptSnapshot = {
          receipt_number: receiptNum,
          payment_date: new Date().toISOString(),
          gym_info: {
            name: settingsRes?.name || 'Gym Organization',
            phone: settingsRes?.phone || '—',
            email: settingsRes?.email || '—',
            address: settingsRes?.address || '—'
          },
          member_info: {
            id: targetMemberId,
            full_name: memberObj?.full_name || 'Valued Member',
            member_code: memberObj?.member_code || 'GYM-MEMBER',
            phone: memberObj?.phone || '—'
          },
          membership_info: {
            id: newMembership.id,
            plan_name: newMembership.membership_plans?.name || 'Subscription Tier',
            start_date: effectiveStart,
            end_date: custom_end_date,
            final_contract_price: contractPrice
          },
          payment_breakdown: {
            final_contract_price: contractPrice,
            previously_paid: 0,
            amount_paid_now: numericPaidToday,
            total_paid_after: numericPaidToday,
            remaining_due: Math.max(0, contractPrice - numericPaidToday),
            payment_method: payment_method,
            transaction_ref: ref,
            status: paymentStatus
          },
          recorded_by: staffName || 'Authorized Staff'
        }

        await supabase.from('payments').insert([
          {
            membership_id: newMembership.id,
            member_id: targetMemberId,
            amount: numericPaidToday,
            payment_method: payment_method,
            transaction_ref: ref,
            receipt_number: receiptNum,
            receipt_snapshot: receiptSnapshot,
            status: paymentStatus,
            paid_at: new Date().toISOString()
          }
        ])
      } catch (payErr) {
        console.warn('[membershipService] Renewal payment ledger warning:', payErr)
      }
    }

    return newMembership
  } catch (error) {
    console.error('[membershipService] Error renewing membership:', error)
    throw error
  }
}

export { fetchMemberships as fetchMemberMemberships }
