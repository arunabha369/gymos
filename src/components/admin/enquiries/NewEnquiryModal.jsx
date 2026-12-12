import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { createEnquiry } from '@/services/enquiryService'
import { fetchPlans } from '@/services/planService'
import {
  UserPlus,
  Phone,
  Mail,
  MessageSquare,
  Sparkles,
  RefreshCw,
  Tag
} from 'lucide-react'

export function NewEnquiryModal({ isOpen, onClose, onSuccess }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [plans, setPlans] = useState([])

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    preferred_contact_method: 'phone',
    plan_id: '',
    message: '',
    notes: '',
    status: 'new'
  })

  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: '',
        phone: '',
        email: '',
        preferred_contact_method: 'phone',
        plan_id: '',
        message: '',
        notes: '',
        status: 'new'
      })
      // Load membership plans for selection dropdown
      fetchPlans({ status: 'active' })
        .then((res) => setPlans(res || []))
        .catch((err) => console.warn('[NewEnquiryModal] Error fetching plans:', err))
    }
  }, [isOpen])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast.error('Validation Error', 'Please enter prospect lead name.')
      return
    }

    if (!formData.phone.trim()) {
      toast.error('Validation Error', 'Please enter prospect phone number.')
      return
    }

    try {
      setLoading(true)
      await createEnquiry(formData)
      toast.success('Lead Enquiry Saved', `✓ ${formData.name} added to lead pipeline.`)
      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      console.error('[NewEnquiryModal] Save error:', err)
      toast.error('Save Failed', err.message || 'Could not save lead enquiry.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Lead Enquiry"
      description="Register walk-in, phone, or referral prospect enquiries into the pipeline."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        <div className="space-y-3">
          {/* PROSPECT NAME & PHONE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Prospect Full Name *</label>
              <Input
                name="name"
                placeholder="e.g. Rohan Sharma"
                value={formData.name}
                onChange={handleChange}
                required
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Phone Number *</label>
              <Input
                name="phone"
                placeholder="e.g. 9876543210"
                value={formData.phone}
                onChange={handleChange}
                required
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          {/* EMAIL & PREFERRED CONTACT */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Email Address</label>
              <Input
                type="email"
                name="email"
                placeholder="e.g. rohan@example.com"
                value={formData.email}
                onChange={handleChange}
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Preferred Contact Method</label>
              <Select
                name="preferred_contact_method"
                value={formData.preferred_contact_method}
                onChange={handleChange}
                className="text-xs h-9"
              >
                <option value="phone">Phone Call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
              </Select>
            </div>
          </div>

          {/* INTERESTED PLAN & INITIAL PIPELINE STATUS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Interested Package / Plan</label>
              <Select
                name="plan_id"
                value={formData.plan_id}
                onChange={handleChange}
                className="text-xs h-9"
              >
                <option value="">-- General Membership Inquiry --</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (₹{p.price})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Pipeline Status</label>
              <Select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="text-xs h-9"
              >
                <option value="new">New Uncontacted Lead</option>
                <option value="contacted">Contacted</option>
                <option value="followup">In Follow-Up</option>
                <option value="converted">Converted Member</option>
                <option value="closed">Closed / Disqualified</option>
              </Select>
            </div>
          </div>

          {/* PROSPECT INQUIRY MESSAGE */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground">Prospect Message / Inquiry Details</label>
            <Textarea
              name="message"
              placeholder="e.g. Wants 1-year personal training package for weight loss..."
              value={formData.message}
              onChange={handleChange}
              rows={2}
              className="text-xs resize-none"
            />
          </div>

          {/* PRIVATE STAFF NOTES */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground">Internal Staff Follow-Up Notes</label>
            <Textarea
              name="notes"
              placeholder="e.g. Promised callback on Monday at 4 PM..."
              value={formData.notes}
              onChange={handleChange}
              rows={2}
              className="text-xs resize-none"
            />
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40">
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs h-9">
            Cancel
          </Button>
          <Button type="submit" disabled={loading} size="sm" className="text-xs font-extrabold gap-1.5 h-9 bg-primary text-primary-foreground">
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
            <span>Save Lead Enquiry</span>
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
