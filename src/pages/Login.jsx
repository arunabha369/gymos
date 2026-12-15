import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { Dumbbell, Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowRight, Loader2, AlertCircle } from 'lucide-react'

export function Login() {
  const navigate = useNavigate()
  const { signIn, requestPasswordReset } = useAuth()
  const { toast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [mode, setMode] = useState('signin')
  const [resetSent, setResetSent] = useState(false)

  const handleReset = async (e) => {
    e.preventDefault()
    setErrorMessage('')
    if (!email.trim()) {
      setErrorMessage('Enter the email address you sign in with.')
      return
    }
    setSubmitting(true)
    const { error } = await requestPasswordReset(email.trim())
    setSubmitting(false)
    if (error) {
      setErrorMessage(error.message || 'Could not send the reset email. Please try again.')
      return
    }
    setResetSent(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.')
      return
    }

    setSubmitting(true)

    try {
      const { error } = await signIn(email, password)

      if (error) {
        console.error('[Login] Supabase Auth error:', error.message)
        setErrorMessage('Check your email and password and try again.')
      } else {
        toast.success('Welcome back', 'You’re signed in.')
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      console.error('[Login] Submit error:', err)
      setErrorMessage('Unable to sign in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="studio-login flex min-h-svh w-full bg-background text-foreground">
      {/* Left Column: Branding Showcase (Hidden on Mobile) */}
      <div className="studio-login-photo hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-card/80 via-background to-card border-r border-border relative overflow-hidden">
        {/* Background ambient glow */}
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        {/* Top Logo */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-foreground">Fitness Studio</span>
            <span className="text-[11px] font-medium text-muted-foreground">Kolkata · Staff portal</span>
          </div>
        </div>

        {/* Center Tagline */}
        <div className="space-y-4 max-w-md relative z-10">
          <Badge variant="emerald" className="gap-1 px-3 py-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private Staff Portal</span>
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground leading-tight">
            Welcome to the studio.
          </h2>
          <p className="text-sm text-white/85 leading-relaxed">
            Check in members, record payments and see which renewals need a follow-up.
          </p>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-xs text-muted-foreground flex items-center justify-between border-t border-border/40 pt-4">
          <span>&copy; {new Date().getFullYear()} Fitness Studio</span>
          <span className="flex items-center gap-1 text-emerald-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Staff access
          </span>
        </div>
      </div>

      {/* Right Column: Login Form Container */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 md:p-12">
        <div className="w-full min-w-0 max-w-md space-y-5">
          {/* Mobile Logo Branding */}
          <div className="flex lg:hidden flex-col items-center text-center gap-2 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <Dumbbell className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">Fitness Studio</h1>
            <p className="text-xs text-muted-foreground">Kolkata · Staff portal</p>
          </div>

          <Link to="/" className="block text-center text-sm text-primary hover:underline">← Fitness Studio website</Link>
          {/* Login Card */}
          <Card className="border-border shadow-2xl bg-card">
            {mode === 'forgot' ? (
              <>
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-xl font-bold tracking-tight text-foreground">Reset your password</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                We'll email you a link to choose a new password.
              </CardDescription>
            </CardHeader>
            {resetSent ? (
              <CardContent className="space-y-4">
                <div className="flex items-start gap-2.5 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>If {email} has a staff account, a reset link is on its way. Check your inbox and spam folder.</span>
                </div>
                <Button type="button" variant="outline" className="w-full text-xs" onClick={() => setMode('signin')}>Back to sign in</Button>
              </CardContent>
            ) : (
              <form onSubmit={handleReset}>
                <CardContent className="space-y-4">
                  {errorMessage && (
                    <div className="flex items-center gap-2.5 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label htmlFor="reset-email" className="text-sm font-medium text-foreground">Email address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                      <Input id="reset-email" autoComplete="email" type="email" placeholder="you@gym.in" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-11 text-base" required autoFocus />
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col space-y-3 pt-2">
                  <Button type="submit" size="lg" isLoading={submitting} className="w-full text-xs font-semibold">Send reset link</Button>
                  <button type="button" onClick={() => { setMode('signin'); setErrorMessage('') }} className="text-[11px] text-muted-foreground hover:text-foreground">Back to sign in</button>
                </CardFooter>
              </form>
            )}
              </>
            ) : (
              <>
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-xl font-bold tracking-tight text-foreground">Welcome back</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Sign in to manage your gym.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {/* Email Field */}
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block text-sm font-medium">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="login-email"
                      autoComplete="username"
                      type="email"
                      placeholder="you@gym.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 h-11 text-base"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label htmlFor="login-password" className="text-sm font-medium">Password</label>
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setErrorMessage(''); setResetSent(false) }}
                      disabled={submitting} className="text-xs font-medium text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="login-password"
                      autoComplete="current-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 pr-10 h-11 text-base"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 grid place-items-center w-11 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="mt-0 flex flex-col gap-3 border-0 pt-0">
                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  aria-busy={submitting}
                  aria-label={submitting ? 'Signing in' : 'Sign In'}
                  className="w-full h-12 text-sm font-semibold gap-2 shadow-md"
                >
                  <span>Sign In</span>
                  {submitting ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ArrowRight aria-hidden className="size-4" />}
                </Button>
                <div aria-live="polite" className="grid min-h-10 place-items-center text-center text-[13px] leading-5">
                  {errorMessage ? (
                    <span role="alert" className="text-rose-300">{errorMessage}</span>
                  ) : (
                    <span className="text-muted-foreground inline-flex items-center gap-1.5">
                      <Lock className="size-3.5" /> Private staff access
                    </span>
                  )}
                </div>
              </CardFooter>
            </form>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
