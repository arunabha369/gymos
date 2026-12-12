import React, { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'

const TenantContext = createContext({
  tenant: null,
  tenantId: null,
  loading: true
})

export const TenantProvider = ({ children }) => {
  const { profile, loading: authLoading } = useAuth()
  const [tenant, setTenant] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    async function fetchTenantDetails() {
      if (authLoading) return

      const tenantId = profile?.tenant_id

      if (!tenantId) {
        if (isMounted) {
          // Provide fallback tenant state derived from profile for visual foundation development
          setTenant({
            id: 'tnt-metro-flex-01',
            name: 'Metro Flex Fitness',
            slug: 'metro-flex',
            domain: 'metroflex.gymos.com',
            logo_url: null,
            theme_config: { primaryColor: '#0ea5e9', theme: 'dark' },
            status: 'active'
          })
          setLoading(false)
        }
        return
      }

      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('tenants')
          .select('*')
          .eq('id', tenantId)
          .single()

        if (error) {
          console.warn('[TenantContext] Tenant fetch warning:', error.message)
          if (isMounted) {
            setTenant({
              id: tenantId,
              name: 'GymOS Commercial Tenant',
              slug: 'gymos-tenant',
              status: 'active'
            })
          }
        } else if (isMounted && data) {
          setTenant(data)
        }
      } catch (err) {
        console.error('[TenantContext] Error fetching tenant:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchTenantDetails()

    return () => {
      isMounted = false
    }
  }, [profile, authLoading])

  const tenantId = tenant?.id || profile?.tenant_id || null

  return (
    <TenantContext.Provider value={{ tenant, tenantId, loading }}>
      {children}
    </TenantContext.Provider>
  )
}

export const useTenant = () => useContext(TenantContext)
