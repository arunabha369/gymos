import React, { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { TrainingPlate } from './TrainingPlate'
import { useAuth } from '@/hooks/useAuth'
import { formatCurrency } from '@/lib/utils'
import { getGymAssetPublicUrl } from '@/services/storageService'
import { fetchPublicSite, submitPublicEnquiry } from '@/services/publicSiteService'
import { Dumbbell, MapPin, Clock, Phone, Mail, Check, Send, ArrowRight, Loader2, Eye } from 'lucide-react'

function planLength(days) {
  if (!days) return ''
  if (days === 1) return '1 day'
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
      if (data.settings?.name?.trim()) document.title = data.settings.name.trim()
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
  const gymName = settings?.name?.trim() || 'Our Gym'
  const cheapest = plans.reduce((best, plan) => !best || Number(plan.price) < Number(best.price) ? plan : best, null)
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
      <header className="z-40 md:sticky md:top-0 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 flex-wrap gap-x-3 gap-y-1 py-2 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#top" className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-initial">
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
            <a href="#join" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Join now</a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="scroll-mt-20 bg-[#081315] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-3 bg-[radial-gradient(ellipse_at_78%_52%,#11544e77,transparent_59%)] px-4 pb-6 pt-10 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-5 md:py-14">
          <div className="min-w-0 space-y-5">
            {settings?.address && (
              <a href="#visit" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-200 hover:underline">
                <MapPin className="h-4 w-4 shrink-0" /> {settings.address}
              </a>
            )}
            <h1 className="text-balance text-[clamp(2.5rem,6vw,4.75rem)] font-extrabold leading-[1.04] tracking-[-0.045em]">
              Train at <span className="block text-teal-300">{gymName}</span>
            </h1>
            <p className="max-w-md text-pretty leading-relaxed text-slate-300">
              {cheapest && <>{plans.length === 1 ? 'Membership' : 'Plans from'} <strong className="font-semibold text-white">{formatCurrency(cheapest.price)} for {planLength(cheapest.duration_days)}</strong>. </>}
              Tell us your goals or arrange a visit to see the gym.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a href="#join" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-teal-300 px-5 text-sm font-bold text-teal-950 hover:bg-teal-200">
                Plan a visit <ArrowRight className="h-4 w-4" />
              </a>
              {plans.length > 0 && <a href="#plans" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/25 px-4 text-sm font-semibold hover:bg-white/10">
                {plans.length === 1 ? 'View plan' : 'See plans'}
              </a>}
            </div>
            {settings?.opening_hours && <p className="flex items-start gap-2 whitespace-pre-line text-sm text-slate-300">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />{settings.opening_hours}
            </p>}
          </div>
          <div className="pointer-events-none mx-auto w-full max-w-[19rem] md:max-w-none"><TrainingPlate /></div>
        </div>
      </section>

      {/* Plans */}
      {plans.length > 0 && (
        <section id="plans" className="scroll-mt-16 border-t border-border/50 bg-card/30 py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">{plans.length === 1 ? 'Membership' : 'Membership plans'}</h2>
              <p className="text-muted-foreground">Select a plan to include it in your enquiry.</p>
            </div>
            <div className={plans.length === 1 ? '' : 'grid gap-5 sm:grid-cols-2 ' + (plans.length > 2 ? 'lg:grid-cols-3' : '')}>
              {plans.map((plan) => {
                const features = asList(plan.features)
                return (
                  <div key={plan.id} className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                    <div className={plans.length === 1 ? 'flex flex-wrap items-center justify-between gap-4' : ''}>
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold">{plan.name}</h3>
                        {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
                      </div>
                      <div className={plans.length === 1 ? 'flex flex-wrap items-baseline gap-1.5' : 'mt-5 flex flex-wrap items-baseline gap-1.5'}>
                        <span className="text-3xl font-extrabold">{formatCurrency(plan.price)}</span>
                        <span className="text-sm text-muted-foreground">/ {planLength(plan.duration_days)}</span>
                      </div>
                    </div>
                    {features.length > 0 && (
                      <ul className="mt-5 space-y-2 text-sm">
                        {features.map((f, i) => (
                          <li key={i} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{f}</span></li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-auto pt-6">
                      <Button className="h-auto min-h-11 w-full whitespace-normal" onClick={() => choosePlan(plan.id)}>Choose {plan.name}</Button>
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
        <section id="trainers" className="scroll-mt-16 border-t border-border/50 py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">{trainers.length === 1 ? 'Meet your trainer' : 'Meet the trainers'}</h2>
            </div>
            <div className={trainers.length === 1 ? '' : 'grid gap-5 sm:grid-cols-2 ' + (trainers.length >= 4 ? 'lg:grid-cols-4' : trainers.length === 3 ? 'lg:grid-cols-3' : '')}>
              {trainers.map((t) => {
                const tags = [...asList(t.expertise), ...asList(t.certifications)].slice(0, 3)
                return (
                  <div key={t.id} className={'min-w-0 overflow-hidden rounded-2xl border border-border bg-card ' + (trainers.length === 1 ? 'flex flex-col items-center sm:flex-row' : '')}>
                    <div className={'flex w-full shrink-0 items-center justify-center bg-gradient-to-br from-primary/20 to-sky-500/10 ' + (trainers.length === 1 ? 'aspect-[5/3] sm:w-64 sm:aspect-[4/3]' : 'aspect-[4/3]')}>
                      {t.profile_photo
                        ? <img src={t.profile_photo} alt={t.name} className="h-full w-full object-cover" />
                        : <span className="text-4xl font-extrabold text-primary/70">{(t.name || '?').charAt(0)}</span>}
                    </div>
                    <div className="w-full min-w-0 space-y-2 p-5">
                      <div>
                        <h3 className="font-bold">{t.name}</h3>
                        <p className="text-xs font-medium text-primary">{t.specialization}{t.experience_years ? ` · ${t.experience_years}+ yrs` : ''}</p>
                      </div>
                      {(t.tagline || t.bio) && <p className="text-sm text-muted-foreground">{t.tagline || t.bio}</p>}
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
      <section id="visit" className="scroll-mt-16 border-t border-border/50 bg-card/30 py-12 md:py-16">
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

          <div id="join" className="min-w-0 scroll-mt-24 rounded-2xl border border-border bg-card p-4 shadow-xl sm:p-6">
            {sent ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400"><Check className="h-6 w-6" /></div>
                <h3 className="text-lg font-bold">Thanks, {form.name.split(' ')[0]}!</h3>
                <p className="text-sm text-muted-foreground">We've got your details and will contact you soon.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 [&_input]:min-h-11 [&_select]:min-h-11">
                <div>
                  <h3 className="text-lg font-bold">Start your membership</h3>
                  <p className="text-xs text-muted-foreground">Send an enquiry. No payment is needed.</p>
                </div>
                {formError && <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{formError}</div>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><label htmlFor="enquiry-name" className="text-xs font-medium">Your name</label><Input id="enquiry-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                  <div className="space-y-1.5"><label htmlFor="enquiry-phone" className="text-xs font-medium">Phone</label><Input id="enquiry-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
                </div>
                <div className="space-y-1.5"><label htmlFor="enquiry-email" className="text-xs font-medium">{form.contactMethod === 'email' ? 'Email' : 'Email (optional)'}</label><Input id="enquiry-email" required={form.contactMethod === 'email'} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="enquiry-plan" className="text-xs font-medium">Interested in</label>
                    <Select id="enquiry-plan" value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                      <option value="">Not sure yet</option>
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="enquiry-preferred" className="text-xs font-medium">Best way to reach you</label>
                    <Select id="enquiry-preferred" value={form.contactMethod} onChange={(e) => setForm({ ...form, contactMethod: e.target.value })}>
                      <option value="phone">Phone call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5"><label htmlFor="enquiry-goals" className="text-xs font-medium">Your goals (optional)</label><Textarea id="enquiry-goals" rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Weight loss, strength, a sport, getting back in shape..." /></div>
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
