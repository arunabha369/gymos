import React, { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/hooks/useAuth'
import { formatCurrency } from '@/lib/utils'
import { getGymAssetPublicUrl } from '@/services/storageService'
import { fetchPublicSite, submitPublicEnquiry } from '@/services/publicSiteService'
import { Dumbbell, MapPin, Clock, Phone, Mail, Check, Send, ArrowRight, Loader2, Sparkles, Eye } from 'lucide-react'

function planLength(days) {
  if (!days) return ''
  if (days % 365 === 0) return days === 365 ? '1 year' : `${days / 365} years`
  if (days % 30 === 0) return days === 30 ? '1 month' : `${days / 30} months`
  return `${days} days`
}

function asList(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String)
  if (typeof value === 'string' && value.trim()) return value.split(',').map((s) => s.trim()).filter(Boolean)
  return []
}

export function Website() {
  const { user } = useAuth()
  const [site, setSite] = useState({ settings: null, plans: [], trainers: [] })
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '', planId: '', contactMethod: 'phone' })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    let alive = true
    fetchPublicSite().then((data) => {
      if (!alive) return
      setSite(data)
      setLoading(false)
      if (data.settings?.name) document.title = data.settings.name
    })
    return () => { alive = false }
  }, [])

  const choosePlan = (planId) => {
    setForm((f) => ({ ...f, planId }))
    document.getElementById('join')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!form.name.trim() || !form.phone.trim()) {
      setFormError('Please add your name and phone number.')
      return
    }
    setSending(true)
    try {
      await submitPublicEnquiry(form)
      setSent(true)
    } catch (err) {
      setFormError(err.message || 'Something went wrong. Please call us instead.')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  const { settings, plans, trainers } = site
  // Visitors only get the website when the owner has switched it on in Settings.
  if (!user && (!settings || settings.is_website_enabled === false)) {
    return <Navigate to="/login" replace />
  }
  const gymName = settings?.name || 'Our Gym'
  const logo = settings?.logo_path ? getGymAssetPublicUrl(settings.logo_path) : settings?.logo_url
  const websiteOff = settings && settings.is_website_enabled === false

  return (
    <div className="min-h-screen bg-background text-foreground [overflow-wrap:anywhere]">
      {user && (
        <div className="flex items-center justify-center gap-2 bg-primary/15 px-4 py-2 text-xs font-medium text-primary">
          <Eye className="h-3.5 w-3.5" />
          <span>Preview of your public website{websiteOff ? ' (switched off in Settings, so visitors only see the sign-in page)' : ''}.</span>
          <Link to="/settings" className="underline underline-offset-2">Back to Settings</Link>
        </div>
      )}

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 gap-3 py-2 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
              {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : <Dumbbell className="h-5 w-5" />}
            </div>
            <span className="text-base font-bold tracking-tight">{gymName}</span>
          </a>
          <nav className="hidden shrink-0 items-center gap-6 text-sm text-muted-foreground md:flex">
            {plans.length > 0 && <a href="#plans" className="hover:text-foreground">Plans</a>}
            {trainers.length > 0 && <a href="#trainers" className="hover:text-foreground">Trainers</a>}
            <a href="#visit" className="hover:text-foreground">Visit</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/login" className="text-xs font-medium text-muted-foreground hover:text-foreground py-3">Staff login</Link>
            <a href="#join"><Button size="sm" className="text-xs min-h-10">Join now</Button></a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1.3fr_1fr] md:py-28">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Now taking new members
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Train harder. Feel stronger.<br />
              <span className="text-primary">Welcome to {gymName}.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
              Expert trainers, flexible plans and a space built for results. Tell us a little about your goals and our team will get back to you.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="#join"><Button size="lg" className="gap-2">Book a free visit <ArrowRight className="h-4 w-4" /></Button></a>
              {plans.length > 0 && <a href="#plans"><Button size="lg" variant="outline">See plans</Button></a>}
            </div>
          </div>
          <div className="grid content-center gap-3">
            {settings?.opening_hours && (
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/70 p-4">
                <Clock className="mt-0.5 h-5 w-5 text-primary" />
                <div><div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Opening hours</div><div className="mt-1 whitespace-pre-line text-sm">{settings.opening_hours}</div></div>
              </div>
            )}
            {settings?.address && (
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/70 p-4">
                <MapPin className="mt-0.5 h-5 w-5 text-primary" />
                <div><div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Find us</div><div className="mt-1 whitespace-pre-line text-sm">{settings.address}</div></div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-border bg-card/70 p-4"><div className="text-2xl font-extrabold text-primary">{plans.length || '–'}</div><div className="text-xs text-muted-foreground">Membership plans</div></div>
              <div className="rounded-2xl border border-border bg-card/70 p-4"><div className="text-2xl font-extrabold text-primary">{trainers.length || '–'}</div><div className="text-xs text-muted-foreground">Certified trainers</div></div>
            </div>
          </div>
        </div>
      </section>

      {/* Plans */}
      {plans.length > 0 && (
        <section id="plans" className="border-t border-border/50 bg-card/30 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Membership plans</h2>
              <p className="text-muted-foreground">Pick the plan that fits your routine. Every plan includes full gym access.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan, idx) => {
                const featured = plans.length > 2 && idx === 1
                const features = asList(plan.features)
                return (
                  <div key={plan.id} className={`relative flex flex-col rounded-2xl border bg-card p-6 shadow-sm ${featured ? 'border-primary shadow-lg shadow-primary/10' : 'border-border'}`}>
                    {featured && <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold text-primary-foreground">Most popular</span>}
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold">{formatCurrency(plan.price)}</span>
                      <span className="text-sm text-muted-foreground">/ {planLength(plan.duration_days)}</span>
                    </div>
                    {features.length > 0 && (
                      <ul className="mt-5 space-y-2 text-sm">
                        {features.map((f, i) => (
                          <li key={i} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{f}</span></li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-auto pt-6">
                      <Button className="w-full" variant={featured ? 'default' : 'outline'} onClick={() => choosePlan(plan.id)}>Choose {plan.name}</Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Trainers */}
      {trainers.length > 0 && (
        <section id="trainers" className="border-t border-border/50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Meet the trainers</h2>
              <p className="text-muted-foreground">Coaches who know how to get you to your goal, safely.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {trainers.map((t) => {
                const tags = [...asList(t.expertise), ...asList(t.certifications)].slice(0, 3)
                return (
                  <div key={t.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                    <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-primary/20 to-sky-500/10">
                      {t.profile_photo
                        ? <img src={t.profile_photo} alt={t.name} className="h-full w-full object-cover" />
                        : <span className="text-4xl font-extrabold text-primary/70">{(t.name || '?').charAt(0)}</span>}
                    </div>
                    <div className="space-y-2 p-5">
                      <div>
                        <h3 className="font-bold">{t.name}</h3>
                        <p className="text-xs font-medium text-primary">{t.specialization}{t.experience_years ? ` · ${t.experience_years}+ yrs` : ''}</p>
                      </div>
                      {(t.tagline || t.bio) && <p className="line-clamp-3 text-sm text-muted-foreground">{t.tagline || t.bio}</p>}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {tags.map((tag, i) => <span key={i} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{tag}</span>)}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Visit + enquiry */}
      <section id="visit" className="border-t border-border/50 bg-card/30 py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 md:grid-cols-2">
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Come and see us</h2>
              <p className="text-muted-foreground">Drop in for a tour, or send us a message and we'll call you back.</p>
            </div>
            <div className="space-y-4 text-sm">
              {settings?.address && <div className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-primary" /><span className="whitespace-pre-line">{settings.address}</span></div>}
              {settings?.opening_hours && <div className="flex gap-3"><Clock className="h-5 w-5 shrink-0 text-primary" /><span className="whitespace-pre-line">{settings.opening_hours}</span></div>}
              {settings?.phone && <a href={`tel:${settings.phone}`} className="flex gap-3 hover:text-primary"><Phone className="h-5 w-5 shrink-0 text-primary" /><span>{settings.phone}</span></a>}
              {settings?.email && <a href={`mailto:${settings.email}`} className="flex gap-3 hover:text-primary"><Mail className="h-5 w-5 shrink-0 text-primary" /><span>{settings.email}</span></a>}
            </div>
            {settings?.address && (
              <a
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Google Maps <ArrowRight className="h-4 w-4" />
              </a>
            )}
          </div>

          <div id="join" className="scroll-mt-24 rounded-2xl border border-border bg-card p-6 shadow-xl">
            {sent ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400"><Check className="h-6 w-6" /></div>
                <h3 className="text-lg font-bold">Thanks, {form.name.split(' ')[0]}!</h3>
                <p className="text-sm text-muted-foreground">We've got your details and will contact you soon.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold">Start your membership</h3>
                  <p className="text-xs text-muted-foreground">Takes 30 seconds. No payment needed now.</p>
                </div>
                {formError && <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{formError}</div>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><label className="text-xs font-medium">Your name</label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                  <div className="space-y-1.5"><label className="text-xs font-medium">Phone</label><Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
                </div>
                <div className="space-y-1.5"><label className="text-xs font-medium">Email (optional)</label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Interested in</label>
                    <Select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                      <option value="">Not sure yet</option>
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Best way to reach you</label>
                    <Select value={form.contactMethod} onChange={(e) => setForm({ ...form, contactMethod: e.target.value })}>
                      <option value="phone">Phone call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5"><label className="text-xs font-medium">Your goals (optional)</label><Textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Weight loss, strength, a sport, getting back in shape..." /></div>
                <Button type="submit" size="lg" isLoading={sending} className="w-full gap-2"><Send className="h-4 w-4" /> Send my details</Button>
              </form>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-border/50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <span>&copy; {new Date().getFullYear()} {gymName}</span>
          <Link to="/login" className="hover:text-foreground">Staff login</Link>
        </div>
      </footer>
    </div>
  )
}
