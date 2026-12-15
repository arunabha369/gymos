import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { NAVIGATION_ITEMS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { NotificationDrawer } from '@/components/layout/NotificationDrawer'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/context/ThemeContext'
import { Search, Plus, Menu, Sun, Moon } from 'lucide-react'

export function Topbar({ onMenuClick, onQuickActionClick, onSearchClick }) {
  const location = useLocation()
  const { isDemo } = useAuth()
  const { theme, toggleTheme } = useTheme()

  // Find active navigation item title
  let currentTitle = location.pathname.startsWith('/members/') ? 'Member profile' : 'Dashboard'
  NAVIGATION_ITEMS.forEach((group) => {
    group.items.forEach((item) => {
      if (item.path === location.pathname) {
        currentTitle = item.name
      }
    })
  })

  return (
    <header className="sticky top-0 z-30 flex min-h-14 sm:min-h-16 shrink-0 w-full items-center justify-between border-b border-border bg-card/80 px-2 sm:px-5 backdrop-blur-md print:hidden">
      {/* Mobile Menu Toggle & Title */}
      <div className="flex items-center gap-0.5 sm:gap-2">
        <button
          aria-label="Open menu" onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <Link className="text-xs text-muted-foreground hidden xl:inline-block hover:text-primary" to={isDemo ? '/dashboard' : '/'}>{isDemo ? 'Pulse Fitness Studio' : 'Fitness Studio'} /</Link>
          <h1 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">{currentTitle}</h1>
        </div>
      </div>

      {/* Actions: Quick Search, Notifications, Quick Action */}
      <div className="flex items-center gap-0.5 sm:gap-2">
        {/* Search / Command Trigger Input */}
        <div className="relative hidden lg:flex items-center">
          <Search className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            aria-label="Find a member or plan"
            placeholder="Search the gym"
            readOnly
            onClick={onSearchClick}
            className="h-9 w-64 rounded-lg border border-input bg-background/50 pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-ring hover:bg-accent/40 transition-colors"
          />
          <kbd className="absolute right-2.5 px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono text-muted-foreground border border-border">
            ⌘K
          </kbd>
        </div>

        <button className="lg:hidden p-2 rounded-lg text-muted-foreground" aria-label="Search" onClick={onSearchClick}><Search size={18} /></button>
        {/* Notifications Drawer */}
        <NotificationDrawer />

        {/* Dark / Light Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2 rounded-lg border border-border/60 bg-muted/30 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-primary" />
          )}
        </button>

        {/* Primary "+ Quick Action" Button */}
        <Button size="sm" aria-label="Quick actions" onClick={onQuickActionClick} className="gap-1.5 shadow-sm">
          <Plus className="w-4 h-4" />
          <span className="hidden xl:inline-block">Quick Action</span>
        </Button>
      </div>
    </header>
  )
}
