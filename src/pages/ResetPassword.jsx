import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { Dumbbell, KeyRound, AlertCircle } from 'lucide-react'

// Opened from the password reset email. Supabase signs the person in with a
// short recovery session, and this page lets them choose a new password.
export function ResetPassword() {
  const navigate = useNavigate()
  const { user, updatePassword, setRecoveryMode } = useAuth()
  const { toast } = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')
    if (password.length < 8) {
      setErrorMessage('Use at least 8 characters for the new password.')
      return
    }
    if (password !== confirm) {
      setErrorMessage('The two passwords do not match.')
      return
    }
    setSubmitting(true)
    const { error } = await updatePassword(password)
    setSubmitting(false)
    if (error) {
      setErrorMessage(error.message || 'Could not update the password. Please request a new reset link.')
      return
    }
    setRecoveryMode(false)
    toast.success('Password updated', 'You can keep using Fitness Studio with your new password.')
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="studio-login flex min-h-svh w-full items-center justify-center bg-background p-4 text-foreground">
      <div className="min-w-0 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Fitness Studio</h1>
        </div>
        <Card className="border-border bg-card shadow-2xl">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl font-bold tracking-tight">Choose a new password</CardTitle>
            <CardDescription className="text-xs">
              {user ? `Signed in as ${user.email}.` : 'This link has expired or was already used. Request a new one from the sign-in page.'}
            </CardDescription>
          </CardHeader>
          {user ? (
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {errorMessage && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>{errorMessage}</span>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="text-sm font-medium">New password</label>
                  <Input type="password" id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 text-base" autoFocus required />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="confirm-password" className="text-sm font-medium">Repeat new password</label>
                  <Input type="password" id="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-11 text-base" required />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" size="lg" isLoading={submitting} className="w-full gap-2 text-xs font-semibold">
                  <KeyRound className="h-4 w-4" />
                  <span>Save new password</span>
                </Button>
              </CardFooter>
            </form>
          ) : (
            <CardFooter>
              <Button size="lg" className="w-full text-xs" onClick={() => navigate('/login')}>Back to sign in</Button>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  )
}
