import React from 'react'
import { Dialog } from '@/components/ui/dialog'
import { UserPlus, CreditCard, CalendarCheck } from 'lucide-react'

import { useAuth } from '@/hooks/useAuth'
import { canSeeMoney } from '@/lib/access'

export function QuickActionModal({
  isOpen,
  onClose,
  onOpenAddMember,
  onOpenRecordPayment,
  onOpenCheckIn
}) {
  const { profile } = useAuth()
  const handleAction = (actionType) => {
    onClose()
    if (actionType === 'addMember' && onOpenAddMember) {
      onOpenAddMember()
    } else if (actionType === 'checkIn' && onOpenCheckIn) {
      onOpenCheckIn()
    } else if (actionType === 'recordPayment' && onOpenRecordPayment) {
      onOpenRecordPayment()
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="GymOS Quick Actions"
      description="Select an operational workflow to perform instant actions."
      maxWidth="max-w-xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-2">
        <button
          type="button"
          onClick={() => handleAction('addMember')}
          className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card/60 hover:bg-primary/10 hover:border-primary/40 transition-all text-center group cursor-pointer"
        >
          <UserPlus className="w-6 h-6 text-primary mb-2 group-hover:scale-110 transition-transform" />
          <span className="text-xs font-semibold text-foreground">Add New Member</span>
          <span className="text-[10px] text-muted-foreground mt-0.5">Register new gym member</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction('checkIn')}
          className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card/60 hover:bg-emerald-500/10 hover:border-emerald-500/40 transition-all text-center group cursor-pointer"
        >
          <CalendarCheck className="w-6 h-6 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
          <span className="text-xs font-semibold text-foreground">Check-In Member</span>
          <span className="text-[10px] text-muted-foreground mt-0.5">Record attendance entry</span>
        </button>

        {canSeeMoney(profile?.role) && (
        <button
          type="button"
          onClick={() => handleAction('recordPayment')}
          className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card/60 hover:bg-amber-500/10 hover:border-amber-500/40 transition-all text-center group cursor-pointer"
        >
          <CreditCard className="w-6 h-6 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
          <span className="text-xs font-semibold text-foreground">Record Payment</span>
          <span className="text-[10px] text-muted-foreground mt-0.5">Record payment transaction</span>
        </button>
        )}
      </div>
    </Dialog>
  )
}
