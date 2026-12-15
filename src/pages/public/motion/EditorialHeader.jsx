import { motion } from 'framer-motion'
import { useSyncExternalStore } from 'react'
function subscribeReducedMotion(callback) {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  mediaQuery.addEventListener('change', callback)
  return () => mediaQuery.removeEventListener('change', callback)
}
function getSnapshotReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
function getServerSnapshotReducedMotion() {
  return false
}
export function EditorialHeader({
  estText = 'KOLKATA',
  titleText = 'ELITE PERFORMANCE CLUB',
  className = '',
}) {
  const shouldReduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getSnapshotReducedMotion,
    getServerSnapshotReducedMotion,
  )
  if (shouldReduceMotion) {
    return (
      <div className={`inline-flex flex-col gap-1.5 ${className}`}>
        <div className="w-[80px] h-[1px] bg-[#B8FF2C]/35" />
        <span className="font-body text-[11px] font-medium tracking-[0.35em] text-[#8B949E] uppercase">
          {estText}
        </span>
        <span className="font-body text-[15px] font-bold tracking-[0.18em] text-[#B8FF2C] uppercase">
          {titleText}
        </span>
        <div className="w-[80px] h-[1px] bg-[#B8FF2C]/35" />
      </div>
    )
  }
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.12,
        delayChildren: 0.1,
      },
    },
  }
  const lineVariants = {
    hidden: { scaleX: 0, opacity: 0 },
    visible: {
      scaleX: 1,
      opacity: 1,
      transition: { duration: 0.6, ease: 'easeOut' },
    },
  }
  const textVariants = {
    hidden: { opacity: 0, y: 10, filter: 'blur(4px)' },
    visible: {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: { duration: 0.55, ease: 'easeOut' },
    },
  }
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={`inline-flex flex-col gap-1.5 ${className}`}
    >
      {/* Top Divider Line */}
      <motion.div
        variants={lineVariants}
        className="w-[80px] h-[1px] origin-left"
        style={{ background: 'rgba(184, 255, 44, 0.35)' }}
      />

      {/* EST. 2012 */}
      <motion.span
        variants={textVariants}
        className="font-body text-[11px] font-medium uppercase leading-tight"
        style={{
          letterSpacing: '0.35em',
          color: '#8B949E',
        }}
      >
        {estText}
      </motion.span>

      {/* ELITE PERFORMANCE CLUB */}
      <motion.span
        variants={textVariants}
        className="font-body text-[15px] font-bold uppercase leading-tight"
        style={{
          letterSpacing: '0.18em',
          color: '#B8FF2C',
        }}
      >
        {titleText}
      </motion.span>

      {/* Bottom Divider Line */}
      <motion.div
        variants={lineVariants}
        className="w-[80px] h-[1px] origin-left"
        style={{ background: 'rgba(184, 255, 44, 0.35)' }}
      />
    </motion.div>
  )
}
