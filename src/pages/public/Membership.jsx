import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Loader2, Send } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { submitPublicEnquiry } from '@/services/publicSiteService'
import { formatCurrency } from '@/lib/utils'

export function asList(value) {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return values.filter(Boolean).map(item => String(item).trim()).filter(Boolean)
}

export function duration(days) {
  return days ? days + (Number(days) === 1 ? ' day' : ' days') : ''
}

export function PlanCards({ site, selected }) {
  if (!site.plans.length) return null
  return (
    <div className="club-grid club-plans" id="plans">
      {site.plans.map(plan => (
        <article key={plan.id} className={'club-plan' + (plan.id === selected?.id ? ' is-selected' : '')}>
          <div>
            <h3>{plan.name}</h3>
            <p className="club-price">{formatCurrency(plan.price)} <small>{duration(plan.duration_days)}</small></p>
            {plan.description && <p>{plan.description}</p>}
          </div>
          <ul>
            {asList(plan.features).map((feature, index) => <li key={index}><Check size={17} />{feature}</li>)}
          </ul>
          <Link className="club-btn" to={site.membership + '?plan=' + encodeURIComponent(plan.id) + '#join'}>
            Choose {plan.name} <ArrowUpRight size={18} />
          </Link>
        </article>
      ))}
    </div>
  )
}

const errors = {
  PHONE_INVALID: 'Please enter a valid phone number with the area or country code if needed.',
  NAME_INVALID: 'Please enter your name.',
  EMAIL_INVALID: 'Please enter a valid email address.',
  WEBSITE_DISABLED: 'Enquiries are closed right now.',
  RATE_LIMITED: 'We already have your enquiry. Please try again later.'
}

export function EnquiryForm({ plans, selected, topic }) {
  const { key } = useLocation()
  const [plan, setPlan] = useState(selected?.id || '')
  const [method, setMethod] = useState('phone')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const sending = status === 'sending'
  const result = useRef(null)
  useEffect(() => {
    setPlan(selected?.id || '')
    setStatus(previous => previous === 'sent' ? 'idle' : previous)
  }, [selected, key])
  useEffect(() => {
    if (status === 'sent' || error) result.current?.focus()
  }, [status, error])

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (!fields.name.trim() || !fields.phone.trim()) {
      setError('Please enter your name and phone number.')
      return
    }
    setError('')
    setStatus('sending')
    try {
      await submitPublicEnquiry({ ...fields, name: fields.name.trim(), phone: fields.phone.trim(), planId: plan, contactMethod: method })
      setStatus('sent')
    } catch (err) {
      setError(errors[err.message] || 'We couldn’t send your enquiry. Please try again or contact the gym directly.')
      setStatus('idle')
    }
  }

  if (status === 'sent') return (
    <div className="club-form club-thanks" id="join" ref={result} tabIndex={-1} role="status">
      <Check size={36} /><h2>Enquiry sent</h2>
      <p>Thank you. The gym team will follow up with you.</p>
      <button className="club-btn club-outline" onClick={() => setStatus('idle')}>New enquiry</button>
    </div>
  )

  return (
    <form className="club-form" id="join" onSubmit={submit}>
      <h2>Send an <em>enquiry</em></h2>
      {error && <p className="club-error" ref={result} tabIndex={-1} role="alert">{error}</p>}
      <fieldset disabled={sending}>
        <label>Your name<input name="name" autoComplete="name" required maxLength={120} /></label>
        <label>Phone number<input name="phone" type="tel" autoComplete="tel" required maxLength={24} /></label>
        <label>Best way to reach you
          <select value={method} onChange={event => setMethod(event.target.value)}>
            <option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option>
          </select>
        </label>
        <label>Email{method !== 'email' && ' (optional)'}
          <input name="email" type="email" autoComplete="email" required={method === 'email'} maxLength={254} />
        </label>
        {plans.length > 0 && <label className="club-wide">Membership plan
          <select value={plan} onChange={event => setPlan(event.target.value)}>
            <option value="">Not sure yet</option>
            {plans.map(p => <option key={p.id} value={p.id}>{p.name} · {formatCurrency(p.price)} · {duration(p.duration_days)}</option>)}
          </select>
        </label>}
        <label className="club-wide">Message (optional)
          <textarea name="message" rows={3} maxLength={2000} placeholder="What would you like to know?"
            defaultValue={topic ? 'I’m interested in ' + topic + '. Could you tell me more?' : ''} />
        </label>
        <button className="club-btn club-wide" type="submit">
          {sending ? <><Loader2 className="animate-spin" />Sending…</> : <>Send enquiry <Send size={17} /></>}
        </button>
      </fieldset>
    </form>
  )
}
