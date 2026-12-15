import React, { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { NAVIGATION_ITEMS, USER_ROLES } from '@/lib/constants'
import { useAuth } from '@/hooks/useAuth'
import { fetchGymSettings } from '@/services/settingsService'
import { getGymAssetPublicUrl } from '@/services/storageService'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { canAccess, canSeeMoney } from '@/lib/access'
import { Dumbbell, LogOut, ShieldCheck } from 'lucide-react'

export function Sidebar({ onItemClick }) {
  const { profile, logout, isDemo } = useAuth()
  const navigate = useNavigate()
  const [gymSettings, setGymSettings] = useState(null)
  const [logoVersion, setLogoVersion] = useState(Date.now())
  const [newEnquiriesCount, setNewEnquiriesCount] = useState(0)

  useEffect(() => {
    async function loadGymIdentityAndCounts() {
      const data = await fetchGymSettings()
      if (data) {
        setGymSettings(data)
        setLogoVersion(Date.now())
      }

      // Fetch real count of new uncontacted enquiries from Supabase
      if (!canSeeMoney(profile?.role)) return
      try {
        const { count, error } = await supabase
          .from('enquiries')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'new')

        if (!error && count !== null) {
          setNewEnquiriesCount(count)
        }
      } catch (err) {
        console.warn('[Sidebar] Error fetching uncontacted enquiries count:', err)
      }
    }

    loadGymIdentityAndCounts()
  }, [profile?.role])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const roleConfig = USER_ROLES[profile?.role || 'staff']

  return (
    <div className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border select-none">
      {/* Brand Header — Dedicated Gym Identity */}
      <div className="flex min-h-16 py-2 items-center gap-3 px-4 border-b border-sidebar-border/60 shrink-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-md shadow-sidebar-primary/20 shrink-0 overflow-hidden">
          {gymSettings?.logo_path ? (
            <img src={getGymAssetPublicUrl(gymSettings.logo_path)} alt="Gym Logo" className="h-full w-full object-cover" />
          ) : (
            <Dumbbell className="w-5 h-5" />
          )}
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold text-sm tracking-tight text-foreground [overflow-wrap:anywhere] leading-snug">
              {gymSettings?.name || 'Fitness Studio'}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground leading-snug">
            Studio management
          </span>
        </div>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAVIGATION_ITEMS.map((group) => ({
          ...group,
          items: group.items.filter((item) => canAccess(profile?.role, item.path))
        })).filter((group) => group.items.length > 0).map((group) => (
          <div key={group.group} className="space-y-1">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {group.group}
            </div>
            <div className="mt-1 space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const isEnquiries = item.name === 'Enquiries'
                const displayBadge = isEnquiries
                  ? (newEnquiriesCount > 0 ? String(newEnquiriesCount) : null)
                  : item.badge

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onItemClick}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-all group',
                        isActive
                          ? 'bg-sidebar-accent text-foreground font-bold border-l-2 border-sidebar-primary shadow-sm'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0 transition-colors',
                              isActive ? 'text-sidebar-primary' : 'text-muted-foreground group-hover:text-foreground'
                            )}
                          />
                          <span>{item.name}</span>
                        </div>
                        {displayBadge && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/20 text-primary">
                            {displayBadge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* User Profile / Logout Footer */}
      <div className="p-3 border-t border-sidebar-border/80 bg-sidebar/95 shrink-0">
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-sidebar-accent/50 border border-sidebar-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-xs shrink-0">
              {profile?.full_name?.charAt(0) || 'A'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-foreground [overflow-wrap:anywhere] leading-snug">
                {profile?.full_name || 'Staff User'}
              </span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-primary shrink-0" />
                <span>{roleConfig?.label || 'Staff'}</span>
              </span>
            </div>
          </div>

          {!isDemo && <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>}
        </div>
      </div>
    </div>
  )
}
