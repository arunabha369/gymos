import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, Users, ScanLine, Wallet, ListChecks } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { canAccess } from '@/lib/access'
import React, { useState, useEffect } from 'react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { Sheet } from '@/components/ui/sheet'
import { QuickActionModal } from '@/components/layout/QuickActionModal'
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal'
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { QuickCheckInModal } from '@/components/admin/attendance/QuickCheckInModal'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { AssignMembershipModal } from '@/components/admin/memberships/AssignMembershipModal'

export function AppShell({ children, banner }) {
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const links = [
    ['/dashboard', 'Home', LayoutDashboard], ['/members', 'Members', Users],
    ['/attendance', 'Visits', ScanLine], ['/payments', 'Payments', Wallet],
    ['/follow-ups', 'Follow-ups', ListChecks]
  ].filter(([path]) => canAccess(profile?.role, path))
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [quickActionOpen, setQuickActionOpen] = useState(false)
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false)

  // Operational Modal States for Quick Actions
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false)
  const [isAssignMembershipOpen, setIsAssignMembershipOpen] = useState(false)

  // Ctrl+K / Cmd+K global search hotkey listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setGlobalSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="gym-shell flex h-dvh w-full overflow-hidden bg-background text-foreground selection:bg-primary/20">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-56 xl:w-60 shrink-0 h-full">
        <Sidebar />
      </aside>

      {/* Mobile Drawer Sheet Navigation */}
      <Sheet isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} side="left">
        <Sidebar onItemClick={() => setMobileMenuOpen(false)} />
      </Sheet>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col h-full overflow-hidden min-w-0">
        {banner}
        <Topbar
          onMenuClick={() => setMobileMenuOpen(true)}
          onQuickActionClick={() => setQuickActionOpen(true)}
          onSearchClick={() => setGlobalSearchOpen(true)}
        />

        <main key={pathname} className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 xl:p-8">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
        <nav className="phone-nav flex lg:hidden" aria-label="Main navigation">
          {links.map(([path, label, Icon]) => (
            <NavLink key={path} to={path}>
              <Icon size={20} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Global Command Search Modal */}
      <GlobalSearchModal
        isOpen={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        onOpenAddMember={() => setIsAddMemberOpen(true)}
        onOpenCheckIn={() => setIsCheckInOpen(true)}
        onOpenRecordPayment={() => setIsRecordPaymentOpen(true)}
      />

      {/* GymOS Quick Action Launcher Modal */}
      <QuickActionModal
        isOpen={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
        onOpenAddMember={() => setIsAddMemberOpen(true)}
        onOpenCheckIn={() => setIsCheckInOpen(true)}
        onOpenRecordPayment={() => setIsRecordPaymentOpen(true)}
        onOpenAddMembership={() => setIsAssignMembershipOpen(true)}
      />

      {/* Operational Workflow Modals */}
      <MemberFormModal
        isOpen={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
      />

      <QuickCheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        onOpenAssignMembership={() => setIsAssignMembershipOpen(true)}
      />

      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        onClose={() => setIsRecordPaymentOpen(false)}
      />

      <AssignMembershipModal
        isOpen={isAssignMembershipOpen}
        onClose={() => setIsAssignMembershipOpen(false)}
      />
    </div>
  )
}
