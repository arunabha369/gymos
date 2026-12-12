import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import { createPlan, updatePlan } from '@/services/planService'
import { validatePlanForm } from '@/lib/validations/planSchema'

export function PlanFormModal({ isOpen, onClose, plan = null, onSuccess }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const isEditing = Boolean(plan?.id)

  const [formData, setFormData] = useState({
    name: '',
    price: '',
    duration_days: '30',
    description: '',
    features: '',
    status: 'active',
    is_public: true,
    display_order: '1'
  })

  useEffect(() => {
    if (plan) {
      setFormData({
        name: plan.name || '',
        price: plan.price !== undefined ? String(plan.price) : '',
        duration_days: plan.duration_days !== undefined ? String(plan.duration_days) : '30',
        description: plan.description || '',
        features: Array.isArray(plan.features) ? plan.features.join(', ') : '',
        status: plan.status || 'active',
        is_public: plan.is_public !== undefined ? Boolean(plan.is_public) : true,
        display_order: plan.display_order !== undefined ? String(plan.display_order) : '1'
      })
    } else {
      setFormData({
        name: '',
        price: '',
        duration_days: '30',
        description: '',
        features: 'Full Gym Access, Cardio Area, Group Classes, Locker Access',
        status: 'active',
        is_public: true,
        display_order: '1'
      })
    }
    setErrors({})
  }, [plan, isOpen])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // 1. Zod Validation (Enforces Price > ₹0)
    const validation = validatePlanForm(formData)
    if (!validation.success) {
      setErrors(validation.errors)
      const firstError = Object.values(validation.errors)[0]
      toast.error('Validation Error', firstError)
      return
    }

    setLoading(true)
    setErrors({})

    try {
      if (isEditing) {
        await updatePlan(plan.id, formData)
        toast.success('Plan Updated', `"${formData.name}" updated successfully.`)
      } else {
        await createPlan(formData)
        toast.success('Plan Created', `"${formData.name}" created successfully.`)
      }

      onSuccess()
      onClose()
    } catch (err) {
      console.error('[PlanFormModal] Error saving plan:', err)
      toast.error('Operation Failed', err.message || 'Could not save plan to database.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Membership Plan' : 'Create Membership Plan'}
      description="Configure plan pricing, duration, features, and public website visibility."
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Plan Name *</label>
            <Input
              name="name"
              placeholder="e.g. Premium Monthly Pass"
              value={formData.name}
              onChange={handleChange}
              className={errors.name ? 'border-destructive focus-visible:ring-destructive' : ''}
              required
            />
            {errors.name && (
              <p className="text-[11px] text-destructive font-medium">{errors.name}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Price (₹) *</label>
            <Input
              type="number"
              name="price"
              placeholder="1999"
              min="1"
              value={formData.price}
              onChange={handleChange}
              className={errors.price ? 'border-destructive focus-visible:ring-destructive' : ''}
              required
            />
            {errors.price && (
              <p className="text-[11px] text-destructive font-medium">{errors.price}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Duration (Days) *</label>
            <Select
              name="duration_days"
              value={formData.duration_days}
              onChange={handleChange}
            >
              <option value="30">Monthly (30 Days)</option>
              <option value="90">Quarterly (90 Days)</option>
              <option value="180">Half-Yearly (180 Days)</option>
              <option value="365">Yearly (365 Days)</option>
              <option value="15">Trial Pass (15 Days)</option>
            </Select>
            {errors.duration_days && (
              <p className="text-[11px] text-destructive font-medium">{errors.duration_days}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Display Order</label>
            <Input
              type="number"
              name="display_order"
              placeholder="1"
              value={formData.display_order}
              onChange={handleChange}
              className={errors.display_order ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {errors.display_order && (
              <p className="text-[11px] text-destructive font-medium">{errors.display_order}</p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Features & Perks (Comma separated)</label>
          <Input
            name="features"
            placeholder="Full Gym Access, Free Trainer Consultation, Steam Bath"
            value={formData.features}
            onChange={handleChange}
          />
          <span className="text-[11px] text-muted-foreground">e.g. Cardio Zone, Group Classes, Personal Locker</span>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Plan Description</label>
          <Input
            name="description"
            placeholder="Includes full access to strength and cardio facilities."
            value={formData.description}
            onChange={handleChange}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-border/40 bg-muted/20">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Internal Status</label>
            <Select name="status" value={formData.status} onChange={handleChange}>
              <option value="active">Active (Available for Enrollment)</option>
              <option value="inactive">Inactive (Hidden from New Enrollment)</option>
              <option value="archived">Archived</option>
            </Select>
          </div>

          <div className="flex items-center gap-2 pt-5">
            <input
              type="checkbox"
              id="is_public"
              name="is_public"
              checked={formData.is_public}
              onChange={handleChange}
              className="h-4 w-4 rounded border-input bg-card text-primary focus:ring-ring"
            />
            <label htmlFor="is_public" className="text-xs font-medium text-foreground cursor-pointer">
              Show on Public Website
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 border-t border-border/40 mt-4">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" type="submit" isLoading={loading}>
            {isEditing ? 'Save Changes' : 'Create Plan'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
