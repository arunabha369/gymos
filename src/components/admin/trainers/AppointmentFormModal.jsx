import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { supabase } from '@/lib/supabase'
import { fetchTrainers, createAppointment } from '@/services/trainerService'
import { Search, Calendar, User, Check, X } from 'lucide-react'
import { businessDate } from '@/lib/businessDate'

export function AppointmentFormModal({ isOpen, onClose, preselectedTrainer = null, onSuccess }) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [trainers, setTrainers] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [memberResults, setMemberResults] = useState([])
  const [selectedMember, setSelectedMember] = useState(null)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  const [formData, setFormData] = useState({
    trainer_id: '',
    appointment_date: businessDate(),
    start_time: '10:00',
    end_time: '11:00',
    type: 'personal_training',
    notes: '',
    status: 'scheduled'
  })

  // Load trainers and initial members on modal open
  useEffect(() => {
    async function initData() {
      if (!isOpen) return

      setSearchTerm('')
      setSelectedMember(null)
      setIsDropdownOpen(false)

      const list = await fetchTrainers({ status: 'active' })
      setTrainers(list || [])

      if (preselectedTrainer?.id) {
        setFormData((prev) => ({ ...prev, trainer_id: preselectedTrainer.id }))
      } else if (list && list.length > 0) {
        setFormData((prev) => ({ ...prev, trainer_id: list[0].id }))
      }

      // Fetch top 10 active members by default
      try {
        const { data: defaultMembers } = await supabase
          .from('members')
          .select('id, full_name, member_code, phone, status')
          .eq('status', 'active')
          .order('full_name', { ascending: true })
          .limit(10)

        setMemberResults(defaultMembers || [])
      } catch (err) {
        console.error('[AppointmentFormModal] Initial member load error:', err)
      }
    }

    initData()
  }, [isOpen, preselectedTrainer])

  // Search members dynamically as user types
  useEffect(() => {
    let active = true
    async function doSearch() {
      if (!isOpen) return

      if (searchTerm.trim() === '') {
        // Reset to top 10 active members
        const { data: defaultMembers } = await supabase
          .from('members')
          .select('id, full_name, member_code, phone, status')
          .eq('status', 'active')
          .order('full_name', { ascending: true })
          .limit(10)

        if (active) setMemberResults(defaultMembers || [])
        return
      }

      try {
        const term = `%${searchTerm.trim()}%`
        const { data: results, error } = await supabase
          .from('members')
          .select('id, full_name, member_code, phone, status')
          .or(`full_name.ilike.${term},member_code.ilike.${term},phone.ilike.${term}`)
          .order('full_name', { ascending: true })
          .limit(10)

        if (error) throw error
        if (active) setMemberResults(results || [])
      } catch (err) {
        console.error('[AppointmentFormModal] Search error:', err)
      }
    }

    const timer = setTimeout(doSearch, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchTerm, isOpen])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!selectedMember?.id) {
      toast.error('Validation Error', 'Please select a gym member for this appointment.')
      return
    }

    if (!formData.trainer_id) {
      toast.error('Validation Error', 'Please select a trainer.')
      return
    }

    setLoading(true)

    try {
      await createAppointment({
        member_id: selectedMember.id,
        trainer_id: formData.trainer_id,
        appointment_date: formData.appointment_date,
        start_time: formData.start_time,
        end_time: formData.end_time,
        type: formData.type,
        notes: formData.notes,
        status: formData.status,
        created_by: 'Reception Staff'
      })

      toast.success('Appointment Scheduled', `Session booked for ${selectedMember.full_name}.`)
      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      console.error('[AppointmentFormModal] Submit error:', err)
      toast.error('Booking Failed', err.message || 'Could not schedule appointment.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Book Trainer Appointment"
      description="Schedule personal training sessions, consultations, or diet reviews."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* SELECT MEMBER INPUT WITH OVERLAY DROPDOWN */}
        <div className="space-y-1.5 relative">
          <label className="text-xs font-medium text-foreground">Select Member *</label>

          {!selectedMember ? (
            <div className="relative">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  aria-label="Search by member name, phone or code" placeholder="Find a member"
                  value={searchTerm}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchTerm(e.target.value)
                    setIsDropdownOpen(true)
                  }}
                  className="pl-9 pr-8"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* OVERLAY DROPDOWN */}
              {isDropdownOpen && (
                <div className="absolute z-50 left-0 right-0 top-full mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-border bg-card shadow-2xl p-1.5 space-y-1">
                  <div className="px-2 py-1 text-[10px] uppercase font-bold text-muted-foreground tracking-wider border-b border-border/40 flex justify-between items-center">
                    <span>Select Gym Member</span>
                    <span>{memberResults.length} Result{memberResults.length !== 1 ? 's' : ''}</span>
                  </div>

                  {memberResults.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic p-3 text-center">
                      No members found matching "{searchTerm}".
                    </p>
                  ) : (
                    memberResults.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMember(m)
                          setIsDropdownOpen(false)
                        }}
                        className="flex items-center justify-between w-full p-2.5 rounded-lg hover:bg-primary/10 text-left text-xs transition-colors group border border-transparent hover:border-primary/30"
                      >
                        <div className="flex flex-col">
                          <span className="font-bold text-foreground group-hover:text-primary">{m.full_name}</span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {m.member_code} • {m.phone || 'No phone'}
                          </span>
                        </div>
                        <Badge variant={m.status === 'active' ? 'emerald' : 'muted'} className="text-[9px] capitalize">
                          {m.status}
                        </Badge>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            /* SELECTED MEMBER CHIP CARD */
            <div className="p-3 rounded-xl border border-primary/40 bg-primary/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/20 text-primary font-bold flex items-center justify-center border border-primary/30">
                  {selectedMember.full_name?.charAt(0) || 'M'}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-foreground">{selectedMember.full_name}</span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {selectedMember.member_code} • {selectedMember.phone || 'No phone'}
                  </span>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  setSelectedMember(null)
                  setIsDropdownOpen(true)
                }}
                className="text-xs h-7 gap-1"
              >
                Change Member
              </Button>
            </div>
          )}
        </div>

        {/* SELECT TRAINER */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Select Trainer *</label>
          <Select wrapValue aria-label="Trainer" name="trainer_id" value={formData.trainer_id} onChange={handleChange} required>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">{trainers.find(t => t.id === formData.trainer_id)?.specialization}</p>
        </div>

        {/* DATE & TIME WINDOW */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Date *</label>
            <Input
              type="date"
              name="appointment_date"
              value={formData.appointment_date}
              onChange={handleChange}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Start Time *</label>
            <Input
              type="time"
              name="start_time"
              value={formData.start_time}
              onChange={handleChange}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">End Time *</label>
            <Input
              type="time"
              name="end_time"
              value={formData.end_time}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        {/* SESSION TYPE & STATUS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Session Type</label>
            <Select wrapValue aria-label="Appointment type" name="type" value={formData.type} onChange={handleChange}>
              <option value="personal_training">Personal Training Session</option>
              <option value="consultation">Fitness Consultation</option>
              <option value="diet_review">Nutrition & Diet Review</option>
              <option value="group_session">Group Workout Class</option>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Initial Status</label>
            <Select name="status" value={formData.status} onChange={handleChange}>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
            </Select>
          </div>
        </div>

        {/* SESSION NOTES */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Session Notes</label>
          <Textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            placeholder="e.g. Focus on upper body strength training & posture check."
            rows={2}
            className="text-xs resize-none"
          />
        </div>

        {/* FOOTER BUTTONS */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" type="submit" isLoading={loading} className="gap-1.5">
            <Calendar className="w-4 h-4" />
            <span>Book Appointment</span>
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
