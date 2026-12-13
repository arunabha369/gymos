import React, { useState, useEffect, useRef } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { createTrainer, updateTrainer, DEFAULT_WEEKLY_SCHEDULE } from '@/services/trainerService'
import { uploadTrainerPhoto } from '@/services/storageService'
import {
  User,
  Award,
  Calendar,
  Globe,
  Upload,
  Trash2,
  Camera,
  CheckCircle2,
  Briefcase,
  Phone,
  Mail,
  Clock,
  Sparkles,
  RefreshCw
} from 'lucide-react'
import { businessDate } from '@/lib/businessDate'

export function TrainerFormModal({ isOpen, onClose, trainer = null, onSuccess }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [activeTab, setActiveTab] = useState('profile')

  const fileInputRef = useRef(null)
  const isEditing = Boolean(trainer?.id)

  // Local state for profile photo preview & pending file
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [weeklySchedule, setWeeklySchedule] = useState(DEFAULT_WEEKLY_SCHEDULE)

  const [formData, setFormData] = useState({
    name: '',
    tagline: '',
    phone: '',
    email: '',
    gender: 'male',
    dob: '',
    bio: '',
    specialization: '',
    expertise: '',
    certifications: '',
    availability: '',
    joining_date: businessDate(),
    experience_years: '3',
    profile_photo: '',
    status: 'active',
    show_on_website: true,
    display_order: '1'
  })

  useEffect(() => {
    if (trainer) {
      setFormData({
        name: trainer.name || '',
        tagline: trainer.tagline || '',
        phone: trainer.phone || '',
        email: trainer.email || '',
        gender: trainer.gender || 'male',
        dob: trainer.dob || '',
        bio: trainer.bio || '',
        specialization: trainer.specialization || '',
        expertise: trainer.expertise || '',
        certifications: trainer.certifications || '',
        availability: trainer.availability || '',
        joining_date: trainer.joining_date || businessDate(),
        experience_years: trainer.experience_years !== undefined ? String(trainer.experience_years) : '3',
        profile_photo: trainer.profile_photo || '',
        status: trainer.status || 'active',
        show_on_website: trainer.show_on_website !== undefined ? Boolean(trainer.show_on_website) : true,
        display_order: trainer.display_order !== undefined ? String(trainer.display_order) : '1'
      })
      setPhotoPreview(trainer.profile_photo || '')
      setPhotoFile(null)
      setWeeklySchedule(trainer.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE)
    } else {
      setFormData({
        name: '',
        tagline: '',
        phone: '',
        email: '',
        gender: 'male',
        dob: '',
        bio: '',
        specialization: 'Strength & Conditioning',
        expertise: 'Hypertrophy, Functional Fitness, Bodybuilding',
        certifications: 'ACE Certified Personal Trainer, CPR/AED',
        availability: 'Mon-Fri: 6:00 AM - 12:00 PM, Sat: 8:00 AM - 1:00 PM',
        joining_date: businessDate(),
        experience_years: '3',
        profile_photo: '',
        status: 'active',
        show_on_website: true,
        display_order: '1'
      })
      setPhotoPreview('')
      setPhotoFile(null)
      setWeeklySchedule(DEFAULT_WEEKLY_SCHEDULE)
    }
    setActiveTab('profile')
  }, [trainer, isOpen])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleScheduleChange = (dayKey, field, value) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...(prev[dayKey] || {}),
        [field]: value
      }
    }))
  }

  // Handle Photo File Selection & Client-Side Validation
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // 1. Validate File Type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!validTypes.includes(file.type)) {
      toast.error('Invalid Image Format', 'Please upload a JPG, PNG, or WEBP photo.')
      return
    }

    // 2. Validate File Size (Max 5MB)
    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      toast.error('File Too Large', 'Profile photo size must be less than 5MB.')
      return
    }

    setPhotoFile(file)
    const objectUrl = URL.createObjectURL(file)
    setPhotoPreview(objectUrl)
  }

  const handleRemovePhoto = () => {
    setPhotoFile(null)
    setPhotoPreview('')
    setFormData((prev) => ({ ...prev, profile_photo: '' }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      setActiveTab('profile')
      toast.error('Validation Error', 'Please enter trainer\'s full name.')
      return
    }

    if (!formData.specialization.trim()) {
      setActiveTab('professional')
      toast.error('Validation Error', 'Please enter trainer\'s primary specialization.')
      return
    }

    setLoading(true)

    try {
      let finalPhotoUrl = formData.profile_photo

      // If user selected a new local image file, upload to Supabase Storage first
      if (photoFile) {
        setUploadingPhoto(true)
        try {
          const { publicUrl } = await uploadTrainerPhoto(photoFile)
          if (publicUrl) {
            finalPhotoUrl = publicUrl
          }
        } catch (uploadErr) {
          console.error('[TrainerFormModal] Photo upload failed:', uploadErr)
          toast.error('Photo Upload Failed', uploadErr.message || 'Could not upload image to Supabase storage.')
          setLoading(false)
          setUploadingPhoto(false)
          return
        }
        setUploadingPhoto(false)
      }

      const finalPayload = {
        ...formData,
        profile_photo: finalPhotoUrl,
        weekly_schedule: weeklySchedule
      }

      if (isEditing) {
        await updateTrainer(trainer.id, finalPayload)
        toast.success('Trainer Updated', `${formData.name}'s profile updated successfully.`)
      } else {
        await createTrainer(finalPayload)
        toast.success('Trainer Added', `${formData.name} registered in trainer directory.`)
      }

      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      console.error('[TrainerFormModal] Submit error:', err)
      toast.error('Operation Failed', err.message || 'Could not save trainer profile.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Trainer Profile' : 'Add New Trainer Profile'}
      description="Register fitness staff, certifications, specialties, availability, and public website showcase."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* TAB NAVIGATION HEADER */}
        <div className="flex flex-wrap items-center gap-1 border-b border-border/40 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-primary/15 text-primary border border-primary/30 shadow-sm'
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>1. Profile & Contact</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('professional')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'professional'
                ? 'bg-primary/15 text-primary border border-primary/30 shadow-sm'
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>2. Professional Info</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('availability')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'availability'
                ? 'bg-primary/15 text-primary border border-primary/30 shadow-sm'
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>3. Availability</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('website')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'website'
                ? 'bg-primary/15 text-primary border border-primary/30 shadow-sm'
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>4. Website & Status</span>
          </button>
        </div>

        {/* TAB 1: PROFILE & CONTACT */}
        {activeTab === 'profile' && (
          <div className="space-y-4">
            {/* Supabase Storage Profile Photo Upload Section */}
            <div className="p-4 rounded-xl border border-border/50 bg-card/60 space-y-3">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Trainer Profile Photo (Supabase Storage)</span>
                <span className="text-[10px] text-muted-foreground font-normal">Max 5MB • JPG, PNG, WEBP</span>
              </label>

              <div className="flex items-center gap-4">
                <div className="relative group shrink-0">
                  <div className="w-20 h-20 rounded-full border-2 border-primary/40 bg-muted/30 overflow-hidden flex items-center justify-center shadow-inner">
                    {photoPreview ? (
                      <img src={photoPreview} alt="Trainer Preview" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-10 h-10 text-muted-foreground/50" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                  >
                    <Camera className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2 flex-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoSelect}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-1.5 text-xs"
                    >
                      <Upload className="w-3.5 h-3.5 text-primary" />
                      <span>{photoPreview ? 'Change Photo' : 'Upload Profile Photo'}</span>
                    </Button>

                    {photoPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemovePhoto}
                        className="gap-1.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </Button>
                    )}
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    Uploading will save the high-resolution avatar to Supabase Storage and link the public URL.
                  </p>
                </div>
              </div>
            </div>

            {/* Profile Info Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Full Name *</label>
                <Input
                  name="name"
                  placeholder="e.g. Captain Marcus Vance"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Phone Number</label>
                <Input
                  name="phone"
                  placeholder="e.g. 9693061651"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Email Address</label>
                <Input
                  type="email"
                  name="email"
                  placeholder="e.g. marcus@gymos.com"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Gender</label>
                  <Select name="gender" value={formData.gender} onChange={handleChange}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Date of Birth</label>
                  <Input
                    type="date"
                    name="dob"
                    value={formData.dob}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PROFESSIONAL INFO */}
        {activeTab === 'professional' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Short Introduction / Tagline</label>
              <Input
                name="tagline"
                placeholder="e.g. Certified Strength Coach & Athlete Recovery Specialist"
                value={formData.tagline}
                onChange={handleChange}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Primary Specialization *</label>
                <Input
                  name="specialization"
                  placeholder="e.g. Strength & Conditioning"
                  value={formData.specialization}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Experience (Years)</label>
                <Input
                  type="number"
                  min="0"
                  name="experience_years"
                  placeholder="5"
                  value={formData.experience_years}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Training Expertise / Specialties</label>
              <Input
                name="expertise"
                placeholder="e.g. Powerlifting, Hypertrophy, HIIT, Calisthenics, Fat Loss"
                value={formData.expertise}
                onChange={handleChange}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Certifications & Credentials</label>
              <Input
                name="certifications"
                placeholder="e.g. NSCA-CSCS, ACE Certified Personal Trainer, CPR/AED Certified"
                value={formData.certifications}
                onChange={handleChange}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Professional Bio Summary</label>
              <Textarea
                name="bio"
                placeholder="Detailed background summary of coaching achievements, training philosophy, and personal records..."
                rows={3}
                value={formData.bio}
                onChange={handleChange}
                className="text-xs resize-none"
              />
            </div>
          </div>
        )}

        {/* TAB 3: AVAILABILITY & SCHEDULE */}
        {activeTab === 'availability' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Joining Date</label>
                <Input
                  type="date"
                  name="joining_date"
                  value={formData.joining_date}
                  onChange={handleChange}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Display Order (Sorting)</label>
                <Input
                  type="number"
                  min="0"
                  name="display_order"
                  placeholder="1"
                  value={formData.display_order}
                  onChange={handleChange}
                />
              </div>
            </div>

            {/* WEEKLY SCHEDULE EDITOR */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div>
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-primary" />
                    Weekly Working Hours & Break Schedule
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Configure daily working shifts and optional break windows. Bookings will automatically enforce these rules.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[46vh] overflow-y-auto pr-1">
                {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                  const dayData = weeklySchedule[day] || { is_available: true, start_time: '09:00', end_time: '18:00', has_break: false, break_start: '', break_end: '' }
                  const dayLabel = day.charAt(0).toUpperCase() + day.slice(1)

                  return (
                    <div
                      key={day}
                      className={`p-3 rounded-xl border transition-all ${
                        dayData.is_available
                          ? 'border-border/60 bg-card/80'
                          : 'border-border/30 bg-muted/10 opacity-70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-[120px]">
                          <input
                            type="checkbox"
                            id={`avail-${day}`}
                            checked={dayData.is_available}
                            onChange={(e) => handleScheduleChange(day, 'is_available', e.target.checked)}
                            className="h-4 w-4 rounded border-input text-primary focus:ring-ring cursor-pointer"
                          />
                          <label htmlFor={`avail-${day}`} className="text-xs font-bold text-foreground cursor-pointer">
                            {dayLabel}
                          </label>
                          <Badge variant={dayData.is_available ? 'emerald' : 'muted'} className="text-[9px] px-1.5 py-0">
                            {dayData.is_available ? 'Available' : 'Unavailable'}
                          </Badge>
                        </div>

                        {dayData.is_available && (
                          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3 text-xs">
                            {/* Working Hours */}
                            <div className="flex flex-wrap items-center gap-1.5 bg-muted/30 p-1 rounded-lg border border-border/40">
                              <span className="text-[10px] text-muted-foreground font-semibold uppercase px-1">Shift:</span>
                              <input
                                type="time"
                                value={dayData.start_time || '09:00'}
                                onChange={(e) => handleScheduleChange(day, 'start_time', e.target.value)}
                                className="bg-transparent text-xs text-foreground focus:outline-none"
                              />
                              <span className="text-muted-foreground text-[10px]">→</span>
                              <input
                                type="time"
                                value={dayData.end_time || '18:00'}
                                onChange={(e) => handleScheduleChange(day, 'end_time', e.target.value)}
                                className="bg-transparent text-xs text-foreground focus:outline-none"
                              />
                            </div>

                            {/* Break Toggle & Hours */}
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(dayData.has_break)}
                                  onChange={(e) => handleScheduleChange(day, 'has_break', e.target.checked)}
                                  className="h-3.5 w-3.5 rounded border-input text-amber-500 focus:ring-ring cursor-pointer"
                                />
                                <span>Add Break</span>
                              </label>

                              {dayData.has_break && (
                                <div className="flex flex-wrap items-center gap-1 bg-amber-500/10 p-1 rounded-lg border border-amber-500/20 text-amber-300 text-xs">
                                  <span className="text-[9px] uppercase font-bold px-1">Break:</span>
                                  <input
                                    type="time"
                                    value={dayData.break_start || '13:00'}
                                    onChange={(e) => handleScheduleChange(day, 'break_start', e.target.value)}
                                    className="bg-transparent text-xs text-amber-300 focus:outline-none"
                                  />
                                  <span className="text-[10px]">→</span>
                                  <input
                                    type="time"
                                    value={dayData.break_end || '14:00'}
                                    onChange={(e) => handleScheduleChange(day, 'break_end', e.target.value)}
                                    className="bg-transparent text-xs text-amber-300 focus:outline-none"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: WEBSITE & STATUS */}
        {activeTab === 'website' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Trainer Account Status</label>
                <Select name="status" value={formData.status} onChange={handleChange}>
                  <option value="active">Active Staff (Available)</option>
                  <option value="inactive">Inactive / On Leave</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Directory Sort Order</label>
                <Input
                  type="number"
                  min="0"
                  name="display_order"
                  value={formData.display_order}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border/50 bg-card/60 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="show_on_website"
                    name="show_on_website"
                    checked={formData.show_on_website}
                    onChange={handleChange}
                    className="h-4 w-4 rounded border-input bg-card text-primary focus:ring-ring cursor-pointer"
                  />
                  <label htmlFor="show_on_website" className="text-xs font-bold text-foreground cursor-pointer">
                    Showcase Trainer on Public Website
                  </label>
                </div>
                <Badge variant={formData.show_on_website ? 'emerald' : 'muted'} className="text-[10px]">
                  {formData.show_on_website ? 'Visible Publicly' : 'Hidden'}
                </Badge>
              </div>

              <p className="text-[11px] text-muted-foreground">
                When enabled, this trainer profile, photo, bio, and specialization will sync to the gym's public landing page and client member portal.
              </p>
            </div>
          </div>
        )}

        {/* FOOTER ACTIONS */}
        <div className="flex items-center justify-between pt-4 border-t border-border/40 mt-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {uploadingPhoto && (
              <span className="flex items-center gap-1 text-primary animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Uploading Photo...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading || uploadingPhoto}>
              Cancel
            </Button>
            <Button size="sm" type="submit" isLoading={loading || uploadingPhoto} className="gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Save Trainer Changes' : 'Register Trainer Profile'}</span>
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
