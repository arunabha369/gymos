import React, { useState, useEffect, useCallback } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { PlanFormModal } from '@/components/admin/plans/PlanFormModal'
import { useToast } from '@/hooks/useToast'
import { fetchMembershipPlans, togglePlanPublicStatus, deletePlan } from '@/services/planService'
import { formatCurrency } from '@/lib/utils'
import {
  Plus,
  Globe,
  Lock,
  Edit,
  Trash2,
  CheckCircle,
  Calendar,
  Layers,
  AlertCircle
} from 'lucide-react'

export function MembershipPlans() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [plans, setPlans] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [planToDelete, setPlanToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const planTabs = [
    { id: 'all', label: 'All Plans' },
    { id: 'active', label: 'Active' },
    { id: 'inactive', label: 'Inactive' },
    { id: 'archived', label: 'Archived' }
  ]

  const loadPlans = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchMembershipPlans({ status: statusFilter })
      setPlans(data || [])
    } catch (err) {
      console.error('[MembershipPlans] Load error:', err)
      toast.error('Error', 'Could not fetch membership plans from Supabase.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    loadPlans()
  }, [loadPlans])

  const handleCreateNew = () => {
    setSelectedPlan(null)
    setIsModalOpen(true)
  }

  const handleEdit = (plan) => {
    setSelectedPlan(plan)
    setIsModalOpen(true)
  }

  const handleTogglePublic = async (plan) => {
    try {
      const updatedState = !plan.is_public
      await togglePlanPublicStatus(plan.id, updatedState)
      toast.success(
        updatedState ? 'Published to Website' : 'Hidden from Website',
        `"${plan.name}" is now ${updatedState ? 'visible' : 'hidden'} on the Public Website.`
      )
      loadPlans()
    } catch (err) {
      console.error('[MembershipPlans] Toggle error:', err)
      toast.error('Error', 'Failed to update plan website visibility.')
    }
  }

  const handleConfirmDelete = async () => {
    if (!planToDelete) return
    setIsDeleting(true)
    try {
      await deletePlan(planToDelete.id)
      toast.success('Plan Deleted', `"${planToDelete.name}" has been permanently deleted from Supabase.`)
      setPlanToDelete(null)
      loadPlans()
    } catch (err) {
      console.error('[MembershipPlans] Delete error:', err)
      toast.error('Delete Failed', err.message || 'Could not delete plan from database.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Membership Plans"
        description="Configure subscription pricing tiers, feature highlights, status visibility, and public website showcase options."
        actions={
          <Button size="sm" onClick={handleCreateNew} className="gap-1.5 shadow-sm">
            <Plus className="w-4 h-4" />
            <span>Create Plan</span>
          </Button>
        }
      />

      {/* Filter Tabs Bar */}
      <div className="flex items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
        <Tabs tabs={planTabs} activeTab={statusFilter} onChange={setStatusFilter} />
        <span className="text-xs text-muted-foreground hidden sm:inline-block font-medium">
          Showing {plans.length} {statusFilter === 'all' ? '' : statusFilter} plan{plans.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No membership plans found"
          description={
            statusFilter === 'all'
              ? 'Create membership pricing tiers in Supabase to start enrolling members.'
              : `No plans match the selected "${statusFilter}" status filter.`
          }
          action={
            <Button size="sm" onClick={handleCreateNew} className="gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Create Plan</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={`flex flex-col justify-between transition-all hover:border-primary/40 ${
                plan.status === 'active' && plan.is_public
                  ? 'border-border'
                  : 'opacity-85 bg-card/70 border-border/60'
              }`}
            >
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg font-bold">{plan.name}</CardTitle>
                      <CardDescription className="text-xs mt-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                        {plan.duration_days} Days Validity
                      </CardDescription>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {plan.status === 'inactive' ? (
                        <Badge variant="amber" className="text-[10px] px-2 py-0.5 font-bold gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>Inactive</span>
                        </Badge>
                      ) : plan.status === 'archived' ? (
                        <Badge variant="muted" className="text-[10px] px-2 py-0.5">
                          Archived
                        </Badge>
                      ) : (
                        <Badge variant="emerald" className="text-[10px] px-2 py-0.5">
                          Active
                        </Badge>
                      )}

                      {plan.is_public ? (
                        <Badge variant="default" className="text-[10px] gap-1 px-2 py-0.5">
                          <Globe className="w-3 h-3 text-primary-foreground" />
                          <span>Public</span>
                        </Badge>
                      ) : (
                        <Badge variant="muted" className="text-[10px] gap-1 px-2 py-0.5">
                          <Lock className="w-3 h-3 text-muted-foreground" />
                          <span>Private</span>
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-0">
                  <div className="flex items-baseline gap-1 pt-2 border-t border-border/40">
                    <span className="text-3xl font-extrabold text-foreground tracking-tight">
                      {formatCurrency(plan.price)}
                    </span>
                    <span className="text-xs text-muted-foreground">/ {plan.duration_days}d</span>
                  </div>

                  {plan.status === 'inactive' && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-400 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Inactive: Not offered for new member enrollment.</span>
                    </div>
                  )}

                  {plan.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                      {plan.description}
                    </p>
                  )}

                  {Array.isArray(plan.features) && plan.features.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-border/40">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Included Features
                      </span>
                      <ul className="space-y-1.5 text-xs text-foreground">
                        {plan.features.map((feature, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span className="truncate">{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </div>

              <CardFooter className="pt-3 border-t border-border/40 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTogglePublic(plan)}
                  className="text-xs gap-1 h-8"
                >
                  {plan.is_public ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                  <span>{plan.is_public ? 'Hide Public' : 'Show Public'}</span>
                </Button>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(plan)}
                    className="text-xs gap-1 h-8"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPlanToDelete(plan)}
                    className="text-xs h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    title="Delete Plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <PlanFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        plan={selectedPlan}
        onSuccess={loadPlans}
      />

      <AlertDialog
        isOpen={Boolean(planToDelete)}
        onClose={() => setPlanToDelete(null)}
        title={`Delete "${planToDelete?.name}" Plan?`}
        description={`Are you sure you want to remove the "${planToDelete?.name}" membership plan? It will no longer be available for new enrollments. Members who already have this plan will not lose their active membership.`}
        confirmText="Yes, Delete Plan"
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
      />
    </div>
  )
}
