import { NavLink, Outlet } from 'react-router-dom';
import { Home, CalendarDays, Dumbbell, LineChart, Receipt, LogOut, UserCircle } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useSettings } from '../../lib/hooks';
import { Logo, ThemeButton } from '../../components/Layout';
import { cx } from '../../components/ui';

const NAV = [
  { to: '/portal', end: true, icon: Home, label: 'Home' }, { to: '/portal/classes', icon: CalendarDays, label: 'Classes' },
  { to: '/portal/training', icon: Dumbbell, label: 'Training' }, { to: '/portal/progress', icon: LineChart, label: 'Progress' },
  { to: '/portal/billing', icon: Receipt, label: 'Billing' },
];
export default function PortalLayout() {
  const { logout } = useAuth();
  const { data: s } = useSettings();
  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/80 backdrop-blur dark:border-white/5 dark:bg-ink-950/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4">
          <Logo settings={s} />
          <nav className="ml-6 hidden gap-1 md:flex">{NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('rounded-lg px-3 py-1.5 text-sm font-medium', isActive ? 'bg-brand-400/20 text-brand-800 dark:text-brand-300' : 'muted hover:text-ink-900 dark:hover:text-white')}>{n.label}</NavLink>)}</nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeButton />
            <NavLink to="/portal/account" className="btn-ghost btn-sm" title="Account"><UserCircle className="h-5 w-5" /></NavLink>
            <button onClick={logout} className="btn-ghost btn-sm" title="Sign out"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-white/5 dark:bg-ink-950/95">
        {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium', isActive ? 'text-brand-600 dark:text-brand-400' : 'muted')}><n.icon className="h-5 w-5" />{n.label}</NavLink>)}
      </nav>
    </div>
  );
}
