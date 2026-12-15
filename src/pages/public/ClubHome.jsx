import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowDownRight, ArrowUpRight, Check, Dumbbell, Flame, MapPin, MessageCircle, Phone, Plus, UserRound, Users } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { asList, duration, PlanCards } from './Membership'
import desktop from './images/hero-bg.webp'
import mobile from './images/hero-bg-mobile.webp'
import personal from './images/personal.webp'
import strength from './images/strength.webp'
import conditioning from './images/conditioning.webp'
import functional from './images/functional.webp'

export const programs = [
  { title: 'Personal training', icon: UserRound, tag: 'Coaching', image: personal, text: 'Get help with form and build a routine around your goals.' },
  { title: 'Strength & power', icon: Dumbbell, tag: 'Strength', image: strength, text: 'Learn the main lifts and add weight at your own pace.' },
  { title: 'Fat loss & fitness', icon: Flame, tag: 'Conditioning', image: conditioning, text: 'Combine cardio and resistance work in a weekly routine.' },
  { title: 'Functional movement', icon: Activity, tag: 'Mobility', image: functional, text: 'Practise balance, control and movements you use every day.' }
]

function Hero({ site }) {
  const first = site.plans.reduce((low, plan) => !low || Number(plan.price) < Number(low.price) ? plan : low, null)
  return (
    <section className="club-hero">
      <picture>
        <source media="(max-width: 680px)" srcSet={mobile} />
        <img src={desktop} alt="" fetchpriority="high" />
      </picture>
      <div className="club-intro">
        <p className="club-kicker"><span>Welcome to</span>{site.name}</p>
        <h1><span>Train hard.</span> <span>Become</span> <em>Unstoppable.</em></h1>
        <p className="club-lead">Build strength, move better and find a routine that fits your life. Start with a visit or choose your membership today.</p>
        <div className="club-actions">
          <Link className="club-btn" to={site.membership}>Join now</Link>
          <Link className="club-btn club-outline" to={site.home + '#programs'}><ArrowDownRight size={19} /><span><span className="club-explore">Explore </span>programs</span></Link>
        </div>
        <div className="club-highlights">
          {first && <Link to={site.home + '#plans'}><strong>{formatCurrency(first.price)}</strong>Plans from</Link>}
          {first?.duration_days > 0 && <Link to={site.membership + '?plan=' + first.id + '#join'}>
            <strong>{duration(first.duration_days)}</strong>{first.name}
          </Link>}
          {site.trainers.length > 0 && <Link to={site.home + '#trainers'}><Users />{site.trainers.length === 1 ? 'Trainer' : 'Trainers'}</Link>}
          <Link to={site.contact}><MapPin />{site.maps ? 'Find us' : 'Contact'}</Link>
        </div>
      </div>
      {site.settings.phone && <div className="club-chat">
        {site.whatsapp && <a href={site.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp">
          <MessageCircle size={19} /><span>WhatsApp</span>
        </a>}
        <a href={'tel:' + site.settings.phone} aria-label="Call the gym"><Phone size={17} /></a>
      </div>}
    </section>
  )
}

function Trainer({ trainer }) {
  const [failed, setFailed] = useState(false)
  const tags = [...new Set([...asList(trainer.expertise), ...asList(trainer.certifications)])]
  return (
    <article className="club-trainer">
      {trainer.profile_photo && !failed
        ? <img loading="lazy" src={trainer.profile_photo} alt="" onError={() => setFailed(true)} />
        : <div className="club-initials" aria-hidden="true">{trainer.name?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</div>}
      <div>
        <h3>{trainer.name}</h3>
        <strong>{[trainer.specialization, trainer.experience_years > 0 && trainer.experience_years + '+ yrs'].filter(Boolean).join(' · ')}</strong>
        {(trainer.tagline || trainer.bio) && <p>{trainer.tagline || trainer.bio}</p>}
        {tags.length > 0 && <ul>{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>}
      </div>
    </article>
  )
}

function Questions({ site }) {
  const questions = [
    ['How do I join?', <>Choose a <Link to={site.membership}>membership</Link> and send your contact details. Our team will help you get started. You won’t be charged when you enquire.</>],
    ['Can I visit before joining?', <>Yes. <Link to={site.contact}>Contact the team</Link> to arrange a visit and see the gym.</>],
    ['What are the opening hours?', site.settings.opening_hours || <>Please <Link to={site.contact}>check with the gym</Link> for current hours before your visit.</>],
    ['Which program should I start with?', <>Tell us about your goals, experience and how often you want to train. <Link to={site.contact + '#join'}>Ask the team</Link> for help choosing a routine.</>]
  ]
  return (
    <section className="club-section club-wrap club-faq">
      <h2>Frequently asked <em>questions</em></h2>
      <div>{questions.map(([q, a]) => (
        <details name="gym-faq" key={q}>
          <summary>{q}<Plus size={21} /></summary>
          <p>{a}</p>
        </details>
      ))}</div>
    </section>
  )
}

export function ClubHome({ site }) {
  const benefits = [...new Set(site.plans.flatMap(plan => asList(plan.features)))].slice(0, 4)
  return (
    <>
      <Hero site={site} />
      <section className="club-section club-wrap club-split" id="about">
        <div>
          <span className="club-label">About the gym</span>
          <h2>Train at <em>{site.name}</em></h2>
          <p>What do you want to work on first? Bring your goals and your questions. Meet the team, explore the equipment and plan your first week of training.</p>
          {site.settings.address && <p className="club-address" id="visit"><MapPin size={20} />{site.settings.address}</p>}
          <Link className="club-btn club-outline" to={site.contact}>Plan a visit <ArrowUpRight size={18} /></Link>
        </div>
        <picture className="club-feature">
          <source media="(max-width: 680px)" srcSet={desktop} />
          <img loading="lazy" src={mobile} alt="" />
        </picture>
      </section>
      {benefits.length > 0 && <section className="club-section club-wrap">
        <div className="club-heading">
          <span className="club-label">Why {site.name}</span>
          <h2>Membership <em>benefits</em></h2>
          {site.plans.length > 1 && <p>Benefits vary by plan. Check what’s included before you choose.</p>}
        </div>
        <ul className="club-benefits">{benefits.map(item => <li key={item}><Check />{item}</li>)}</ul>
      </section>}
      <section className="club-section club-wrap" id="programs">
        <div className="club-heading">
          <span className="club-label">Training disciplines</span>
          <h2>Our <em>programs</em></h2>
          <p>Choose a goal to ask the team about availability and coaching.</p>
        </div>
        <div className="club-programs">
          {programs.map(({ title, icon: Icon, tag, image, text }) => (
            <Link key={title} className="club-program" to={site.contact + '?program=' + encodeURIComponent(title) + '#join'}>
              <img loading="lazy" src={image} alt="" />
              <span className="club-label"><Icon size={14} />{tag}</span>
              <div><h3>{title}</h3><p>{text}</p><strong>Enquire <ArrowUpRight size={17} /></strong></div>
            </Link>
          ))}
        </div>
      </section>
      {site.trainers.length > 0 && <section className="club-section club-wrap" id="trainers">
        <div className="club-heading"><h2>Meet {site.trainers.length === 1 ? 'your ' : 'our '}<em>{site.trainers.length === 1 ? 'trainer' : 'trainers'}</em></h2></div>
        <div className="club-grid">{site.trainers.map(t => <Trainer trainer={t} key={t.id} />)}</div>
      </section>}
      {site.plans.length > 0 && <section className="club-section club-wrap" id="memberships">
        <div className="club-heading"><h2>Membership <em>plans</em></h2></div>
        <PlanCards site={site} />
      </section>}
      <Questions site={site} />
      <section className="club-cta" id="join">
        <h2>Ready to transform?</h2>
        <Link to={site.membership} className="club-btn">Join now <ArrowUpRight size={19} /></Link>
      </section>
    </>
  )
}
