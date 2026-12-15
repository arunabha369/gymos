import { BorderGlow } from './motion/BorderGlow'
import { AnimatedContent } from './motion/AnimatedContent'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, MessageCircle, Check, Loader2, Send } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { submitPublicEnquiry } from '@/services/publicSiteService'
import { formatCurrency } from '@/lib/utils'
import { Select } from '@/components/ui/select'

export function asList(value) {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return values
    .filter(Boolean)
    .map((item) => String(item).trim())
    .filter(Boolean)
}

export function duration(days) {
  return days ? days + (Number(days) === 1 ? ' day' : ' days') : ''
}

export function PlanCards({ site, selected, preview = false }) {
  return (
    <div id="plans" className="studio-plans">
      {site.plans.map((plan, i) => {
        const featured = selected ? selected.id === plan.id : site.plans.length === 1
        const enroll = site.membership + '?plan=' + encodeURIComponent(plan.id) + '#join'
        const wa =
          site.whatsapp &&
          site.whatsapp +
            '?text=' +
            encodeURIComponent(
              'Hello ' +
                site.name +
                ', I’m interested in ' +
                plan.name +
                ' (' +
                formatCurrency(plan.price) +
                ' for ' +
                duration(plan.duration_days) +
                '). Could you share the next steps?',
            )
        const Frame = featured ? BorderGlow : 'div'
        return (
          <AnimatedContent key={plan.id} delay={Math.min(i * 0.12, 0.5)}>
            <Frame className="h-full">
              <article
                className={
                  'studio-plan studio-surface h-full flex flex-col text-center ' +
                  (featured ? 'is-selected' : '')
                }
              >
                <h3 className="text-2xl font-bold mb-4">{plan.name}</h3>
                <div className="mb-8">
                  <span className="font-display text-4xl lg:text-5xl font-extrabold text-[#B8FF2C]">
                    {formatCurrency(plan.price)}
                  </span>
                  <span className="text-sm text-white/65"> / {duration(plan.duration_days)}</span>
                </div>
                {plan.description && <p className="text-sm text-white/70 mb-6">{plan.description}</p>}
                <ul className="space-y-3.5 mb-8 text-left">
                  {asList(plan.features).map((feature, index) => (
                    <li key={index} className="flex items-start gap-3 text-sm text-white/80">
                      <Check className="text-[#B8FF2C] mt-0.5" size={16} />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto grid gap-3">
                  {preview && wa ? (
                    <a className="club-btn" href={wa} target="_blank" rel="noreferrer">
                      <MessageCircle size={16} />
                      Enroll via WhatsApp
                    </a>
                  ) : (
                    <Link className="club-btn" to={enroll}>
                      Choose {plan.name} <ArrowUpRight size={16} />
                    </Link>
                  )}
                  {wa &&
                    (preview ? (
                      <Link className="studio-link justify-center py-3" to={enroll}>
                        Choose {plan.name} <ArrowUpRight size={16} />
                      </Link>
                    ) : (
                      <a className="studio-link justify-center py-3" href={wa} target="_blank" rel="noreferrer">
                        <MessageCircle size={16} />
                        Enroll via WhatsApp
                      </a>
                    ))}
                </div>
              </article>
            </Frame>
          </AnimatedContent>
        )
      })}
    </div>
  )
}

export function PlanComparison({ plans }) {
  const rows = [...new Set(plans.flatMap((plan) => asList(plan.features)))]
  const useMatrix = plans.length <= 6
  return (
    <div className="mt-20">
      <h2 className="text-center text-2xl sm:text-3xl font-extrabold mb-8">Compare memberships</h2>
      <ul className={`divide-y divide-white/10 rounded-20px border border-white/10 [overflow-wrap:anywhere] ${useMatrix ? 'lg:hidden' : ''}`}>
        {plans.map(plan => {
          const features = asList(plan.features)
          return (
            <li key={plan.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-bold">
                <span>{plan.name}</span>
                <span className="text-[#B8FF2C] tabular-nums">{formatCurrency(plan.price)}</span>
              </div>
              <p className="mt-1 text-sm text-white/75">{duration(plan.duration_days)}</p>
              {features.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer py-2 font-semibold">What's included</summary>
                  <ul className="list-disc pl-5 space-y-1 text-white/80">
                    {features.map(feature => <li key={feature}>{feature}</li>)}
                  </ul>
                </details>
              )}
            </li>
          )
        })}
      </ul>
      {useMatrix && <div className="hidden lg:block rounded-20px border border-white/10">
        <table aria-label="Plan comparison" className="studio-table w-full table-fixed text-center">
          <thead>
            <tr>
              <th scope="col">Plan</th>
              {plans.map((p) => (
                <th scope="col" key={p.id}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Duration</th>
              {plans.map((p) => (
                <td key={p.id}>{duration(p.duration_days)}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Price</th>
              {plans.map((p) => (
                <td key={p.id}>{formatCurrency(p.price)}</td>
              ))}
            </tr>
            {rows.map((feature) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                {plans.map((p) => (
                  <td key={p.id}>
                    {asList(p.features).includes(feature) ? (
                      <Check className="text-[#B8FF2C] mx-auto" aria-label="Included" />
                    ) : (
                      <span aria-label="Not listed">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </div>
  )
}

const errors = {
  PHONE_INVALID: 'Please enter a valid phone number with the area or country code if needed.',
  NAME_INVALID: 'Please enter your name.',
  EMAIL_INVALID: 'Please enter a valid email address.',
  WEBSITE_DISABLED: 'Enquiries are closed right now.',
  RATE_LIMITED: 'We already have your enquiry. Please try again later.',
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
    setStatus((previous) => (previous === 'sent' ? 'idle' : previous))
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
      await submitPublicEnquiry({
        ...fields,
        name: fields.name.trim(),
        phone: fields.phone.trim(),
        planId: plan,
        contactMethod: method,
      })
      setStatus('sent')
    } catch (err) {
      setError(
        errors[err.message] || 'We couldn’t send your enquiry. Please try again or contact the gym directly.',
      )
      setStatus('idle')
    }
  }

  if (status === 'sent')
    return (
      <div className="studio-surface club-form club-thanks" id="join" ref={result} tabIndex={-1} role="status">
        <Check size={36} />
        <h2>Enquiry sent</h2>
        <p>Thank you. The gym team will follow up with you.</p>
        <button className="club-btn club-outline" onClick={() => setStatus('idle')}>
          New enquiry
        </button>
      </div>
    )

  return (
    <form className="studio-surface club-form" id="join" onSubmit={submit}>
      <h2>Send us a message</h2>
      {error && (
        <p className="club-error" ref={result} tabIndex={-1} role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={sending}>
        <label>
          Your name
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
        <label>
          Phone number
          <input name="phone" type="tel" autoComplete="tel" required maxLength={24} />
        </label>
        <label>
          Best way to reach you
          <select value={method} onChange={(event) => setMethod(event.target.value)}>
            <option value="phone">Phone call</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </label>
        <label>
          Email{method !== 'email' && ' (optional)'}
          <input name="email" type="email" autoComplete="email" required={method === 'email'} maxLength={254} />
        </label>
        {plans.length > 0 && (
          <label className="club-wide">
            Membership plan
            <Select wrapValue className="club-plan-choice" value={plan} onChange={(event) => setPlan(event.target.value)}>
              <option value="">Not sure yet</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatCurrency(p.price)} · {duration(p.duration_days)}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="club-wide">
          Message (optional)
          <textarea
            name="message"
            rows={3}
            maxLength={2000}
            placeholder="What would you like to know?"
            defaultValue={topic ? 'I’m interested in ' + topic + '. Could you tell me more?' : ''}
          />
        </label>
        <button className="club-btn club-wide" type="submit">
          {sending ? (
            <>
              <Loader2 className="animate-spin" />
              Sending…
            </>
          ) : (
            <>
              Send enquiry <Send size={17} />
            </>
          )}
        </button>
      </fieldset>
    </form>
  )
}
