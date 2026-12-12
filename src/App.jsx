import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'
import { AppShell } from '@/components/layout/AppShell'
import { ThemeProvider } from '@/context/ThemeContext'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { Dumbbell, Loader2 } from 'lucide-react'

// Page Imports
import { Login } from '@/pages/Login'
import { Dashboard } from '@/pages/admin/Dashboard'
import { Members } from '@/pages/admin/Members'
import { MemberDetails } from '@/pages/admin/MemberDetails'
import { MembershipPlans } from '@/pages/admin/MembershipPlans'
import { Attendance } from '@/pages/admin/Attendance'
import { Payments } from '@/pages/admin/Payments'
import { Trainers } from '@/pages/admin/Trainers'
import { Appointments } from '@/pages/admin/Appointments'
import { Enquiries } from '@/pages/admin/Enquiries'
import { Reports } from '@/pages/admin/Reports'
import { Settings } from '@/pages/admin/Settings'
import { Profile } from '@/pages/admin/Profile'

function AdminLayout() {
  return (
    <AppShell>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/members" element={<Members />} />
        <Route path="/members/:memberId" element={<MemberDetails />} />
        <Route path="/membership-plans" element={<MembershipPlans />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/trainers" element={<Trainers />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/enquiries" element={<Enquiries />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  )
}

function AppRoutes() {
  const { user, loading } = useAuth()

  // Initial Session Detection Loading State
  if (loading) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Dumbbell className="h-6 h-6 animate-pulse" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-lg font-bold tracking-tight text-foreground">GymOS</h1>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              <span>Authenticating management session...</span>
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Unauthenticated User (Not Logged In) -> Route /login to Login UI, all other routes to /login
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  // Authenticated User (Logged In) -> Route /login to /dashboard, all other routes to Admin Layout
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/dashboard" replace />} />
      <Route path="/*" element={<AdminLayout />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <AppRoutes />
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
