import React, { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { whatsappLink } from './studio'
import { Navbar } from './sections/navbar'
import { MobileCallBar } from './sections/call-bar'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowUpRight, Clock, Loader2, LogIn, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { getGymAssetPublicUrl } from '@/services/storageService'
import { fetchPublicSite } from '@/services/publicSiteService'
import { ClubHome, programs } from './ClubHome'
import { EnquiryForm, PlanCards, PlanComparison } from './Membership'
import '@fontsource-variable/anybody'
import '@fontsource-variable/hanken-grotesk'
import './website.css'

function Visit({ site }) {
  const { address, opening_hours: hours, phone, email } = site.settings
  return (
    <div className="space-y-8">
      <div className="studio-surface space-y-6">
        <h2 className="text-2xl font-bold border-b border-white/10 pb-4">Facility information</h2>
        {address && (
          <a className="studio-info" href={site.maps} target="_blank" rel="noreferrer">
            <MapPin />
            <span>
              <strong>Location</strong>
              {address}
            </span>
          </a>
        )}
        {phone && (
          <a className="studio-info" href={'tel:' + phone}>
            <Phone />
            <span>
              <strong>Phone</strong>
              {phone}
            </span>
          </a>
        )}
        {email && (
          <a className="studio-info" href={'mailto:' + email}>
            <Mail />
            <span>
              <strong>Email</strong>
              {email}
            </span>
          </a>
        )}
        {hours && (
          <p className="studio-info">
            <Clock />
            <span>
              <strong>Opening hours</strong>
              {hours}
            </span>
          </p>
        )}
        {site.whatsapp && (
          <a className="club-btn club-outline w-full" href={site.whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={19} />
            Chat on WhatsApp
          </a>
        )}
      </div>
      {site.maps && (
        <a
          className="studio-map flex flex-col items-center justify-center gap-3 min-h-[220px] rounded-20px border border-white/10 p-6 text-center"
          href={site.maps}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin className="text-[#B8FF2C]" size={38} />
          <h3 className="text-lg font-bold">{site.name}</h3>
          <span>{address}</span>
          <span className="studio-link">
            Get directions <ArrowUpRight size={17} />
          </span>
        </a>
      )}
    </div>
  )
}

function OtherPage({ site, page, search }) {
  const membership = page === 'membership'
  const query = new URLSearchParams(search)
  const selected = site.plans.find((plan) => String(plan.id) === query.get('plan'))
  const topic = programs.find((p) => p.name === query.get('program'))?.name
  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 pt-32 pb-24">
      <section className="text-center space-y-6 mb-16">
        <div className="studio-label">{membership ? site.name + ' Memberships' : 'Get in touch'}</div>
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight">
          {membership ? (
            <>
              Elevate your <span className="text-[#B8FF2C]">potential</span>
            </>
          ) : (
            <>
              Connect with <span className="text-[#B8FF2C]">{site.name}</span>
            </>
          )}
        </h1>
        <p className="text-base md:text-lg text-white/80 max-w-2xl mx-auto leading-relaxed">
          {membership && site.plans.length
            ? 'Choose your plan and leave your details. No payment is needed to enquire.'
            : 'Have questions about membership, personal training or a visit? Reach out to our team in ' +
              (site.settings.address || 'Kolkata') +
              '.'}
        </p>
      </section>
      {membership && site.plans.length > 0 && (
        <section className="mb-20">
          <PlanCards site={site} selected={selected} />
          {site.plans.length > 1 && <PlanComparison plans={site.plans} />}
        </section>
      )}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-5">
          <Visit site={site} />
        </div>
        <div className="lg:col-span-7">
          <EnquiryForm plans={site.plans} selected={selected} topic={topic} />
        </div>
      </section>
    </div>
  )
}

function Footer({ site }) {
  const { address, phone, email, opening_hours: hours } = site.settings
  return (
    <footer className="bg-[#0c0f0f] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-16 pb-28">
        <div className="studio-columns grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <Link to={site.home} className="studio-wordmark">
              <span>{site.name.split(' ')[0]}</span> {site.name.split(' ').slice(1).join(' ')}
            </Link>
            <p className="text-white/65 text-sm mt-4">
              Strength, conditioning and personal training in {address || 'Kolkata'}.
            </p>
            {site.whatsapp && (
              <a className="studio-link mt-5" href={site.whatsapp} target="_blank" rel="noreferrer">
                <MessageCircle size={16} />
                WhatsApp
              </a>
            )}
          </div>
          <nav aria-label="Explore">
            <h3>Explore</h3>
            <Link to={site.home + '#about'}>About us</Link>
            <Link to={site.home + '#programs'}>Training programs</Link>
            {!!site.trainers.length && <Link to={site.home + '#trainers'}>Our trainers</Link>}
            <Link to={site.membership}>Membership</Link>
          </nav>
          <nav aria-label="Support">
            <h3>Support</h3>
            <Link to={site.home + '#faq'}>FAQs</Link>
            <Link to={site.contact}>Contact us</Link>
            <Link to={site.contact + '#join'}>Plan a visit</Link>
            <Link to={site.staff}>
              {site.staffLabel} <LogIn size={15} />
            </Link>
          </nav>
          <div>
            <h3>Contact</h3>
            {address && (
              <a href={site.maps} target="_blank" rel="noreferrer">
                <MapPin size={16} />
                {address}
              </a>
            )}
            {phone && (
              <a href={'tel:' + phone}>
                <Phone size={16} />
                {phone}
              </a>
            )}
            {email && (
              <a href={'mailto:' + email}>
                <Mail size={16} />
                {email}
              </a>
            )}
            {hours && <p>{hours}</p>}
          </div>
        </div>
        <div className="pt-7 mt-12 border-t border-white/10 text-xs text-white/60">
          © {new Date().getFullYear()} {site.name}. All rights reserved.
        </div>
      </div>
    </footer>
  )
}

export function Website({ page = 'home' }) {
  const { user } = useAuth()
  const location = useLocation()
  const [data, setData] = useState(null)
  const preview = user && location.pathname.startsWith('/website')
  const prefix = preview ? '/website' : ''
  const name = data?.settings?.name?.trim() || 'Fitness Studio'

  useEffect(() => {
    let alive = true
    fetchPublicSite()
      .then((result) => {
        if (alive) setData(result)
      })
      .catch(() => {
        if (alive) setData({ error: true })
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!data?.settings) return
    const previous = document.title
    document.title = page === 'home' ? name : (page === 'membership' ? 'Membership' : 'Contact') + ' · ' + name
    return () => {
      document.title = previous
    }
  }, [data, name, page])

  useEffect(() => {
    if (!data?.settings) return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(location.hash.slice(1))
      if (target && location.hash) {
        target.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        })
      } else window.scrollTo(0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [location, data])

  if (!data)
    return (
      <div role="status" className="club club-status">
        <Loader2 className="animate-spin" aria-label="Loading gym" />
      </div>
    )
  if (!data.settings && data.error)
    return (
      <div className="club club-status">
        <p>We couldn’t load the gym details.</p>
        <button className="club-btn" onClick={() => window.location.reload()}>
          Try again
        </button>
        <Link to={user ? '/settings' : '/login'}>{user ? 'Back to Settings' : 'Staff login'}</Link>
      </div>
    )
  const settings = data.settings || {}
  const off = !data.settings || settings.is_website_enabled === false
  if (!preview && off) return <Navigate to={user ? '/dashboard' : '/login'} replace />

  const site = {
    ...data,
    settings,
    name,
    home: prefix || '/',
    membership: prefix + '/membership',
    contact: prefix + '/contact',
    staff: user ? '/dashboard' : '/login',
    staffLabel: user ? 'Dashboard' : 'Staff login',
    logo: settings.logo_path ? getGymAssetPublicUrl(settings.logo_path) : settings.logo_url,
    maps:
      settings.address &&
      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(settings.address),
    whatsapp: whatsappLink(settings.phone),
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="club">
        {preview && (
          <div className="club-preview">
            Website preview{off && ' · Public website switched off'}{' '}
            <Link to="/settings">Back to Settings</Link>
          </div>
        )}
        <Navbar site={site} />
        <main>
          {page === 'home' ? (
            <ClubHome site={site} />
          ) : (
            <OtherPage key={page} site={site} page={page} search={location.search} />
          )}
        </main>
        <Footer site={site} />
        {page === 'home' && <MobileCallBar site={site} />}
      </div>
    </MotionConfig>
  )
}
