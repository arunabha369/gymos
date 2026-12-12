import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard, Users, ScanLine, CalendarDays, Target, Receipt, Layers, ShoppingBag, Wallet, Dumbbell, Salad, UserCog,
  Wrench, Lock, Megaphone, BarChart3, BellRing, Settings, Menu, X, Sun, Moon, Bell, LogOut, Search, ChevronDown, KeyRound, Monitor,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useApi, useSettings, useAction } from '../lib/hooks';
import api, { fileUrl } from '../lib/api';
import { Avatar, Badge, cx } from './ui';
import { ago } from '../lib/format';

export const APP_NAME = 'GymOS';
const ALL = ['admin', 'staff', 'trainer'];
const MGR = ['admin', 'staff'];
const nav = [
  { group: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL }] },
  { group: 'Front desk', items: [
    { to: '/members', label: 'Members', icon: Users, roles: ALL },
    { to: '/attendance', label: 'Check-in', icon: ScanLine, roles: ALL },
    { to: '/classes', label: 'Classes', icon: CalendarDays, roles: ALL },
    { to: '/leads', label: 'Leads & enquiries', icon: Target, roles: ALL },
    { to: '/reminders', label: 'Renewals & dues', icon: BellRing, roles: MGR },
  ] },
  { group: 'Money', items: [
    { to: '/billing', label: 'Billing', icon: Receipt, roles: MGR },
    { to: '/plans', label: 'Plans', icon: Layers, roles: MGR },
    { to: '/store', label: 'Store & POS', icon: ShoppingBag, roles: MGR },
    { to: '/expenses', label: 'Expenses', icon: Wallet, roles: MGR },
  ] },
  { group: 'Training', items: [
    { to: '/workouts', label: 'Workout plans', icon: Dumbbell, roles: ALL },
    { to: '/diets', label: 'Diet plans', icon: Salad, roles: ALL },
  ] },
  { group: 'Gym', items: [
    { to: '/staff', label: 'Staff & trainers', icon: UserCog, roles: MGR },
    { to: '/equipment', label: 'Equipment', icon: Wrench, roles: ALL },
    { to: '/lockers', label: 'Lockers', icon: Lock, roles: MGR },
    { to: '/announcements', label: 'Announcements', icon: Megaphone, roles: ALL },
  ] },
  { group: 'Insights', items: [
    { to: '/reports', label: 'Reports', icon: BarChart3, roles: MGR },
    { to: '/settings', label: 'Settings', icon: Settings, roles: ['admin'] },
  ] },
];

export function Logo({ settings, compact }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      {settings?.logo ? <img src={fileUrl(settings.logo)} className="h-9 w-9 rounded-xl object-cover" alt="" /> : (
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-950 ring-1 ring-white/10 dark:bg-brand-400">
          <Dumbbell className="h-5 w-5 text-brand-400 dark:text-ink-950" />
        </span>
      )}
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-[15px] font-bold">{settings?.gymName || APP_NAME}</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[.18em] text-brand-600 dark:text-brand-400">Powered by {APP_NAME}</span>
        </span>
      )}
    </Link>
  );
}

