import { useRef, useSyncExternalStore } from 'react'
import { motion, useSpring } from 'framer-motion'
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
export function Magnet({ children, className = '', strength = 0.18 }) {
  const ref = useRef(null)
  const shouldReduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getSnapshotReducedMotion,
    getServerSnapshotReducedMotion,
  )
  const springConfig = { damping: 18, stiffness: 200, mass: 0.5 }
  const x = useSpring(0, springConfig)
  const y = useSpring(0, springConfig)
  const handleMouseMove = (e) => {
    if (shouldReduceMotion || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const distanceX = (e.clientX - centerX) * strength
    const distanceY = (e.clientY - centerY) * strength
    const maxShift = 12
    const clampedX = Math.max(-maxShift, Math.min(maxShift, distanceX))
    const clampedY = Math.max(-maxShift, Math.min(maxShift, distanceY))
    x.set(clampedX)
    y.set(clampedY)
  }
  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }
  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>
  }
  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x, y }}
      className={`inline-block transform-gpu ${className}`}
    >
      {children}
    </motion.div>
  )
}
