import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/ui/dialog'
import { searchGlobal } from '@/services/globalSearchService'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  Search,
  Users,
  CreditCard,
  Layers,
  Dumbbell,
  ArrowRight,
  UserPlus,
  CalendarCheck,
  LayoutDashboard,
  Calendar,
  HelpCircle,
  BarChart3,
  Settings,
  X,
  Sparkles
} from 'lucide-react'

export function GlobalSearchModal({
  isOpen,
  onClose,
  onOpenAddMember,
  onOpenRecordPayment,
  onOpenCheckIn
}) {
  const navigate = useNavigate()
  const inputRef = useRef(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState({ members: [], payments: [], plans: [], trainers: [] })

  // Static Quick System Navigation Shortcuts
  const systemShortcuts = [
    { id: 'nav-dash', title: 'Dashboard', desc: 'Main overview metrics & expiring memberships', icon: LayoutDashboard, path: '/' },
    { id: 'nav-members', title: 'Members Management', desc: 'View all registered gym members', icon: Users, path: '/members' },
    { id: 'nav-plans', title: 'Membership Plans', desc: 'Manage subscription tiers & pricing', icon: Layers, path: '/plans' },
    { id: 'nav-payments', title: 'Payments & Revenue', desc: 'Financial transaction ledger & receipts', icon: CreditCard, path: '/payments' },
    { id: 'nav-attendance', title: 'Attendance Log', desc: 'Live check-in activity & QR scanner', icon: CalendarCheck, path: '/attendance' },
    { id: 'nav-trainers', title: 'Trainers', desc: 'Personal trainers & appointment schedules', icon: Dumbbell, path: '/trainers' },
    { id: 'nav-enquiries', title: 'Enquiries & Leads', desc: 'Prospect enquiries & sales conversion', icon: HelpCircle, path: '/enquiries' },
    { id: 'nav-reports', title: 'Business Reports', desc: 'Executive intelligence & financial analytics', icon: BarChart3, path: '/reports' },
    { id: 'nav-settings', title: 'Gym Settings', desc: 'Organization profile & branding config', icon: Settings, path: '/settings' }
  ]

  // Static Quick Action Workflows
  const quickActions = [
    { id: 'action-add', title: 'Add New Member', desc: 'Register a new member contract', icon: UserPlus, action: 'addMember' },
    { id: 'action-checkin', title: 'Check-In Member', desc: 'Record attendance entry log', icon: CalendarCheck, action: 'checkIn' },
    { id: 'action-payment', title: 'Record Payment', desc: 'Collect payment or clear dues', icon: CreditCard, action: 'recordPayment' }
  ]

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearchTerm('')
      setResults({ members: [], payments: [], plans: [], trainers: [] })
      setTimeout(() => inputRef.current?.focus(), 80)
    }
  }, [isOpen])

  // Debounced search effect
  useEffect(() => {
    if (!searchTerm.trim()) {
      setResults({ members: [], payments: [], plans: [], trainers: [] })
      setSearching(false)
      return
    }

    setSearching(true)
    const timer = setTimeout(async () => {
      const res = await searchGlobal(searchTerm)
      setResults(res)
      setSearching(false)
    }, 200)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const handleSelectNav = (path) => {
    onClose()
    navigate(path)
  }

  const handleSelectAction = (act) => {
    onClose()
    if (act === 'addMember' && onOpenAddMember) onOpenAddMember()
    else if (act === 'checkIn' && onOpenCheckIn) onOpenCheckIn()
    else if (act === 'recordPayment' && onOpenRecordPayment) onOpenRecordPayment()
  }

  const handleSelectMember = (memberId) => {
    onClose()
    navigate(`/members?id=${memberId}`)
  }

  const handleSelectPayment = () => {
    onClose()
    navigate('/payments')
  }

  const handleSelectPlan = () => {
    onClose()
    navigate('/plans')
  }

  const handleSelectTrainer = (trainerId) => {
    onClose()
    navigate(`/trainers?id=${trainerId}`)
  }

  const hasSearchResults =
    results.members.length > 0 ||
    results.payments.length > 0 ||
    results.plans.length > 0 ||
    results.trainers.length > 0

  const filteredShortcuts = systemShortcuts.filter(s =>
    s.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const filteredActions = quickActions.filter(a =>
    a.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Search the studio"
      maxWidth="max-w-2xl"
      className="p-0 overflow-hidden border-border/80 bg-card shadow-2xl"
    >
      <div className="flex flex-col">
        {/* Search Header Input Bar */}
        <div className="relative flex items-center border-b border-border/70 px-4 py-3.5 bg-muted/20">
          <Search className="w-5 h-5 text-primary shrink-0 mr-3 animate-pulse" />
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Find members, phone numbers, receipts, plans or trainers"
            placeholder="Name or code"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {searchTerm ? (
            <button
              aria-label="Clear search" onClick={() => setSearchTerm('')}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:block px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono text-muted-foreground border border-border">
              ESC
            </kbd>
          )}
        </div>

        {/* Results Container */}
        <div className="pt-4 space-y-5">
          {searching && (
            <div className="py-8 text-center space-y-2">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground">Searching live database...</p>
            </div>
          )}

          {!searching && searchTerm.trim() !== '' && !hasSearchResults && filteredShortcuts.length === 0 && filteredActions.length === 0 && (
            <div className="py-10 text-center space-y-2">
              <Search className="w-8 h-8 text-muted-foreground/50 mx-auto" />
              <p className="text-sm font-semibold text-foreground">No matches found for "{searchTerm}"</p>
              <p className="text-xs text-muted-foreground">Try searching by member name, phone, receipt number (e.g. GYM-RCP), or plan name.</p>
            </div>
          )}

          {/* 1. MEMBERS SEARCH RESULTS */}
          {!searching && results.members.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                <span className="flex items-center gap-1.5 text-primary">
                  <Users className="w-3.5 h-3.5" />
                  Members ({results.members.length})
                </span>
                <span>Click to view details</span>
              </div>
              <div className="space-y-1">
                {results.members.map((member) => (
                  <button
                    key={member.id}
                    onClick={() => handleSelectMember(member.id)}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-border/50 bg-muted/20 hover:bg-primary/10 hover:border-primary/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/20 text-primary font-bold flex items-center justify-center border border-primary/30 shrink-0">
                        {member.full_name?.charAt(0) || 'M'}
                      </div>
                      <div>
                        <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors block">
                          {member.full_name}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {member.member_code} • Ph: {member.phone}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. PAYMENTS & RECEIPTS SEARCH RESULTS */}
          {!searching && results.payments.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CreditCard className="w-3.5 h-3.5" />
                  Payments & Receipts ({results.payments.length})
                </span>
              </div>
              <div className="space-y-1">
                {results.payments.map((pmt) => (
                  <button
                    key={pmt.id}
                    onClick={handleSelectPayment}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-border/50 bg-muted/20 hover:bg-emerald-500/10 hover:border-emerald-500/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center border border-emerald-500/30 shrink-0">
                        ₹
                      </div>
                      <div>
                        <span className="font-bold text-xs text-foreground group-hover:text-emerald-400 transition-colors block font-mono">
                          {pmt.receipt_number || 'Receipt Record'}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {pmt.members?.full_name || 'Member'} • Method: {(pmt.payment_method || 'cash').toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-xs text-emerald-400 font-mono block">
                        {formatCurrency(pmt.amount)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDate(pmt.paid_at)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3. MEMBERSHIP PLANS RESULTS */}
          {!searching && results.plans.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                <span className="flex items-center gap-1.5 text-sky-400">
                  <Layers className="w-3.5 h-3.5" />
                  Membership Plans ({results.plans.length})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.plans.map((plan) => (
                  <button
                    key={plan.id}
                    onClick={handleSelectPlan}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-border/50 bg-muted/20 hover:bg-sky-500/10 hover:border-sky-500/40 transition-all text-left group"
                  >
                    <div>
                      <span className="font-bold text-xs text-foreground group-hover:text-sky-400 transition-colors block">
                        {plan.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Duration: {plan.duration_days} Days
                      </span>
                    </div>
                    <span className="font-extrabold text-xs text-sky-400 font-mono">
                      {formatCurrency(plan.price)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. TRAINERS RESULTS */}
          {!searching && results.trainers.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                <span className="flex items-center gap-1.5 text-amber-400">
                  <Dumbbell className="w-3.5 h-3.5" />
                  Trainers ({results.trainers.length})
                </span>
              </div>
              <div className="space-y-1">
                {results.trainers.map((trainer) => (
                  <button
                    key={trainer.id}
                    onClick={() => handleSelectTrainer(trainer.id)}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-border/50 bg-muted/20 hover:bg-amber-500/10 hover:border-amber-500/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center border border-amber-500/30 shrink-0">
                        {trainer.name?.charAt(0) || 'T'}
                      </div>
                      <div>
                        <span className="font-bold text-xs text-foreground group-hover:text-amber-400 transition-colors block">
                          {trainer.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {trainer.specialization || 'Personal Trainer'}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 5. QUICK ACTIONS & SHORTCUTS (Show when no active query or matching) */}
          {!searching && (!searchTerm.trim() || filteredActions.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Quick Workflows
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(searchTerm.trim() ? filteredActions : quickActions).map((act) => {
                  const IconComp = act.icon
                  return (
                    <button
                      key={act.id}
                      onClick={() => handleSelectAction(act.action)}
                      className="p-3 rounded-xl border border-border/60 bg-muted/20 hover:bg-primary/10 hover:border-primary/40 transition-all text-left space-y-1 group"
                    >
                      <IconComp className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
                      <span className="font-bold text-xs text-foreground block">{act.title}</span>
                      <span className="text-[10px] text-muted-foreground block">{act.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 6. SYSTEM NAVIGATION SHORTCUTS */}
          {!searching && (!searchTerm.trim() || filteredShortcuts.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                Navigation Shortcuts
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(searchTerm.trim() ? filteredShortcuts : systemShortcuts).map((item) => {
                  const IconComp = item.icon
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectNav(item.path)}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-border/40 bg-muted/10 hover:bg-accent hover:border-border transition-all text-left group"
                    >
                      <div className="p-2 rounded-lg bg-background text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors block">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-muted-foreground block">
                          {item.desc}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  )
}
