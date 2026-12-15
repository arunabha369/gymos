import React, { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { canAccess } from '@/lib/access'
import { useAuth } from '@/hooks/useAuth'

const page = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })))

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

export function AdminLayout({ banner }) {
  return (
    <AppShell banner={banner}>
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
