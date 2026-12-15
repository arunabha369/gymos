import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui/page-header'
import { downloadCsv, stamp } from '@/utils/csvExport'
import { useAuth } from '@/hooks/useAuth'
import { canSeeMoney } from '@/lib/access'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Dialog } from '@/components/ui/dialog'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { MemberFormModal } from '@/components/admin/members/MemberFormModal'
import { MemberQrSearchModal } from '@/components/admin/members/MemberQrSearchModal'
import { useToast } from '@/hooks/useToast'
import { fetchMembers, fetchMemberById, archiveMember } from '@/services/memberService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { formatDate } from '@/lib/utils'
import {
  Plus,
  Search,
  Eye,
  Edit,
  Archive,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  QrCode,
  Download
} from 'lucide-react'

function MemberTableRowAvatar({ photoPath, name }) {
  const [photoUrl, setPhotoUrl] = useState(null)

  useEffect(() => {
    let isMounted = true
    async function loadPhoto() {
      if (photoPath) {
        const url = await getMemberPhotoSignedUrl(photoPath)
        if (isMounted) setPhotoUrl(url)
      } else {
        if (isMounted) setPhotoUrl(null)
      }
    }
    loadPhoto()
    return () => { isMounted = false }
  }, [photoPath])

  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-xs shrink-0 overflow-hidden border border-border/40">
      {photoUrl ? (
        <img src={photoUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span>{name?.charAt(0) || 'M'}</span>
      )}
    </div>
  )
}

