import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Dumbbell, Loader2 } from 'lucide-react'

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  // 1. Initial Session Detection Loading State (Prevents login route flashing)
  if (loading) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Dumbbell className="h-6 h-6 animate-pulse" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-lg font-bold tracking-tight">Fitness Studio</h1>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              <span>Authenticating management session...</span>
            </p>
          </div>
        </div>
      </div>
    )
  }

  // 2. Unauthenticated -> Redirect to /login
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // 3. Authenticated -> Render protected layout/route
  return children ? children : <Outlet />
}
