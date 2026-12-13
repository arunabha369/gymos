// Which staff roles can open each part of the admin panel.
// The database (supabase/migrations/20261212_roles_security_trainer_attendance.sql)
// also blocks people who are not approved gym staff.
export const ALL_ROLES = ['owner', 'admin', 'staff', 'trainer']
export const DESK_ROLES = ['owner', 'admin', 'staff']
export const ADMIN_ROLES = ['owner', 'admin']

export const ROUTE_ACCESS = {
  '/dashboard': ALL_ROLES,
  '/members': ALL_ROLES,
  '/attendance': ALL_ROLES,
  '/appointments': ALL_ROLES,
  '/profile': ALL_ROLES,
  '/membership-plans': DESK_ROLES,
  '/payments': DESK_ROLES,
  '/follow-ups': DESK_ROLES,
  '/trainers': DESK_ROLES,
  '/enquiries': DESK_ROLES,
  '/reports': ADMIN_ROLES,
  '/settings': ADMIN_ROLES,
  '/team': ADMIN_ROLES,
  '/website': ALL_ROLES
}

export function canAccess(role, path) {
  const allowed = ROUTE_ACCESS[path]
  if (!allowed) return true
  return allowed.includes(role || 'staff')
}

export function canSeeMoney(role) {
  return DESK_ROLES.includes(role || 'staff')
}

export function isAdminRole(role) {
  return ADMIN_ROLES.includes(role)
}
