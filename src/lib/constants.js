import {
  LayoutDashboard,
  Users,
  CreditCard,
  CalendarCheck,
  Dumbbell,
  UserCheck,
  HelpCircle,
  BarChart3,
  Settings,
  User,
  UsersRound,
  PhoneCall
} from 'lucide-react'

export const NAVIGATION_ITEMS = [
  {
    group: 'Overview',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard }
    ]
  },
  {
    group: 'Management',
    items: [
      { name: 'Members', path: '/members', icon: Users },
      { name: 'Membership Plans', path: '/membership-plans', icon: CreditCard },
      { name: 'Attendance', path: '/attendance', icon: CalendarCheck },
      { name: 'Payments', path: '/payments', icon: Dumbbell },
      { name: 'Follow-ups', path: '/follow-ups', icon: PhoneCall }
    ]
  },
  {
    group: 'Operations',
    items: [
      { name: 'Trainers', path: '/trainers', icon: UserCheck },
      { name: 'Appointments', path: '/appointments', icon: CalendarCheck },
      { name: 'Enquiries', path: '/enquiries', icon: HelpCircle },
      { name: 'Reports', path: '/reports', icon: BarChart3 }
    ]
  },
  {
    group: 'System',
    items: [
      { name: 'Team & Roles', path: '/team', icon: UsersRound },
      { name: 'Settings', path: '/settings', icon: Settings },
      { name: 'Profile', path: '/profile', icon: User }
    ]
  }
]

export const ENQUIRY_STATUS_CONFIG = {
  new: { label: 'New Lead', variant: 'primary', bgClass: 'bg-primary/10 text-primary border-primary/20' },
  contacted: { label: 'Contacted', variant: 'sky', bgClass: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
  followup: { label: 'Follow Up', variant: 'amber', bgClass: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  converted: { label: 'Converted', variant: 'emerald', bgClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  closed: { label: 'Closed', variant: 'muted', bgClass: 'bg-muted text-muted-foreground border-border' }
}

export const USER_ROLES = {
  owner: { label: 'Gym Owner', tagColor: 'bg-primary/15 text-primary' },
  admin: { label: 'Administrator', tagColor: 'bg-sky-500/15 text-sky-400' },
  staff: { label: 'Desk Staff', tagColor: 'bg-slate-700/50 text-slate-300' },
  trainer: { label: 'Fitness Trainer', tagColor: 'bg-emerald-500/15 text-emerald-400' }
}