export function Members() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { toast } = useToast()
  const { profile } = useAuth()

  const [loading, setLoading] = useState(true)
  const [members, setMembers] = useState([])
  const [totalCount, setTotalCount] = useState(0)

  // Filters & Pagination
  const initialSearch = searchParams.get('search') || searchParams.get('q') || ''
  const [search, setSearch] = useState(initialSearch)
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest')
  const [page, setPage] = useState(1)
  const pageSize = 8

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isArchiveOpen, setIsArchiveOpen] = useState(false)
  const [isQrScanModalOpen, setIsQrScanModalOpen] = useState(false)
  const [selectedMember, setSelectedMember] = useState(null)

  const loadMembers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchMembers({
        search,
        status: statusFilter,
        page,
        limit: pageSize
      })

      setMembers(res.members || [])
      setTotalCount(res.totalCount || 0)
    } catch (err) {
      console.error('[Members] Load error:', err)
      toast.error('Error', 'Could not fetch members directory from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, page])

  useEffect(() => {
    loadMembers()
  }, [loadMembers])

  const [exporting, setExporting] = useState(false)
  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await fetchMembers({ search, status: statusFilter, page: 1, limit: 10000 })
      const rows = res.members || []
      if (rows.length === 0) {
        toast.error('Nothing to export', 'No members match the current filters.')
        return
      }
      downloadCsv(`members-${stamp()}`, rows, [
        { label: 'Member code', value: (m) => m.member_code },
        { label: 'Name', value: (m) => m.full_name },
        { label: 'Phone', value: (m) => m.phone },
        { label: 'Email', value: (m) => m.email },
        { label: 'Gender', value: (m) => m.gender },
        { label: 'Date of birth', value: (m) => m.dob },
        { label: 'Emergency contact', value: (m) => m.emergency_contact },
        { label: 'Status', value: (m) => m.status },
        { label: 'Joined', value: (m) => m.joined_date }
      ])
      toast.success('Export ready', `${rows.length} members saved to a CSV file.`)
    } finally {
      setExporting(false)
    }
  }

  const handleCreateNew = () => {
    setSelectedMember(null)
    setIsFormOpen(true)
  }

  const handleEdit = async (member) => {
    setLoading(true)
    try {
      const fullMember = await fetchMemberById(member.id)
      setSelectedMember(fullMember || member)
    } catch (err) {
      setSelectedMember(member)
    } finally {
      setLoading(false)
      setIsFormOpen(true)
    }
  }

  const handleViewDetails = (member) => {
    navigate(`/members/${member.id}`)
  }

  const handleConfirmArchivePrompt = (member) => {
    setSelectedMember(member)
    setIsArchiveOpen(true)
  }

  const handleArchiveConfirm = async () => {
    if (!selectedMember) return
    try {
      await archiveMember(selectedMember.id)
      toast.success('Member Archived', `${selectedMember.full_name} has been set to inactive status.`)
      setIsArchiveOpen(false)
      loadMembers()
    } catch (err) {
      console.error('[Members] Archive error:', err)
      toast.error('Error', 'Failed to update member status in Supabase.')
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return <Badge variant="emerald">Active</Badge>
      case 'inactive':
        return <Badge variant="muted">Inactive</Badge>
      case 'suspended':
        return <Badge variant="amber">Suspended</Badge>
      case 'expired':
        return <Badge variant="rose">Expired</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  // Table Column Definitions
  const columns = [
    {
      header: 'Member',
      accessorKey: 'full_name',
      render: (row) => (
        <div
          onClick={() => navigate(`/members/${row.id}`)}
          className="flex items-center gap-3 cursor-pointer group/member hover:opacity-80 transition-opacity"
        >
          <MemberTableRowAvatar photoPath={row.photo_path} name={row.full_name} />
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-foreground text-xs truncate group-hover/member:text-primary transition-colors">
              {row.full_name}
            </span>
            <span className="text-[11px] text-muted-foreground truncate">{row.email || 'No email'}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Member ID',
      accessorKey: 'member_code',
      render: (row) => (
        <span className="text-xs font-mono font-medium text-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/50">
          {row.member_code}
        </span>
      )
    },
    {
      header: 'Phone',
      accessorKey: 'phone',
      render: (row) => <span className="text-xs text-foreground font-medium">{row.phone}</span>
    },
    {
      header: 'Status',
      accessorKey: 'status',
      render: (row) => getStatusBadge(row.status)
    },
    {
      header: 'Joined Date',
      accessorKey: 'joined_date',
      render: (row) => <span className="text-xs text-muted-foreground">{formatDate(row.joined_date)}</span>
    },
    {
      header: 'Actions',
      accessorKey: 'actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => handleViewDetails(row)}
            title="View Details"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleEdit(row)}
            title="Edit Member"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleConfirmArchivePrompt(row)}
            title="Archive Member"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
          >
            <Archive className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ]

  const totalPages = Math.ceil(totalCount / pageSize) || 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Member directory"
        description="Find a member by name, phone or ID."
        actions={
          <div className="flex items-center gap-2">
            {canSeeMoney(profile?.role) && (
              <Button size="sm" variant="outline" onClick={handleExport} isLoading={exporting} className="gap-1.5">
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </Button>
            )}
            <Button size="sm" onClick={handleCreateNew} className="gap-1.5 shadow-sm">
              <Plus className="w-4 h-4" />
              <span>Add Member</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            aria-label="Find by name, phone, code or email" placeholder="Find member"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="pl-9 pr-10"
          />
          <button
            type="button"
            onClick={() => setIsQrScanModalOpen(true)}
            title="Scan Member Digital Pass QR Code"
            className="absolute right-0 top-1/2 -translate-y-1/2 grid place-items-center size-10 rounded-lg text-primary hover:bg-primary/10 transition-colors"
          >
            <QrCode className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="w-full sm:w-36" aria-label="Member status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
            <option value="expired">Expired</option>
          </Select>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <DataTable mobileCards
          columns={columns}
          data={members}
          isLoading={loading}
          emptyTitle="No members found"
          emptyDescription="Click Add Member to register a gym member into Supabase."
        />

        <div className="flex flex-col gap-3 sm:flex-row items-center justify-between p-4 border-t border-border/40 text-xs text-muted-foreground">
          <span>
            Showing <strong className="text-foreground">{members.length}</strong> of{' '}
            <strong className="text-foreground">{totalCount}</strong> members
          </span>

          <div className="flex w-full sm:w-auto justify-between items-center gap-2 whitespace-nowrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1 || loading}
              className="h-8 px-2 text-xs"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Prev
            </Button>
            <span className="font-semibold text-foreground px-2">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages || loading}
              className="h-8 px-2 text-xs"
            >
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      <MemberFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        member={selectedMember}
        onSuccess={loadMembers}
      />

      <AlertDialog
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        title="Archive Member Record"
        description={`Are you sure you want to set ${selectedMember?.full_name || 'this member'} to inactive status?`}
        confirmText="Archive Member"
        onConfirm={handleArchiveConfirm}
      />

      <MemberQrSearchModal
        isOpen={isQrScanModalOpen}
        onClose={() => setIsQrScanModalOpen(false)}
      />
    </div>
  )
}
