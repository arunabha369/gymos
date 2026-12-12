import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AssignMembershipModal } from '@/components/admin/memberships/AssignMembershipModal'
import { RenewMembershipModal } from '@/components/admin/memberships/RenewMembershipModal'
import { RecordPaymentModal } from '@/components/admin/payments/RecordPaymentModal'
import { MemberDocumentsSection } from '@/components/admin/members/MemberDocumentsSection'
import { fetchMemberPaymentHistory } from '@/services/paymentService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { formatDate, formatCurrency } from '@/lib/utils'
import { Phone, Mail, Calendar, Shield, CreditCard, Edit, Archive, Plus, RefreshCw, Receipt } from 'lucide-react'

export function MemberDetailsModal({ isOpen, onClose, member, onEdit, onArchive, onRefresh }) {
  if (!member) return null

  const [isAssignOpen, setIsAssignOpen] = useState(false)
  const [isRenewOpen, setIsRenewOpen] = useState(false)
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false)
  const [paymentHistory, setPaymentHistory] = useState([])
  const [signedPhotoUrl, setSignedPhotoUrl] = useState(null)

  useEffect(() => {
    async function loadData() {
      if (!member?.id || !isOpen) return

      // Load payment history
      const list = await fetchMemberPaymentHistory(member.id)
      setPaymentHistory(list)

      // Load signed photo URL if member has a profile photo
      if (member.photo_path) {
        const photoUrl = await getMemberPhotoSignedUrl(member.photo_path)
        setSignedPhotoUrl(photoUrl)
      } else {
        setSignedPhotoUrl(null)
      }
    }
    loadData()
  }, [member, isOpen])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return <Badge variant="emerald">Active Member</Badge>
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

  const activeMembership = Array.isArray(member.memberships) && member.memberships.length > 0
    ? member.memberships[0]
    : null

  const planName = activeMembership?.membership_plans?.name || 'No Active Membership'
  const expiryDate = activeMembership?.end_date ? formatDate(activeMembership.end_date) : 'N/A'

  return (
    <>
      <Dialog
        isOpen={isOpen}
        onClose={onClose}
        title="Member Profile Details"
        description={`Member ID: ${member.member_code || 'GYM-1000'}`}
      >
        <div className="space-y-4 pt-1 max-h-[80vh] overflow-y-auto pr-1">
          {/* Header Profile Summary with Photo */}
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-card/60">
            <div className="flex items-center gap-3">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/20 text-primary font-bold text-xl overflow-hidden border border-border/60 shrink-0">
                {signedPhotoUrl ? (
                  <img src={signedPhotoUrl} alt={member.full_name} className="h-full w-full object-cover" />
                ) : (
                  <span>{member.full_name?.charAt(0) || 'M'}</span>
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">{member.full_name}</h3>
                <p className="text-xs text-muted-foreground">{member.phone}</p>
                {member.email && <p className="text-[11px] text-muted-foreground/80">{member.email}</p>}
              </div>
            </div>
            <div>{getStatusBadge(member.status)}</div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/20">
              <Mail className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[11px] text-muted-foreground font-medium">Email Address</span>
                <span className="text-xs font-semibold text-foreground truncate">{member.email || 'No email registered'}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/20">
              <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[11px] text-muted-foreground font-medium">Phone / Emergency</span>
                <span className="text-xs font-semibold text-foreground">{member.phone}</span>
                {member.emergency_contact && (
                  <span className="text-[10px] text-muted-foreground">Emergency: {member.emergency_contact}</span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/20">
              <Calendar className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[11px] text-muted-foreground font-medium">Joined Date</span>
                <span className="text-xs font-semibold text-foreground">{formatDate(member.joined_date)}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/20">
              <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex flex-col">
                <span className="text-[11px] text-muted-foreground font-medium">Gender / DOB</span>
                <span className="text-xs font-semibold text-foreground capitalize">{member.gender || 'Male'} • {member.dob ? formatDate(member.dob) : 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Current Membership Contract Card */}
          <div className="p-4 rounded-xl border border-border/80 bg-gradient-to-br from-card to-card/60 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold text-foreground">Current Subscription</span>
              </div>
              <Badge variant="outline" className="text-[10px]">{planName}</Badge>
            </div>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-border/30">
              <span className="text-muted-foreground">Subscription Expiry:</span>
              <span className="font-semibold text-foreground">{expiryDate}</span>
            </div>

            {/* Membership Action Buttons (Assign & Renew) */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/30">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsAssignOpen(true)}
                className="w-full text-xs gap-1 h-8"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign New Plan</span>
              </Button>

              {activeMembership && (
                <Button
                  size="sm"
                  onClick={() => setIsRenewOpen(true)}
                  className="w-full text-xs gap-1 h-8"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew Contract</span>
                </Button>
              )}
            </div>
          </div>

          {/* Member Documents Section */}
          <div className="p-3.5 rounded-xl border border-border/80 bg-card space-y-2">
            <MemberDocumentsSection
              memberId={member.id}
              initialDocuments={member.member_documents || []}
            />
          </div>

          {/* Member Payment History Section */}
          <div className="p-3.5 rounded-xl border border-border/80 bg-card space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-emerald-400" /> Payment History
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsRecordPaymentOpen(true)}
                className="text-xs text-primary hover:underline h-7 p-0"
              >
                + Record Payment
              </Button>
            </div>

            {paymentHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2 italic text-center">No payment transactions recorded for this member yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {paymentHistory.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border border-border/40 bg-muted/20 text-xs">
                    <div className="flex flex-col">
                      <span className="font-semibold text-foreground">{formatCurrency(p.amount)} ({p.payment_method?.toUpperCase()})</span>
                      <span className="text-[10px] text-muted-foreground">{formatDate(p.paid_at)}</span>
                    </div>
                    <Badge variant={p.status === 'completed' ? 'emerald' : 'amber'} className="text-[10px]">
                      {p.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-border/40 mt-3">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                onClose()
                onArchive(member)
              }}
              className="gap-1 text-xs"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onClose()
                  onEdit(member)
                }}
                className="gap-1 text-xs"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      {/* Assign Membership Modal */}
      <AssignMembershipModal
        isOpen={isAssignOpen}
        onClose={() => setIsAssignOpen(false)}
        member={member}
        onSuccess={() => {
          if (onRefresh) onRefresh()
          onClose()
        }}
      />

      {/* Renew Membership Modal */}
      <RenewMembershipModal
        isOpen={isRenewOpen}
        onClose={() => setIsRenewOpen(false)}
        member={member}
        currentMembership={activeMembership}
        onSuccess={() => {
          if (onRefresh) onRefresh()
          onClose()
        }}
      />

      {/* Record Payment Modal */}
      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        onClose={() => setIsRecordPaymentOpen(false)}
        member={member}
        onSuccess={() => {
          if (onRefresh) onRefresh()
        }}
      />
    </>
  )
}
