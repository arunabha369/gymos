import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './lib/auth';
import Layout from './components/Layout';
import { Spinner } from './components/ui';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Members = lazy(() => import('./pages/Members'));
const MemberProfile = lazy(() => import('./pages/MemberProfile'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Kiosk = lazy(() => import('./pages/Kiosk'));
const Classes = lazy(() => import('./pages/Classes'));
const Leads = lazy(() => import('./pages/Leads'));
const Reminders = lazy(() => import('./pages/Reminders'));
const Billing = lazy(() => import('./pages/Billing'));
const Invoice = lazy(() => import('./pages/Invoice'));
const Plans = lazy(() => import('./pages/Plans'));
const Store = lazy(() => import('./pages/Store'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Workouts = lazy(() => import('./pages/Workouts'));
const Diets = lazy(() => import('./pages/Diets'));
const Staff = lazy(() => import('./pages/Staff'));
const Equipment = lazy(() => import('./pages/Equipment'));
const Lockers = lazy(() => import('./pages/Lockers'));
const Announcements = lazy(() => import('./pages/Announcements'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const Account = lazy(() => import('./pages/Account'));
const PortalLayout = lazy(() => import('./pages/portal/PortalLayout'));
const PortalHome = lazy(() => import('./pages/portal/PortalHome'));
const PortalClasses = lazy(() => import('./pages/portal/PortalClasses'));
const PortalTraining = lazy(() => import('./pages/portal/PortalTraining'));
const PortalProgress = lazy(() => import('./pages/portal/PortalProgress'));
const PortalBilling = lazy(() => import('./pages/portal/PortalBilling'));

function Guard({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'member' ? '/portal' : '/dashboard'} replace />;
  return children;
}
const STAFF = ['admin', 'staff', 'trainer'];
const MGR = ['admin', 'staff'];

export default function App() {
  return (
    <Suspense fallback={<Spinner className="min-h-screen" />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/kiosk" element={<Guard roles={STAFF}><Kiosk /></Guard>} />
        <Route path="/invoice/:id" element={<Guard><Invoice /></Guard>} />
        <Route element={<Guard roles={STAFF}><Layout /></Guard>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/members" element={<Members />} />
          <Route path="/members/:id" element={<MemberProfile />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/classes" element={<Classes />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/workouts" element={<Workouts />} />
          <Route path="/diets" element={<Diets />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/account" element={<Account />} />
          <Route path="/reminders" element={<Guard roles={MGR}><Reminders /></Guard>} />
          <Route path="/billing" element={<Guard roles={MGR}><Billing /></Guard>} />
          <Route path="/plans" element={<Guard roles={MGR}><Plans /></Guard>} />
          <Route path="/store" element={<Guard roles={MGR}><Store /></Guard>} />
          <Route path="/expenses" element={<Guard roles={MGR}><Expenses /></Guard>} />
          <Route path="/staff" element={<Guard roles={MGR}><Staff /></Guard>} />
          <Route path="/lockers" element={<Guard roles={MGR}><Lockers /></Guard>} />
          <Route path="/reports" element={<Guard roles={MGR}><Reports /></Guard>} />
          <Route path="/settings" element={<Guard roles={['admin']}><Settings /></Guard>} />
        </Route>
        <Route path="/portal" element={<Guard roles={['member']}><PortalLayout /></Guard>}>
          <Route index element={<PortalHome />} />
          <Route path="classes" element={<PortalClasses />} />
          <Route path="training" element={<PortalTraining />} />
          <Route path="progress" element={<PortalProgress />} />
          <Route path="billing" element={<PortalBilling />} />
          <Route path="account" element={<Account />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
