// No session, authentication requests, or access to the staff portal.
export const user = { id: '00000000-0000-4000-8000-000000000001', email: 'demo1@studio.example' }
const profile = { ...user, role: 'owner', full_name: 'Studio Owner', is_active: true }
const sample = { user, profile, loading: false, isDemo: true }
export const useAuth = () => sample
