import React, { useState, useRef, useEffect } from 'react'
import { Bell, Clock, AlertCircle, HelpCircle, Calendar, CheckCircle2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useNavigate } from 'react-router-dom'
import { useTenant } from '@/hooks/useTenant'
import { fetchLiveNotifications } from '@/services/notificationService'

export function NotificationDrawer() {
  const { tenantId } = useTenant()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const menuRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    async function loadAlerts() {
      if (!tenantId) return
      const list = await fetchLiveNotifications(tenantId)
      setNotifications(list)
    }
    loadAlerts()
  }, [tenantId, isOpen])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="sm:relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications" aria-expanded={isOpen} title="Notifications"
        className="relative p-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
      >
        <Bell className="w-4 h-4" />
        {notifications.length > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary animate-pulse" />
        )}
      </button>

      {isOpen && (
        <div className="absolute top-full right-4 sm:right-0 z-50 mt-2 w-[calc(100vw-2rem)] sm:w-96 max-h-[75dvh] overflow-y-auto rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl animate-in fade-in-80 slide-in-from-top-2">
          <div className="flex items-center justify-between pb-3 border-b border-border/40">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold text-foreground">Operational Alerts</span>
              <Badge variant="default" className="text-[10px]">{notifications.length}</Badge>
            </div>
            <button
              aria-label="Close notifications" onClick={() => setIsOpen(false)}
              className="rounded size-10 shrink-0 grid place-items-center text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-2 opacity-80" />
              <span>All clear! No alerts right now.</span>
            </div>
          ) : (
            <div className="divide-y divide-border/40 my-1">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    navigate(n.path)
                    setIsOpen(false)
                  }}
                  className="flex items-start gap-3 w-full py-3 px-1 text-left hover:bg-accent/40 rounded-lg transition-colors group"
                >
                  <div className={`p-2 rounded-lg shrink-0 ${
                    n.type === 'amber' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    n.type === 'rose' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                    n.type === 'sky' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' :
                    'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}>
                    <AlertCircle className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                        {n.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{n.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-border/40 text-center">
            <span className="text-[11px] text-muted-foreground font-medium">Studio notifications</span>
          </div>
        </div>
      )}
    </div>
  )
}
