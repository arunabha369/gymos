import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { EnquiryDetailsModal } from '@/components/admin/enquiries/EnquiryDetailsModal'
import { NewEnquiryModal } from '@/components/admin/enquiries/NewEnquiryModal'
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { useToast } from '@/hooks/useToast'
import { fetchEnquiries, updateEnquiryStatus } from '@/services/enquiryService'
import { fetchMembers } from '@/services/memberService'
import { formatDate } from '@/lib/utils'
import { ENQUIRY_STATUS_CONFIG } from '@/lib/constants'
import {
  HelpCircle,
  Search,
  PhoneCall,
  UserCheck,
  Clock,
  Eye,
  Plus,
  Phone,
  Mail,
  UserPlus,
  MessageSquare,
  MessageCircle
} from 'lucide-react'

export function Enquiries() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [allEnquiries, setAllEnquiries] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [search, setSearch] = useState('')

  // Modals state
  const [selectedEnquiry, setSelectedEnquiry] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [isNewEnquiryOpen, setIsNewEnquiryOpen] = useState(false)

  // Quick Convert to Member pre-fill
  const [isMemberFormOpen, setIsMemberFormOpen] = useState(false)
  const [convertMemberData, setConvertMemberData] = useState(null)

  const loadEnquiries = useCallback(async () => {
    setLoading(true)
    try {
      // Fetch all enquiries to compute real pipeline counts for all tags
      const data = await fetchEnquiries({ status: 'all' })
      setAllEnquiries(data || [])
    } catch (err) {
      console.error('[Enquiries] Load error:', err)
      toast.error('Error', 'Could not fetch lead enquiries from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadEnquiries()
  }, [loadEnquiries])

  const handleOpenDetails = (enquiry) => {
    setSelectedEnquiry(enquiry)
    setIsDetailsOpen(true)
  }

  const handleQuickStatusChange = async (enquiryId, newStatus) => {
    try {
      await updateEnquiryStatus(enquiryId, newStatus)
      toast.success('Pipeline Updated', `Enquiry status moved to ${ENQUIRY_STATUS_CONFIG[newStatus]?.label || newStatus}.`)
      loadEnquiries()
    } catch (err) {
      console.error('[Enquiries] Status update error:', err)
      toast.error('Error', 'Could not update status.')
    }
  }

  const handleConvertToMember = (enquiry) => {
    setConvertMemberData({
      full_name: enquiry.name,
      phone: enquiry.phone,
      email: enquiry.email || ''
    })
    setIsMemberFormOpen(true)
  }

  const handleOpenMemberProfile = async (enquiry) => {
    if (enquiry?.converted_member?.id) {
      navigate(`/members/${enquiry.converted_member.id}`)
      return
    }

    try {
      const searchTerm = enquiry.email || enquiry.name || enquiry.phone
      const res = await fetchMembers({ search: searchTerm, limit: 10 })
      if (res?.members && res.members.length > 0) {
        const exactMatch = res.members.find(
          (m) =>
            (enquiry.email && m.email?.toLowerCase().trim() === enquiry.email.toLowerCase().trim()) ||
            (enquiry.name && m.full_name?.toLowerCase().trim() === enquiry.name.toLowerCase().trim())
        )
        const targetMember = exactMatch || res.members[0]
        navigate(`/members/${targetMember.id}`)
        return
      }
    } catch (err) {
      console.warn('[Enquiries] Error finding member profile:', err)
    }

    navigate('/members')
  }

  // Calculate Real Dynamic Counts for ALL Pipeline Tags
  const allCount = allEnquiries.length
  const totalLeads = allCount
  const newCount = allEnquiries.filter((e) => e.status === 'new').length
  const contactedCount = allEnquiries.filter((e) => e.status === 'contacted').length
  const followupCount = allEnquiries.filter((e) => e.status === 'followup').length
  const convertedCount = allEnquiries.filter((e) => e.status === 'converted').length
  const closedCount = allEnquiries.filter((e) => e.status === 'closed').length

  const pipelineTabs = [
    { id: 'all', label: `All Leads (${allCount})` },
    { id: 'new', label: `New Uncontacted (${newCount})` },
    { id: 'contacted', label: `Contacted (${contactedCount})` },
    { id: 'followup', label: `Follow-up (${followupCount})` },
    { id: 'converted', label: `Converted (${convertedCount})` },
    { id: 'closed', label: `Closed (${closedCount})` }
  ]

  // Filter Enquiries by Active Tab & Search Term
  const filteredEnquiries = allEnquiries.filter((item) => {
    if (activeTab !== 'all' && item.status !== activeTab) {
      return false
    }

    if (search.trim()) {
      const term = search.toLowerCase().trim()
      const name = item.name?.toLowerCase() || ''
      const phone = item.phone?.toLowerCase() || ''
      const email = item.email?.toLowerCase() || ''
      if (!name.includes(term) && !phone.includes(term) && !email.includes(term)) {
        return false
      }
    }

    return true
  })

  const columns = [
    {
      header: 'Prospect Lead',
      accessorKey: 'name',
      render: (row) => {
        const initials = row.name
          ?.split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'LE'

        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 border border-primary/30 text-primary font-extrabold text-xs shrink-0 shadow-xs">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-foreground text-xs">{row.name}</span>
              <div className="flex flex-wrap gap-x-2 gap-y-1 items-center text-[11px] text-muted-foreground">
                <a href={`tel:${row.phone}`} className="hover:text-emerald-400 font-mono font-medium flex items-center gap-0.5">
                  <Phone className="w-3 h-3 text-emerald-400" /> {row.phone}
                </a>
                {row.email && (
                  <a href={`mailto:${row.email}`} className="hover:text-sky-400 [overflow-wrap:anywhere]">
                    • {row.email}
                  </a>
                )}
              </div>
            </div>
          </div>
        )
      }
    },
    {
      header: 'Interested Plan',
      accessorKey: 'membership_plans',
      render: (row) => (
        <span className="text-xs text-foreground font-semibold">
          {row.membership_plans?.name || 'General Membership Inquiry'}
        </span>
      )
    },
    {
      header: 'Preferred Contact',
      accessorKey: 'preferred_contact_method',
      render: (row) => (
        <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
          {row.preferred_contact_method || 'phone'}
        </Badge>
      )
    },
    {
      header: 'Status Pipeline',
      accessorKey: 'status',
      render: (row) => {
        const config = ENQUIRY_STATUS_CONFIG[row.status] || ENQUIRY_STATUS_CONFIG.new
        return (
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${config.bgClass}`}>
            {config.label}
          </span>
        )
      }
    },
    {
      header: 'Submitted Date',
      accessorKey: 'created_at',
      render: (row) => <span className="text-xs text-muted-foreground font-mono">{formatDate(row.created_at)}</span>
    },
    {
      header: 'Actions',
      accessorKey: 'actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleOpenDetails(row)}
            className="text-xs gap-1 h-8 font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Details</span>
          </Button>

          {row.status === 'new' && (
            <Button
              size="sm"
              onClick={() => handleQuickStatusChange(row.id, 'contacted')}
              className="text-xs h-8 font-bold gap-1 bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs"
            >
              <PhoneCall className="w-3 h-3" />
              <span>Mark Contacted</span>
            </Button>
          )}

          {row.status !== 'converted' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleConvertToMember(row)}
              className="text-xs h-8 font-bold gap-1 text-primary bg-primary/10 hover:bg-primary/20"
              title="Convert this lead into a gym member"
            >
              <UserPlus className="w-3 h-3" />
              <span>Convert</span>
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => handleOpenMemberProfile(row)}
              className="text-xs h-8 font-extrabold gap-1 bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs"
              title="View this converted member's full profile"
            >
              <UserCheck className="w-3 h-3" />
              <span>View Profile</span>
            </Button>
          )}
        </div>
      )
    }
  ]

  return (
    <div className="space-y-6">
      {/* PAGE HEADER WITH ADD NEW LEAD BUTTON */}
      <PageHeader
        title="Enquiries"
        description="Track, contact, and convert prospective member inquiries into registered gym memberships."
        actions={
          <Button
            onClick={() => setIsNewEnquiryOpen(true)}
            className="gap-2 shadow-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Lead</span>
          </Button>
        }
      />

      {/* KPI METRICS CARDS */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 desk-stats">
        <StatCard
          title="Total Leads"
          value={allCount}
          subtext="Prospect website inquiries"
          icon={HelpCircle}
        />
        <StatCard
          title="New Uncontacted"
          value={newCount}
          subtext="Awaiting staff contact"
          icon={Clock}
        />
        <StatCard
          title="In Follow-up"
          value={followupCount}
          subtext="Active prospect follow-ups"
          icon={PhoneCall}
        />
        <StatCard
          title="Converted Members"
          value={convertedCount}
          subtext="Successfully joined gym"
          icon={UserCheck}
        />
      </div>

      {/* TAB PIPELINE & SEARCH CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border shadow-xs">
        <Tabs
          tabs={pipelineTabs}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        <div className="relative flex-[1_1_14rem] min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            aria-label="Search leads by name, phone or email" placeholder="Search leads"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </div>
      </div>

      {/* DATA TABLE FEED */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <DataTable
          columns={columns}
          data={filteredEnquiries}
          isLoading={loading}
          emptyTitle="No lead enquiries found"
          emptyDescription="Website visitor enquiries will automatically appear here when submitted via public forms or added manually."
        />
      </div>

      {/* MODALS */}
      <EnquiryDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        enquiry={selectedEnquiry}
        onStatusChange={loadEnquiries}
        onConvertToMember={handleConvertToMember}
      />

      <NewEnquiryModal
        isOpen={isNewEnquiryOpen}
        onClose={() => setIsNewEnquiryOpen(false)}
        onSuccess={loadEnquiries}
      />

      <MemberFormModal
        isOpen={isMemberFormOpen}
        onClose={() => {
          setIsMemberFormOpen(false)
          setConvertMemberData(null)
        }}
        initialData={convertMemberData}
        onSuccess={() => {
          if (selectedEnquiry) {
            handleQuickStatusChange(selectedEnquiry.id, 'converted')
          }
          loadEnquiries()
        }}
      />
    </div>
  )
}
