// Decides which membership and instalment a "Collect" action applies to.
// Rule: when the screen names a membership or instalment, use exactly that one.
// If it can't be found (or is already paid), report an error instead of
// quietly choosing a different membership or instalment.

export const COLLECT_TARGET_ERRORS = {
  MEMBERSHIP_NOT_FOUND: 'The membership you opened is no longer on this member\'s record. Choose a membership to continue.',
  INSTALMENT_NOT_FOUND: 'The instalment you opened is no longer part of this membership. Choose an instalment to continue.',
  INSTALMENT_PAID: 'The instalment you opened has already been paid. Choose another instalment to continue.',
  INSTALMENT_WITHOUT_MEMBERSHIP: 'An instalment was chosen without its membership. Close this and try again from the dues list.'
}

/**
 * @param {string|null|undefined} requestedId membership the screen asked for
 * @param {Array<{id: string}>} memberships the member's memberships
 * @returns {{ id: string, locked: boolean, error: string|null }}
 */
export function pickMembership(requestedId, memberships) {
  const list = Array.isArray(memberships) ? memberships : []
  if (requestedId) {
    const found = list.some((m) => m && m.id === requestedId)
    return found
      ? { id: requestedId, locked: true, error: null }
      : { id: '', locked: false, error: 'MEMBERSHIP_NOT_FOUND' } // ask for a fresh choice, never pick one
  }
  // Nothing asked for: only an unambiguous single membership is chosen for the user
  if (list.length === 1) return { id: list[0].id, locked: false, error: null }
  return { id: '', locked: false, error: null }
}

/**
 * @param {string|null|undefined} requestedId instalment the screen asked for
 * @param {Array<{id: string, remaining: number|string, ordinal?: number}>} instalments of the chosen membership
 * @returns {{ id: string, locked: boolean, amount: string, error: string|null }}
 */
export function pickInstalment(requestedId, instalments) {
  const list = Array.isArray(instalments) ? instalments : []
  const open = list.filter((i) => Number(i.remaining) > 0)
  if (requestedId) {
    const inst = list.find((i) => i && i.id === requestedId)
    // Ask for a fresh choice; no instalment or amount is filled in
    if (!inst) return { id: '', locked: false, amount: '', error: 'INSTALMENT_NOT_FOUND' }
    if (!(Number(inst.remaining) > 0)) return { id: '', locked: false, amount: '', error: 'INSTALMENT_PAID' }
    return { id: inst.id, locked: true, amount: String(Number(inst.remaining)), error: null }
  }
  // Nothing asked for: oldest-first across open instalments, amount suggested from the oldest
  return { id: '', locked: false, amount: open.length ? String(Number(open[0].remaining)) : '', error: null }
}

/**
 * Checks the props a Collect button passes before the modal opens.
 * @returns {string|null} error code
 */
export function checkCollectRequest({ membershipId, instalmentId } = {}) {
  if (instalmentId && !membershipId) return 'INSTALMENT_WITHOUT_MEMBERSHIP'
  return null
}

/** True when the user's own pick from the list settles an earlier target error. */
export function choiceClearsError(error, kind) {
  if (kind === 'membership') return error === 'MEMBERSHIP_NOT_FOUND'
  if (kind === 'instalment') return error === 'INSTALMENT_NOT_FOUND' || error === 'INSTALMENT_PAID'
  return false
}

/** What the payment call sends for the chosen target. */
export function collectPayloadTarget({ membershipId, instalmentId }) {
  return {
    membership_id: membershipId,
    instalment_id: instalmentId || null,
    // A chosen instalment is paid on its own; spilling into others only happens when none was chosen
    split: !instalmentId
  }
}

/** Builds the target that a dues row (list_dues) asks the modal to collect against. */
export function collectTargetFromDuesRow(row) {
  if (!row) return null
  return {
    member: { id: row.member_id, full_name: row.member_name, member_code: row.member_code, phone: row.phone },
    membershipId: row.membership_id || null,
    instalmentId: row.instalment_id || null
  }
}

// A specific instalment never spills onto its siblings. Split mode uses the full term.
export function paymentLimit(contractBalance, selectedInstalment) {
  return selectedInstalment
    ? Math.min(Number(contractBalance), Number(selectedInstalment.remaining))
    : Number(contractBalance)
}
