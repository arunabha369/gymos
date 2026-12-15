import React, { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowUpRight, Clock, Loader2, LogIn, Mail, MapPin, Menu, MessageCircle, Phone, X } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { getGymAssetPublicUrl } from '@/services/storageService'
import { fetchPublicSite } from '@/services/publicSiteService'
import { ClubHome, programs } from './ClubHome'
import { EnquiryForm, PlanCards } from './Membership'
import '@fontsource-variable/anybody'
import '@fontsource-variable/hanken-grotesk'
import './website.css'

function Brand({ site }) {
  const [failed, setFailed] = useState(false)
  const [first, ...rest] = site.name.split(/\s+/)
  return (
    <Link to={site.home} className="club-brand">
      {site.logo && !failed && <img src={site.logo} alt="" onError={() => setFailed(true)} />}
      <span><em>{first}</em>{rest.length > 0 && ' ' + rest.join(' ')}</span>
    </Link>
  )
}

function Navigation({ site, page, hash }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const links = [
    ['Home', site.home], ['About', site.home + '#about'], ['Programs', site.home + '#programs'],
    ...(site.trainers.length ? [['Trainers', site.home + '#trainers']] : []),
    ['Membership', site.membership], ['Contact', site.contact]
  ]
  const current = page === 'home' ? site.home + hash : site[page]

  return (
    <header className="club-header" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false)
        trigger.current.focus()
      }
    }} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onClick={event => { if (event.target.closest('a')) setOpen(false) }}>
      <div className="club-bar">
        <Brand site={site} />
        <button ref={trigger} type="button" className="club-toggle" aria-label={open ? 'Close menu' : 'Open menu'}
          aria-controls="club-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav id="club-navigation" aria-label="Main" className={open ? 'is-open' : ''}>
          {links.map(([label, to]) => (
            <Link key={to} to={to} aria-current={to === current ? 'page' : undefined}>{label}</Link>
          ))}
          <Link to={site.staff} className="club-staff" aria-label={site.staffLabel} title={site.staffLabel}>
            <LogIn size={17} /><span>{site.staffLabel}</span>
          </Link>
          <Link className="club-btn" to={site.membership}>Join now</Link>
        </nav>
      </div>
    </header>
  )
}

function Visit({ site }) {
  const { address, opening_hours: hours, phone, email } = site.settings
  return (
    <div className="club-visit" id="visit">
      <h2>Visit <em>{site.name}</em></h2>
      {address && <a href={site.maps} target="_blank" rel="noreferrer">
        <MapPin /><span>{address}<strong>Get directions <ArrowUpRight size={16} /></strong></span>
      </a>}
      {hours && <p><Clock /><span>{hours}</span></p>}
      {phone && <a href={'tel:' + phone}><Phone />{phone}</a>}
      {email && <a href={'mailto:' + email}><Mail />{email}</a>}
      {site.whatsapp && <a className="club-btn club-outline" href={site.whatsapp} target="_blank" rel="noreferrer">
        <MessageCircle size={19} />Chat on WhatsApp
      </a>}
    </div>
  )
}

function OtherPage({ site, page, search }) {
  const membership = page === 'membership'
  const query = new URLSearchParams(search)
  const selected = site.plans.find(plan => plan.id === query.get('plan'))
  return (
    <div className="club-page club-wrap">
      <div className="club-heading">
        <span className="club-label">{site.name}</span>
        <h1>{membership ? <>Membership <em>plans</em></> : <>Get in <em>touch</em></>}</h1>
        <p>{membership && site.plans.length
          ? 'Choose a plan and leave your details. No payment is needed to enquire.'
          : 'Ask about memberships, training or a visit to the gym.'}</p>
      </div>
      {membership && <PlanCards site={site} selected={selected} />}
      <div className="club-split club-contact">
        <Visit site={site} />
        <EnquiryForm plans={site.plans} selected={selected} topic={programs.find(p => p.title === query.get('program'))?.title} />
      </div>
    </div>
  )
}

function Footer({ site }) {
  return (
    <footer className="club-footer">
      <div className="club-wrap">
        <Brand site={site} />
        <nav aria-label="Footer">
          <Link to={site.home + '#programs'}>Programs</Link>
          <Link to={site.membership}>Membership</Link>
          <Link to={site.contact}>Contact</Link>
          <Link to={site.staff}>{site.staffLabel} <LogIn size={16} /></Link>
        </nav>
        <div>© {new Date().getFullYear()} {site.name}</div>
      </div>
    </footer>
  )
}

export function Website({ page = 'home' }) {
  const { user } = useAuth()
  const location = useLocation()
  const [data, setData] = useState(null)
  const prefix = user ? '/website' : ''
  const name = data?.settings?.name?.trim() || 'Our Gym'

  useEffect(() => {
    let alive = true
    fetchPublicSite().then(result => { if (alive) setData(result) })
      .catch(() => { if (alive) setData({ error: true }) })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!data?.settings) return
    const previous = document.title
    document.title = page === 'home' ? name : (page === 'membership' ? 'Membership' : 'Contact') + ' · ' + name
    return () => { document.title = previous }
  }, [data, name, page])

  useEffect(() => {
    if (!data?.settings) return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(location.hash.slice(1))
      if (target && location.hash) {
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      } else window.scrollTo(0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [location, data])

  if (!data) return <div role="status" className="club club-status"><Loader2 className="animate-spin" aria-label="Loading gym" /></div>
  if (!data.settings && data.error) return (
    <div className="club club-status">
      <p>We couldn’t load the gym details.</p>
      <button className="club-btn" onClick={() => window.location.reload()}>Try again</button>
      <Link to={user ? '/settings' : '/login'}>{user ? 'Back to Settings' : 'Staff login'}</Link>
    </div>
  )
  const settings = data.settings || {}
  const off = !data.settings || settings.is_website_enabled === false
  if (!user && off) return <Navigate to="/login" replace />

  const digits = settings.phone?.replace(/\D/g, '').replace(/^0+/, '') || ''
  const number = digits.length === 10 ? '91' + digits : digits
  const site = {
    ...data, settings, name, home: prefix || '/', membership: prefix + '/membership', contact: prefix + '/contact',
    staff: user ? '/dashboard' : '/login', staffLabel: user ? 'Dashboard' : 'Staff login',
    logo: settings.logo_path ? getGymAssetPublicUrl(settings.logo_path) : settings.logo_url,
    maps: settings.address && 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(settings.address),
    whatsapp: /^91[6-9]\d{9}$/.test(number) ? 'https://wa.me/' + number : null
  }
  return (
    <div className="club">
      {user && <div className="club-preview">
        Website preview{off && ' · Public website switched off'} <Link to="/settings">Back to Settings</Link>
      </div>}
      <Navigation site={site} page={page} hash={location.hash} />
      <main>
        {page === 'home' ? <ClubHome site={site} /> : <OtherPage key={page} site={site} page={page} search={location.search} />}
      </main>
      <Footer site={site} />
    </div>
  )
}
