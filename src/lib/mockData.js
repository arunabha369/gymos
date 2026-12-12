export const MOCK_DASHBOARD_STATS = {
  activeMembers: {
    value: '428',
    change: '+12.4%',
    isPositive: true,
    subtext: 'vs last month'
  },
  monthlyRevenue: {
    value: '₹3,42,500',
    change: '+18.2%',
    isPositive: true,
    subtext: 'vs last month'
  },
  todayAttendance: {
    value: '142',
    change: '+5.1%',
    isPositive: true,
    subtext: '84 active right now'
  },
  uncontactedEnquiries: {
    value: '7',
    change: '-3',
    isPositive: true,
    subtext: 'pending follow up'
  }
}

export const MOCK_REVENUE_CHART = [
  { month: 'Jan', revenue: 210000, attendance: 2900 },
  { month: 'Feb', revenue: 245000, attendance: 3100 },
  { month: 'Mar', revenue: 270000, attendance: 3350 },
  { month: 'Apr', revenue: 260000, attendance: 3200 },
  { month: 'May', revenue: 310000, attendance: 3800 },
  { month: 'Jun', revenue: 342500, attendance: 4280 },
]

export const MOCK_RECENT_ENQUIRIES = [
  {
    id: 'enq-1',
    name: 'Aarav Sharma',
    phone: '+91 98765 43210',
    interestedPlan: 'Yearly Pro Pass',
    preferredContact: 'WhatsApp',
    status: 'new',
    createdAt: '10 mins ago'
  },
  {
    id: 'enq-2',
    name: 'Priya Patel',
    phone: '+91 98123 45678',
    interestedPlan: 'Monthly Fitness',
    preferredContact: 'Phone',
    status: 'contacted',
    createdAt: '1 hour ago'
  },
  {
    id: 'enq-3',
    name: 'Rohan Verma',
    phone: '+91 97654 32109',
    interestedPlan: 'Quarterly Cardio',
    preferredContact: 'Email',
    status: 'followup',
    createdAt: '3 hours ago'
  },
  {
    id: 'enq-4',
    name: 'Ananya Gupta',
    phone: '+91 99887 66554',
    interestedPlan: 'Personal Training Pack',
    preferredContact: 'Phone',
    status: 'converted',
    createdAt: '5 hours ago'
  }
]

export const MOCK_EXPIRING_MEMBERSHIPS = [
  {
    id: 'mem-1',
    code: 'GYM-1042',
    name: 'Vikram Singh',
    plan: 'Quarterly Fitness',
    expiryDate: 'In 2 days',
    status: 'active'
  },
  {
    id: 'mem-2',
    code: 'GYM-1089',
    name: 'Sneha Reddy',
    plan: 'Monthly Pro',
    expiryDate: 'In 3 days',
    status: 'active'
  },
  {
    id: 'mem-3',
    code: 'GYM-1120',
    name: 'Kabir Mehta',
    plan: 'Half-Yearly Elite',
    expiryDate: 'Tomorrow',
    status: 'active'
  }
]
