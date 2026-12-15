import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { Dumbbell, Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowRight, AlertCircle } from 'lucide-react'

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
        setErrorMessage('Invalid email or password. Please verify your credentials.')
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
    <div className="studio-login flex min-h-screen w-full bg-background text-foreground">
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
        <div className="w-full max-w-md space-y-6">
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
                    <label className="text-xs font-medium text-foreground">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                      <Input type="email" placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-10 text-xs" required autoFocus />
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
                {/* Error Banner */}
                {errorMessage && (
                  <div className="flex items-center gap-2.5 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs animate-in fade-in-50">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Email Field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center justify-between">
                    <span>Email Address</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type="email"
                      placeholder="admin@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 h-10 text-xs"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center justify-between">
                    <span>Password</span>
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setErrorMessage(''); setResetSent(false) }}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 pr-10 h-10 text-xs"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col space-y-4 pt-2">
                <Button
                  type="submit"
                  size="lg"
                  isLoading={submitting}
                  className="w-full text-xs font-semibold gap-2 shadow-md"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>

                <div className="text-center">
                  <span className="text-[11px] text-muted-foreground font-medium flex items-center justify-center gap-1">
                    <Lock className="w-3 h-3 text-muted-foreground" />
                    Secure private admin access
                  </span>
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
