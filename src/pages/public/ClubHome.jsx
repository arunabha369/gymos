import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import { asList, PlanCards } from './Membership'
import { highlights } from './studio'
import { Hero } from './sections/hero'
import { About } from './sections/about'
import { WhyChooseUs } from './sections/why-choose-us'
import { Programs } from './sections/programs'
import { Trainers } from './sections/trainers'
import { Testimonials } from './sections/testimonials'
import { FAQ } from './sections/faq'
import { CtaBanner } from './sections/cta-banner'
import personal from './images/personal.webp'
import strength from './images/strength.webp'
import conditioning from './images/conditioning.webp'
import functional from './images/functional.webp'
import intro from './images/studio-intro.mp4'

export const programs = [
  {
    name: 'Personal Training',
    category: 'Premium',
    image_url: personal,
    description: 'One-on-one guidance on technique, progression and building a routine that fits your goals.',
  },
  {
    name: 'Strength & Power',
    category: 'Core',
    image_url: strength,
    description: 'Build a stronger foundation with compound lifts, controlled reps and progressive overload.',
  },
  {
    name: 'Shred & Fat Loss',
    category: 'Focus',
    image_url: conditioning,
    description: 'Combine resistance training and cardio in a conditioning routine you can stick with.',
  },
  {
    name: 'Functional Movement',
    category: 'Agility',
    image_url: functional,
    description: 'Train balance, mobility and coordination for the movements you use every day.',
  },
]

function StudioFilm({ close }) {
  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="studio-film"
      aria-label="Fitness Studio program overview"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="relative">
        <video
          aria-label="An overview of our four training programs, without audio"
          src={intro}
          controls
          autoPlay
          muted
          playsInline
          className="w-full"
        />
        <button
          autoFocus
          type="button"
          onClick={close}
          aria-label="Close video"
          className="absolute top-2 right-2 bg-black/80 text-white rounded-full p-3"
        >
          <X size={20} />
        </button>
      </div>
    </dialog>
  )
}

export function ClubHome({ site }) {
  const [show, setShow] = useState(false)
  const address = site.settings.address || 'Kolkata'
  const settings = {
    gym_name: site.name,
    address,
    hero_description:
      'Experience a luxury fitness journey crafted for peak physical performance. Discover a new way to train in ' +
      address +
      ' with ' +
      site.name +
      '.',
    about_description:
      'At ' +
      site.name +
      ', every session starts with a goal. You might be learning your first lift, getting back into a routine or working towards a new personal best.',
    about_extra:
      'Visit us in ' +
      address +
      ' to explore the training floor, meet the team and find a membership that fits your schedule.',
  }
  const faqs = [
    {
      question: 'How do I join ' + site.name + '?',
      answer:
        'Choose a membership and send your details. The team will contact you to arrange your start date. No payment is taken when you enquire.',
    },
    {
      question: 'Can I visit before joining?',
      answer: 'Contact our ' + address + ' team to arrange a visit and explore the gym.',
    },
    {
      question: 'What are the opening hours?',
      answer:
        site.settings.opening_hours ||
        'Please contact the front desk for current opening hours and holiday schedules.',
    },
    {
      question: 'Do you offer personal training?',
      answer: 'Select Personal Training under Programs to ask about coaching availability, times and fees.',
    },
    {
      question: 'Which membership is right for me?',
      answer:
        'Compare the prices and durations on the Membership page. Choose “Not sure yet” on the enquiry form for help choosing a plan.',
    },
  ]
  const reviews = site.settings.branding_config?.testimonials
  const stories = Array.isArray(reviews)
    ? reviews.filter((review) => typeof review?.quote === 'string' && typeof review.member_name === 'string')
    : []
  const trainers = site.trainers.map((t) => ({
    ...t,
    expertise: asList(t.expertise),
    certifications: asList(t.certifications),
  }))
  return (
    <>
      <Hero
        siteSettings={settings}
        stats={highlights(site, programs.length)}
        site={site}
        watch={() => setShow(true)}
      />
      {show && <StudioFilm close={() => setShow(false)} />}
      <About siteSettings={settings} />
      <WhyChooseUs name={site.name} />
      <Programs programs={programs} contact={site.contact} />
      {trainers.length > 0 && <Trainers trainers={trainers} />}
      {stories.length > 0 && <Testimonials testimonials={stories} />}
      {!!site.plans.length && (
        <section id="membership" className="py-24 md:py-32 bg-[#121414] px-4 md:px-8">
          <div className="max-w-7xl mx-auto text-center">
            <div className="studio-label">Choose your plan</div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mt-5">
              Membership Plans (INR)
            </h2>
            <div className="w-16 h-1 bg-[#B8FF2C] mx-auto rounded-full my-5" />
            <p className="text-white/70 mb-14">
              Explore membership options and talk to our team before joining.
            </p>
            <PlanCards site={site} preview />
            <Link className="studio-link mt-10" to={site.membership}>
              View all plans <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}
      <FAQ faqs={faqs} />
      <CtaBanner site={site} />
    </>
  )
}
