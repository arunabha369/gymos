import React, { useState, useEffect } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { updateUserProfile, updateUserPassword } from '@/services/settingsService'
import { USER_ROLES } from '@/lib/constants'
import { User, Mail, Lock, Save, KeyRound } from 'lucide-react'

export function Profile() {
  const { profile, user, isDemo } = useAuth()
  const { toast } = useToast()

  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const [fullName, setFullName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '')
      setAvatarUrl(profile.avatar_url || '')
    }
  }, [profile])

  const handleUpdateProfile = async (e) => {
    e.preventDefault()
    if (!fullName.trim()) {
      toast.error('Validation Error', 'Full name cannot be empty.')
      return
    }

    setSavingProfile(true)
    try {
      if (user?.id) {
        await updateUserProfile(user.id, { full_name: fullName, avatar_url: avatarUrl, email: profile?.email || user?.email })
      }
      toast.success('Profile Updated', 'Your staff profile details have been saved.')
    } catch (err) {
      console.error('[Profile] Save error:', err)
      toast.error('Update Error', err.message || 'Could not update profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    if (!newPassword || newPassword.length < 6) {
      toast.error('Validation Error', 'Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Validation Error', 'Passwords do not match.')
      return
    }

    setSavingPassword(true)
    try {
      await updateUserPassword(newPassword)
      toast.success('Password Updated', 'Your Supabase Auth password has been changed.')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      console.error('[Profile] Password update error:', err)
      toast.error('Password Change Failed', err.message || 'Could not update password.')
    } finally {
      setSavingPassword(false)
    }
  }

  const roleConfig = USER_ROLES[profile?.role || 'staff']

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Staff Profile & Security"
        description="Manage your personal account details, role permissions, and auth security settings."
      />

      {/* Account Info Summary Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/20 text-primary font-bold text-xl overflow-hidden border border-border">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={fullName} className="h-full w-full object-cover" />
                ) : (
                  fullName?.charAt(0) || 'A'
                )}
              </div>
              <div>
                <CardTitle>{fullName || 'Staff User'}</CardTitle>
                <CardDescription className="[overflow-wrap:anywhere]">{profile?.email || user?.email || 'staff@gymos.com'}</CardDescription>
              </div>
            </div>
            <Badge variant="default" className="text-xs px-3 py-1">
              {roleConfig?.label || 'Staff'}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Edit Profile Details */}
      <Card>
        <form onSubmit={handleUpdateProfile}>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              <span>Personal Profile Information</span>
            </CardTitle>
            <CardDescription className="text-xs">Update your display name and profile picture URL</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Full Name *</label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Staff User Name"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Avatar Image URL</label>
              <Input
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>

            <div className="flex items-center gap-2 p-3 rounded-lg border border-border/40 bg-muted/20 text-xs mt-2">
              <Mail className="w-4 h-4 text-primary shrink-0" />
              <span className="text-muted-foreground [overflow-wrap:anywhere]">{profile?.email || user?.email || 'staff@gymos.com'}</span>
            </div>
          </CardContent>
          <CardFooter className="pt-3 border-t border-border/40 flex justify-end">
            <Button size="sm" type="submit" isLoading={savingProfile} className="gap-1.5">
              <Save className="w-4 h-4" />
              <span>Save Profile</span>
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Security & Password Update */}
      <Card>
        <form onSubmit={handleUpdatePassword}>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>Security & Auth Password</span>
            </CardTitle>
            <CardDescription className="text-xs">Update your Supabase Auth account password</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">New Password</label>
                <Input
                  type="password" disabled={isDemo}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Confirm New Password</label>
                <Input
                  type="password" disabled={isDemo}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="pt-3 border-t border-border/40 flex justify-end">
            <Button size="sm" type="submit" variant="secondary" isLoading={savingPassword} className="gap-1.5">
              <Lock className="w-4 h-4" />
              <span>Update Password</span>
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
