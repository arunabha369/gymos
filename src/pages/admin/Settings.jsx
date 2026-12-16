import { Link } from 'react-router-dom'
import React, { useState, useEffect } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { fetchGymSettings, updateGymSettings } from '@/services/settingsService'
import { GymLogoUploader } from '@/components/admin/settings/GymLogoUploader'
import { Building, Phone, Save, ShieldCheck, Globe, ImageIcon } from 'lucide-react'

export function Settings() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settingsId, setSettingsId] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    logo_path: null,
    phone: '',
    email: '',
    address: '',
    opening_hours: '',
    is_website_enabled: true
  })

  useEffect(() => {
    async function loadSettings() {
      setLoading(true)
      try {
        const data = await fetchGymSettings()
        if (data) {
          setSettingsId(data.id)
          setFormData({
            name: data.name || '',
            logo_path: data.logo_path || null,
            phone: data.phone || '',
            email: data.email || '',
            address: data.address || '',
            opening_hours: data.opening_hours || '',
            is_website_enabled: data.is_website_enabled !== undefined ? data.is_website_enabled : true
          })
        }
      } catch (err) {
        console.error('[Settings] Load error:', err)
      } finally {
        setLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  // Called by GymLogoUploader after a successful upload or removal.
  // Updates local state so the rest of the form reflects the new logo_path.
  const handleLogoChange = (newLogoPath) => {
    setFormData((prev) => ({ ...prev, logo_path: newLogoPath }))
    if (newLogoPath) {
      toast.success('Logo Updated', 'Gym logo uploaded and saved successfully.')
    } else {
      toast.success('Logo Removed', 'Gym logo has been removed.')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast.error('Validation Error', 'Gym name is required.')
      return
    }

    setSaving(true)

    try {
      await updateGymSettings(settingsId, {
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        address: formData.address,
        opening_hours: formData.opening_hours,
        is_website_enabled: formData.is_website_enabled
        // logo_path is NOT included here — it's saved atomically by GymLogoUploader
      })
      toast.success('Settings Saved', 'Gym organization and public website settings updated successfully.')
    } catch (err) {
      console.error('[Settings] Save error:', err)
      toast.error('Update Error', err.message || 'Could not update gym settings.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title="Gym Organization Settings"
          description="Configure your dedicated gym profile, contact details, opening hours, and public website parameters."
        />
        <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
          Loading settings…
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Gym Organization Settings"
        description="Configure your dedicated gym profile, contact details, opening hours, and public website parameters."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Organization Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Building className="w-4 h-4 text-primary" />
              <span>Gym Organization Info</span>
            </CardTitle>
            <CardDescription className="text-xs">Primary gym name and brand logo</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Gym Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Gym Organization Name *</label>
              <Input
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Metro Flex Fitness"
                required
              />
            </div>

            {/* Logo Upload Section */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-muted-foreground" />
                Gym Logo
              </label>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Uploaded via Supabase Storage. This logo is shared with the public website. Max 2 MB · PNG, JPG, WEBP, SVG.
              </p>
              <GymLogoUploader
                settingsId={settingsId}
                currentLogoPath={formData.logo_path}
                onUploadSuccess={handleLogoChange}
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact & Hours Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Public Contact &amp; Hours</span>
            </CardTitle>
            <CardDescription className="text-xs">Publicly displayed contact numbers, address, and operating hours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Public Phone Number</label>
                <Input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Public Email Address</label>
                <Input
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Studio email address"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Physical Gym Address</label>
              <Input
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Building No, Street Name, Commercial Hub, City"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Operating Opening Hours</label>
              <Input
                name="opening_hours"
                value={formData.opening_hours}
                onChange={handleChange}
                placeholder="Mon-Sat: 6:00 AM - 10:00 PM, Sun: 7:00 AM - 2:00 PM"
              />
            </div>
          </CardContent>
        </Card>

        {/* Public Website Integration Switch */}
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                <span>Public Website Sync Control</span>
              </CardTitle>
              <Badge variant="emerald" className="gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Dedicated Supabase Sync</span>
              </Badge>
            </div>
            <CardDescription className="text-xs">Controls whether your gym's public website renders public plans &amp; trainers.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 p-3 rounded-lg border border-border/40 bg-muted/20">
              <input
                type="checkbox"
                id="is_website_enabled"
                name="is_website_enabled"
                checked={formData.is_website_enabled}
                onChange={handleChange}
                className="h-4 w-4 rounded border-input bg-card text-primary focus:ring-ring"
              />
              <label htmlFor="is_website_enabled" className="text-xs font-medium text-foreground cursor-pointer">
                Enable Public Gym Website Integration for <strong>{formData.name || 'this gym'}</strong>
              </label>
            </div>
          </CardContent>
          <CardContent className="pt-0">
            <p className="text-xs text-muted-foreground">
              When this is on, visitors who open your app's main address see your gym website with public plans, trainers on the website, opening hours and a join form. Form entries arrive in Enquiries.{' '}
              <Link to="/website" className="font-medium text-primary hover:underline">Preview the website</Link>
            </p>
          </CardContent>
          <CardFooter className="pt-3 border-t border-border/40 flex justify-end">
            <Button size="sm" type="submit" isLoading={saving} className="gap-1.5 shadow-md">
              <Save className="w-4 h-4" />
              <span>Save Gym Settings</span>
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  )
}
