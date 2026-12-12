import React from 'react'
import { useLocation } from 'react-router-dom'
import { NAVIGATION_ITEMS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { NotificationDrawer } from '@/components/layout/NotificationDrawer'
import { useTheme } from '@/context/ThemeContext'
import { Search, Plus, Menu, Sun, Moon } from 'lucide-react'

export function Topbar({ onMenuClick, onQuickActionClick, onSearchClick }) {
  const location = useLocation()
  const { theme, toggleTheme } = useTheme()

  // Find active navigation item title
  let currentTitle = 'Dashboard'
  NAVIGATION_ITEMS.forEach((group) => {
    group.items.forEach((item) => {
      if (item.path === location.pathname) {
        currentTitle = item.name
      }
    })
  })

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-card/80 px-4 sm:px-6 backdrop-blur-md print:hidden">
      {/* Mobile Menu Toggle & Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground hidden sm:inline-block">GymOS /</span>
          <h1 className="text-base font-semibold tracking-tight text-foreground">{currentTitle}</h1>
        </div>
      </div>

      {/* Actions: Quick Search, Notifications, Quick Action */}
      <div className="flex items-center gap-3">
        {/* Search / Command Trigger Input */}
        <div className="relative hidden md:flex items-center">
          <Search className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search members, plans, phone... (Ctrl+K)"
            readOnly
            onClick={onSearchClick}
            className="h-9 w-64 rounded-lg border border-input bg-background/50 pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-ring hover:bg-accent/40 transition-colors"
          />
          <kbd className="absolute right-2.5 px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono text-muted-foreground border border-border">
            ⌘K
          </kbd>
        </div>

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
        <Button size="sm" onClick={onQuickActionClick} className="gap-1.5 shadow-sm">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline-block">Quick Action</span>
        </Button>
      </div>
    </header>
  )
}
