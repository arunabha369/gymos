import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { Dumbbell, Hourglass, LogOut, RefreshCw } from 'lucide-react'

// Shown to accounts that signed up but have not been approved by the owner or an admin yet.
export function PendingApproval() {
  const { profile, user, refreshProfile, signOut } = useAuth()
  const [checking, setChecking] = useState(false)

  const check = async () => {
    setChecking(true)
    await refreshProfile()
    setChecking(false)
  }

  return (
    <div className="studio-login flex min-h-svh w-full items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full min-w-0 max-w-md space-y-6 rounded-2xl border border-border bg-card p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
          <Dumbbell className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-400">
            <Hourglass className="h-3.5 w-3.5" />
            Waiting for approval
          </div>
          <h1 className="text-xl font-bold tracking-tight">Your account is almost ready</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {profile?.email || user?.email} needs to be approved by the gym owner or an admin before it can open the dashboard.
            Ask them to approve you under Team &amp; Roles.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1 gap-2 text-xs" onClick={check} isLoading={checking}>
            <RefreshCw className="h-4 w-4" />
            Check again
          </Button>
          <Button variant="outline" className="flex-1 gap-2 text-xs" onClick={signOut}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