function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-ink-950/50 lg:hidden" onClick={onClose} />}
      <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-ink-200/70 bg-white transition-transform dark:border-white/5 dark:bg-ink-950 lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-16 items-center justify-between px-5">
          <Logo settings={settings} />
          <button className="btn-ghost btn-sm lg:hidden" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2">
          {nav.map((g) => {
            const items = g.items.filter((i) => i.roles.includes(user?.role));
            if (!items.length) return null;
            return (
              <div key={g.group}>
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-ink-400 dark:text-ink-500">{g.group}</p>
                <div className="space-y-0.5">
                  {items.map((i) => (
                    <NavLink key={i.to} to={i.to} onClick={onClose} className={({ isActive }) => cx('nav-link', isActive && 'active')}>
                      <i.icon className="h-[18px] w-[18px]" />{i.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="m-3 rounded-2xl bg-gradient-to-br from-brand-400/20 via-brand-400/5 to-transparent p-4 ring-1 ring-brand-400/20">
          <p className="text-sm font-semibold">Front-desk kiosk</p>
          <p className="mt-0.5 text-xs muted">Members scan their QR to check in.</p>
          <Link to="/kiosk" className="btn-primary btn-sm mt-3 w-full"><Monitor className="h-3.5 w-3.5" />Open kiosk</Link>
        </div>
      </aside>
    </>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const ref = useRef();
  useEffect(() => {
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const t = setTimeout(() => api.get('/dashboard/search', { params: { q } }).then(setRes).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);
  const go = (to) => { setOpen(false); setQ(''); nav(to); };
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search members, phone, code, leads…" className="input h-10 border-transparent bg-ink-100 pl-9 pr-14 dark:border-transparent dark:bg-white/5" />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink-200 px-1.5 text-[10px] text-ink-400 dark:border-white/10 sm:block">Ctrl K</kbd>
      {open && res && (
        <div className="card absolute left-0 right-0 top-12 z-50 max-h-96 overflow-y-auto p-2 dark:bg-ink-900">
          {!res.members.length && !res.leads.length && !res.staff.length && <p className="p-3 text-sm muted">No matches for “{q}”</p>}
          {res.members.map((m) => (
            <button key={m._id} onMouseDown={() => go(`/members/${m._id}`)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-ink-100 dark:hover:bg-white/5">
              <Avatar src={m.photo} name={m.name} size={32} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{m.name}</p><p className="text-xs muted">{m.memberCode} · {m.phone}</p></div>
              <Badge status={m.status} />
            </button>
          ))}
          {res.leads.map((l) => (
            <button key={l._id} onMouseDown={() => go('/leads')} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-ink-100 dark:hover:bg-white/5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-violet-500/15 text-violet-500"><Target className="h-4 w-4" /></span>
              <div className="flex-1"><p className="text-sm font-medium">{l.name}</p><p className="text-xs muted">Lead · {l.phone}</p></div><Badge status={l.status} />
            </button>
          ))}
          {res.staff.map((s) => (
            <button key={s._id} onMouseDown={() => go('/staff')} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-ink-100 dark:hover:bg-white/5">
              <Avatar src={s.photo} name={s.name} size={32} /><div className="flex-1"><p className="text-sm font-medium">{s.name}</p><p className="text-xs capitalize muted">{s.role}</p></div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Notifications() {
  const [open, setOpen] = useState(false);
  const { data } = useApi('notifications', '/notifications', { refetchInterval: 60_000 });
  const readAll = useAction(() => api.post('/notifications/read-all'), { invalidate: ['notifications'] });
  const nav = useNavigate();
  const icon = { expiry: '⏳', due: '💸', birthday: '🎂', followup: '📞', lowstock: '📦', service: '🔧', info: 'ℹ️' };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="btn-ghost relative !p-2.5" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {data?.unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 top-12 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden dark:bg-ink-900">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3 dark:border-white/5">
              <p className="font-semibold">Notifications</p>
              <button className="text-xs font-semibold text-brand-600 dark:text-brand-400" onClick={() => readAll.mutate()}>Mark all read</button>
            </div>
            <div className="max-h-[26rem] overflow-y-auto">
              {!data?.items?.length && <p className="p-6 text-center text-sm muted">You're all caught up 🎉</p>}
              {data?.items?.map((n) => (
                <button key={n._id} onClick={() => { setOpen(false); api.post(`/notifications/${n._id}/read`); if (n.link) nav(n.link); }} className={cx('flex w-full gap-3 border-b border-ink-100 px-4 py-3 text-left hover:bg-ink-50 dark:border-white/5 dark:hover:bg-white/[.03]', !n.read && 'bg-brand-400/[.06]')}>
                  <span className="text-lg">{icon[n.type] || '🔔'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{n.title}</span>
                    <span className="block text-xs muted">{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-ink-400">{ago(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-ink-100 dark:hover:bg-white/5">
        <Avatar src={user?.avatar} name={user?.name} size={32} />
        <span className="hidden text-left sm:block"><span className="block text-sm font-semibold leading-tight">{user?.name}</span><span className="block text-[11px] capitalize muted">{user?.role}</span></span>
        <ChevronDown className="hidden h-4 w-4 text-ink-400 sm:block" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 top-12 z-50 w-52 p-1.5 dark:bg-ink-900">
            <button className="nav-link w-full" onClick={() => { setOpen(false); nav('/account'); }}><KeyRound className="h-4 w-4" />Account & password</button>
            <button className="nav-link w-full text-rose-500" onClick={() => { logout(); nav('/login'); }}><LogOut className="h-4 w-4" />Log out</button>
          </div>
        </>
      )}
    </div>
  );
}

export function ThemeButton() {
  const [theme, toggle] = useTheme();
  return <button onClick={toggle} className="btn-ghost !p-2.5" aria-label="Toggle theme">{theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>;
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => window.scrollTo(0, 0), [loc.pathname]);
  return (
    <div className="min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-ink-200/70 bg-white/80 px-4 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80 sm:px-6">
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1">
            <Link to="/attendance" className="btn-primary btn-sm mr-1 hidden md:inline-flex"><ScanLine className="h-3.5 w-3.5" />Quick check-in</Link>
            <ThemeButton />
            <Notifications />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
