import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'
import { AppShell } from '@/components/layout/AppShell'
import { ThemeProvider } from '@/context/ThemeContext'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { PendingApproval } from '@/components/auth/PendingApproval'
import { canAccess } from '@/lib/access'
import { Dumbbell, Loader2 } from 'lucide-react'

// Pages load on demand so the first screen opens faster.
const page = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })))

const Login = page(() => import('@/pages/Login'), 'Login')
const ResetPassword = page(() => import('@/pages/ResetPassword'), 'ResetPassword')
const Website = page(() => import('@/pages/public/Website'), 'Website')
const Dashboard = page(() => import('@/pages/admin/Dashboard'), 'Dashboard')
const Members = page(() => import('@/pages/admin/Members'), 'Members')
const MemberDetails = page(() => import('@/pages/admin/MemberDetails'), 'MemberDetails')
const MembershipPlans = page(() => import('@/pages/admin/MembershipPlans'), 'MembershipPlans')
const Attendance = page(() => import('@/pages/admin/Attendance'), 'Attendance')
const Payments = page(() => import('@/pages/admin/Payments'), 'Payments')
const FollowUps = page(() => import('@/pages/admin/FollowUps'), 'FollowUps')
const Trainers = page(() => import('@/pages/admin/Trainers'), 'Trainers')
const Appointments = page(() => import('@/pages/admin/Appointments'), 'Appointments')
const Enquiries = page(() => import('@/pages/admin/Enquiries'), 'Enquiries')
const Reports = page(() => import('@/pages/admin/Reports'), 'Reports')
const Settings = page(() => import('@/pages/admin/Settings'), 'Settings')
const Profile = page(() => import('@/pages/admin/Profile'), 'Profile')
const Team = page(() => import('@/pages/admin/Team'), 'Team')

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
    </div>
  )
}

// Sends people to the dashboard when their role can't open a page.
function RoleRoute({ path, children }) {
  const { profile } = useAuth()
  if (!canAccess(profile?.role, path)) return <Navigate to="/dashboard" replace />
  return children
}

const guarded = (path, element) => <RoleRoute path={path}>{element}</RoleRoute>

function AdminLayout() {
  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/members" element={guarded('/members', <Members />)} />
          <Route path="/members/:memberId" element={guarded('/members', <MemberDetails />)} />
          <Route path="/membership-plans" element={guarded('/membership-plans', <MembershipPlans />)} />
          <Route path="/attendance" element={guarded('/attendance', <Attendance />)} />
          <Route path="/payments" element={guarded('/payments', <Payments />)} />
          <Route path="/follow-ups" element={guarded('/follow-ups', <FollowUps />)} />
          <Route path="/trainers" element={guarded('/trainers', <Trainers />)} />
          <Route path="/appointments" element={guarded('/appointments', <Appointments />)} />
          <Route path="/enquiries" element={guarded('/enquiries', <Enquiries />)} />
          <Route path="/reports" element={guarded('/reports', <Reports />)} />
          <Route path="/settings" element={guarded('/settings', <Settings />)} />
          <Route path="/team" element={guarded('/team', <Team />)} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  )
}

function FullScreenLoader() {
  const { pathname } = useLocation()
  if (['/', '/membership', '/contact'].includes(pathname)) {
    return (
      <div role="status" className="grid min-h-screen place-items-center bg-[#090909] text-[#b8ff2c]">
        <Loader2 className="motion-safe:animate-spin" aria-label="Loading gym" />
      </div>
    )
  }
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background text-foreground">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
          <Dumbbell className="h-6 w-6 animate-pulse" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-lg font-bold tracking-tight text-foreground">Fitness Studio</h1>
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            <span>Authenticating management session...</span>
          </p>
        </div>
      </div>
    </div>
  )
}

function AppRoutes() {
  const { user, profile, loading, recoveryMode } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenLoader />

  // Logged out: public website at "/", sign-in, and the password reset page.
  if (!user) {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route path="/" element={<Website />} />
          <Route path="/membership" element={<Website page="membership" />} />
          <Route path="/contact" element={<Website page="contact" />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    )
  }

  // Opened from a password reset email: choose a new password first.
  if (recoveryMode && location.pathname !== '/reset-password') {
    return <Navigate to="/reset-password" replace />
  }

  if (location.pathname === '/reset-password') {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <ResetPassword />
      </Suspense>
    )
  }

  // Signed up but not approved by the owner or an admin yet.
  if (profile && profile.is_active === false) return <PendingApproval />

  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="/" element={<Website />} />
        <Route path="/membership" element={<Website page="membership" />} />
        <Route path="/contact" element={<Website page="contact" />} />
        <Route path="/website" element={<Website />} />
        <Route path="/website/membership" element={<Website page="membership" />} />
        <Route path="/website/contact" element={<Website page="contact" />} />
        <Route path="/*" element={<AdminLayout />} />
      </Routes>
    </Suspense>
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
