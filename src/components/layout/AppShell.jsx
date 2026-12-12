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

export function AppShell({ children }) {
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
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground selection:bg-primary/20">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 h-full">
        <Sidebar />
      </aside>

      {/* Mobile Drawer Sheet Navigation */}
      <Sheet isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} side="left">
        <Sidebar onItemClick={() => setMobileMenuOpen(false)} />
      </Sheet>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col h-full overflow-hidden min-w-0">
        <Topbar
          onMenuClick={() => setMobileMenuOpen(true)}
          onQuickActionClick={() => setQuickActionOpen(true)}
          onSearchClick={() => setGlobalSearchOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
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
