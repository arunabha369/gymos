import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import { createMember, updateMember, uploadAndSetMemberPhoto, uploadMemberDocument } from '@/services/memberService'
import { MemberPhotoUploader } from '@/components/admin/members/MemberPhotoUploader'
import { MemberDocumentsSection } from '@/components/admin/members/MemberDocumentsSection'
import { validateMemberForm } from '@/lib/validations/memberSchema'

export function MemberFormModal({ isOpen, onClose, member = null, initialData = null, onSuccess }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const isEditing = Boolean(member?.id)

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    gender: 'male',
    dob: '',
    emergency_contact: '',
    status: 'active',
    joined_date: new Date().toISOString().split('T')[0],
    photo_path: null
  })

  // Staged files for NEW registration mode
  const [stagedPhotoFile, setStagedPhotoFile] = useState(null)
  const [stagedDocuments, setStagedDocuments] = useState([])

  useEffect(() => {
    if (member) {
      setFormData({
        full_name: member.full_name || '',
        email: member.email || '',
        phone: member.phone || '',
        gender: member.gender || 'male',
        dob: member.dob || '',
        emergency_contact: member.emergency_contact || '',
        status: member.status || 'active',
        joined_date: member.joined_date || new Date().toISOString().split('T')[0],
        photo_path: member.photo_path || null
      })
    } else if (initialData) {
      setFormData({
        full_name: initialData.full_name || '',
        email: initialData.email || '',
        phone: initialData.phone || '',
        gender: initialData.gender || 'male',
        dob: initialData.dob || '',
        emergency_contact: initialData.emergency_contact || '',
        status: 'active',
        joined_date: new Date().toISOString().split('T')[0],
        photo_path: null
      })
    } else {
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        gender: 'male',
        dob: '',
        emergency_contact: '',
        status: 'active',
        joined_date: new Date().toISOString().split('T')[0],
        photo_path: null
      })
    }
    setErrors({})
    setStagedPhotoFile(null)
    setStagedDocuments([])
  }, [member, initialData, isOpen])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // 1. Zod Validation tailored for Indian Gym Users
    const validation = validateMemberForm(formData)
    if (!validation.success) {
      setErrors(validation.errors)
      const firstErrorMessage = Object.values(validation.errors)[0]
      toast.error('Validation Error', firstErrorMessage)
      return
    }

    setLoading(true)
    setErrors({})

    try {
      if (isEditing) {
        // Update member basic details
        await updateMember(member.id, formData)
        toast.success('Member Updated', `${formData.full_name}'s profile has been updated.`)
      } else {
        // 1. Create base member record
        const newMember = await createMember(formData)

        // 2. Upload staged profile photo if selected
        if (stagedPhotoFile && newMember?.id) {
          try {
            await uploadAndSetMemberPhoto(newMember.id, stagedPhotoFile)
          } catch (photoErr) {
            console.error('[MemberFormModal] Staged photo upload error:', photoErr)
            toast.error('Photo Upload Warning', 'Member registered, but profile photo upload failed.')
          }
        }

        // 3. Upload staged documents if any
        if (stagedDocuments.length > 0 && newMember?.id) {
          for (const doc of stagedDocuments) {
            try {
              await uploadMemberDocument(newMember.id, {
                file: doc.file,
                documentName: doc.document_name,
                documentType: doc.document_type
              })
            } catch (docErr) {
              console.error('[MemberFormModal] Staged doc upload error:', docErr)
            }
          }
        }

        toast.success('Member Registered', `${formData.full_name} enrolled successfully with documents & photo.`)
      }

      onSuccess()
      onClose()
    } catch (err) {
      console.error('[MemberFormModal] Submit error:', err)
      toast.error('Operation Failed', err.message || 'Unable to save member details to database.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Member Profile' : initialData ? 'Convert Lead to Registered Member' : 'Register New Member'}
      description={isEditing ? 'Update member details, photo, and documents.' : initialData ? 'Pre-filled from website lead. All fields are fully editable before registration.' : 'Fill in personal details, photo, and documents to enroll a new member.'}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2 max-h-[80vh] overflow-y-auto pr-1">
        {/* Profile Photo Section */}
        <MemberPhotoUploader
          memberId={member?.id}
          currentPhotoPath={formData.photo_path}
          onPhotoPathChange={(newPath) => setFormData((prev) => ({ ...prev, photo_path: newPath }))}
          stagedPhotoFile={stagedPhotoFile}
          onStagedPhotoChange={setStagedPhotoFile}
        />

        {/* Basic Personal Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Full Name *</label>
            <Input
              name="full_name"
              placeholder="e.g. Vikram Sharma"
              value={formData.full_name}
              onChange={handleChange}
              className={errors.full_name ? 'border-destructive focus-visible:ring-destructive' : ''}
              required
            />
            {errors.full_name && (
              <p className="text-[11px] text-destructive font-medium">{errors.full_name}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Phone Number * (Indian format)</label>
            <Input
              name="phone"
              placeholder="9876543210 or +91 9876543210"
              value={formData.phone}
              onChange={handleChange}
              className={errors.phone ? 'border-destructive focus-visible:ring-destructive' : ''}
              required
            />
            {errors.phone && (
              <p className="text-[11px] text-destructive font-medium">{errors.phone}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Email Address</label>
            <Input
              type="email"
              name="email"
              placeholder="vikram@example.com"
              value={formData.email}
              onChange={handleChange}
              className={errors.email ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {errors.email && (
              <p className="text-[11px] text-destructive font-medium">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Gender</label>
            <Select name="gender" value={formData.gender} onChange={handleChange}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
            {errors.gender && (
              <p className="text-[11px] text-destructive font-medium">{errors.gender}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Date of Birth</label>
            <Input
              type="date"
              name="dob"
              value={formData.dob}
              onChange={handleChange}
              className={errors.dob ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {errors.dob && (
              <p className="text-[11px] text-destructive font-medium">{errors.dob}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Joined Date</label>
            <Input
              type="date"
              name="joined_date"
              value={formData.joined_date}
              onChange={handleChange}
              className={errors.joined_date ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {errors.joined_date && (
              <p className="text-[11px] text-destructive font-medium">{errors.joined_date}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Emergency Contact</label>
            <Input
              name="emergency_contact"
              placeholder="Name & Contact No."
              value={formData.emergency_contact}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Member Status</label>
            <Select name="status" value={formData.status} onChange={handleChange}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
              <option value="expired">Expired</option>
            </Select>
          </div>
        </div>

        {/* Member Documents Section */}
        <MemberDocumentsSection
          memberId={member?.id}
          initialDocuments={member?.member_documents || []}
          stagedDocuments={stagedDocuments}
          onStagedDocumentsChange={setStagedDocuments}
        />

        <div className="flex items-center justify-end gap-2 pt-4 border-t border-border/40 mt-4">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" type="submit" isLoading={loading}>
            {isEditing ? 'Save Changes' : 'Register Member'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
