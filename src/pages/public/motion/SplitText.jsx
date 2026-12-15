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
export function SplitText({ text, className = '', delay = 0, highlightWord, highlightClass = '' }) {
  const shouldReduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getSnapshotReducedMotion,
    getServerSnapshotReducedMotion,
  )
  if (shouldReduceMotion) {
    return <span className={className}>{text}</span>
  }
  const words = text.split(' ')
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
        delayChildren: delay,
      },
    },
  }
  const charVariants = {
    hidden: { opacity: 0, y: 24, rotateX: -30 },
    visible: {
      opacity: 1,
      y: 0,
      rotateX: 0,
      transition: {
        duration: 0.6,
        ease: 'easeOut',
      },
    },
  }
  const cleanHighlight = highlightWord ? highlightWord.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : ''
  return (
    <motion.span
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={`inline-block ${className}`}
      aria-label={text}
      style={{ perspective: '1000px', color: '#F5F5F5' }}
    >
      {words.map((word, wIdx) => {
        const cleanWord = word.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
        const isHighlight = Boolean(cleanHighlight) && cleanWord === cleanHighlight
        return (
          <span
            key={wIdx}
            aria-hidden="true"
            className={`inline-block whitespace-nowrap ${isHighlight ? highlightClass : ''}`}
            style={{
              color: isHighlight ? '#B8FF2C' : '#F5F5F5',
            }}
          >
            {word.split('').map((char, cIdx) => (
              <motion.span key={cIdx} variants={charVariants} className="inline-block transform-gpu">
                {char}
              </motion.span>
            ))}
            {wIdx < words.length - 1 && <span className="inline-block">&nbsp;</span>}
          </span>
        )
      })}
    </motion.span>
  )
}
