/**
 * Stub hook for single-gym architecture where multi-tenancy is removed.
 * Deprecated: All data is scoped directly by the dedicated Supabase project boundary.
 */
export function useTenant() {
  return {
    tenant: null,
    tenantId: null,
    loading: false
  }
}

export default useTenant
