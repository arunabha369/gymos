import desktop from '../images/hero-bg.webp'
import mobile from '../images/hero-bg-mobile.webp'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { SplitText } from '../motion/SplitText'
import { CountUp } from '../motion/CountUp'
import { Magnet } from '../motion/Magnet'
import { EditorialHeader } from '../motion/EditorialHeader'
export function Hero({ siteSettings, stats, site, watch }) {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15, delayChildren: 0.25 },
    },
  }
  const itemVariants = {
    hidden: { opacity: 0, y: 28 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.75, ease: 'easeOut' },
    },
  }
  const statsContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.8 },
    },
  }
  const statsVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: 'easeOut' },
    },
  }
  return (
    <section className="studio-hero relative w-full overflow-hidden bg-[#090909]">
      <picture className="absolute inset-0 w-full h-full pointer-events-none">
        <source media="(max-width: 767px)" srcSet={mobile} />
        <img
          src={desktop}
          alt=""
          fetchpriority="high"
          className="object-cover object-bottom md:object-[82%_32%] lg:object-[86%_30%] w-full h-full"
        />
      </picture>
      {/* ── Left → Right Gradient Overlay for Text Readability ── */}
      <div
        className="absolute inset-0 pointer-events-none z-[1]"
        style={{
          background:
            'linear-gradient(to right, rgba(9, 9, 9, 0.96) 0%, rgba(9, 9, 9, 0.85) 32%, rgba(9, 9, 9, 0.5) 60%, rgba(9, 9, 9, 0.08) 85%, transparent 100%)',
        }}
      />

      {/* ── Bottom Section Blend Gradient ── */}
      <div
        className="absolute inset-0 pointer-events-none z-[1]"
        style={{
          background:
            'linear-gradient(to top, rgba(9, 9, 9, 0.95) 0%, rgba(9, 9, 9, 0.2) 15%, transparent 35%)',
        }}
      />

      {/* ── Neon Green Ambient Glow Element on Far Right ── */}
      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[350px] sm:w-[650px] h-[350px] sm:h-[650px] bg-[#B8FF2C] opacity-[0.05] blur-[160px] rounded-full pointer-events-none z-[1]" />

      {/* ── Main Content Container ── */}
      <div className="studio-lead relative z-10 flex items-center w-full min-h-[100svh]">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col justify-center w-full my-auto"
          style={{
            paddingLeft: 'clamp(24px, 6vw, 140px)',
            paddingRight: 'clamp(20px, 4vw, 60px)',
            paddingTop: 'clamp(100px, 12vh, 120px)',
            paddingBottom: 'var(--hero-bottom)',
            maxWidth: 'var(--hero-width)',
          }}
        >
          {/* Editorial Header Component */}
          <motion.div variants={itemVariants} className="mb-5 sm:mb-6">
            <EditorialHeader estText={siteSettings.address} titleText="ELITE PERFORMANCE CLUB" />
          </motion.div>

          {/* Hero Heading */}
          <motion.h1
            variants={itemVariants}
            className="font-display font-extrabold uppercase tracking-tight mb-5 sm:mb-6 leading-[0.93]"
            style={{
              fontSize: 'var(--hero-type)',
              color: '#F5F5F5',
              textShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
            }}
          >
            <SplitText
              text={siteSettings.hero_title || 'TRAIN HARD. BECOME UNSTOPPABLE.'}
              highlightWord="UNSTOPPABLE"
              highlightClass="text-[#B8FF2C] drop-shadow-[0_0_16px_rgba(184,255,44,0.15)]"
            />
          </motion.h1>

          {/* Hero Description */}
          <motion.p
            variants={itemVariants}
            className="font-body text-xs sm:text-base font-normal leading-[1.7] mb-6 sm:mb-8"
            style={{
              color: '#B8BEC8',
              maxWidth: '500px',
            }}
          >
            {siteSettings.hero_description}
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            variants={itemVariants}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-6 mb-8 sm:mb-10"
          >
            {/* Primary Button */}
            <Magnet strength={0.15}>
              <Link
                to={site.membership}
                className="h-[48px] sm:h-[52px] flex items-center justify-center rounded-full font-body text-xs md:text-sm uppercase font-extrabold tracking-wider transition-all duration-300 hover:bg-[#99da00] shadow-[0_0_24px_rgba(184,255,44,0.35)] hover:shadow-[0_0_36px_rgba(184,255,44,0.6)] cursor-pointer"
                style={{
                  background: '#B8FF2C',
                  color: '#0B0B0B',
                  paddingLeft: '36px',
                  paddingRight: '36px',
                }}
              >
                Join Now
              </Link>
            </Magnet>

            {/* Secondary Button */}
            <button
              type="button"
              onClick={watch}
              className="h-[48px] sm:h-[52px] flex items-center justify-center gap-2.5 rounded-full font-body text-xs md:text-sm uppercase font-bold tracking-wider transition-all duration-300 hover:bg-white/10 hover:border-white/30 cursor-pointer"
              style={{
                color: '#E5E7EB',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                paddingLeft: '32px',
                paddingRight: '32px',
              }}
            >
              <Play className="w-4 h-4 text-[#B8FF2C] fill-[#B8FF2C] flex-shrink-0" />
              <span>Watch Video</span>
            </button>
          </motion.div>

          {/* 4 Statistics Cards */}
          <motion.div
            variants={statsContainerVariants}
            className={
              'grid grid-cols-2 gap-3 sm:gap-4 w-full ' +
              (stats.length === 4 ? 'sm:grid-cols-4' : stats.length === 3 ? 'sm:grid-cols-3' : '')
            }
            style={{ maxWidth: '540px' }}
          >
            {stats.map((stat) => (
              <motion.div
                key={stat.label}
                variants={statsVariants}
                whileHover={{ y: -4, scale: 1.02 }}
                className="p-2.5 sm:py-4 sm:px-1 rounded-20px flex flex-col justify-center items-center text-center transition-all duration-300 group cursor-default shadow-lg"
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.10)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                }}
              >
                <div
                  className="font-display text-xl sm:text-[clamp(21px,2.35vw,30px)] font-extrabold leading-none mb-1 sm:mb-1.5 transition-colors group-hover:text-[#B8FF2C]"
                  style={{ color: '#F3F4F6' }}
                >
                  <CountUp to={stat.value} suffix={stat.suffix} prefix={stat.prefix} />
                </div>
                <div
                  className="font-body text-[9px] sm:text-xs font-bold uppercase tracking-wider leading-tight"
                  style={{ color: '#A1A6AE' }}
                >
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
