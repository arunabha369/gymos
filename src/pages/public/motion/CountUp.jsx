import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useInView } from 'framer-motion'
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
export function CountUp({ to, from = 0, duration = 1.8, suffix = '', prefix = '', className = '' }) {
  const [count, setCount] = useState(from)
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-50px' })
  const shouldReduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getSnapshotReducedMotion,
    getServerSnapshotReducedMotion,
  )
  useEffect(() => {
    if (!isInView) return
    if (shouldReduceMotion) {
      setCount(to)
      return
    }
    let frame
    let startTime = null
    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / (duration * 1e3), 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)
      const currentCount = Math.floor(from + (to - from) * easedProgress)
      setCount(currentCount)
      if (progress < 1) {
        frame = requestAnimationFrame(animate)
      } else {
        setCount(to)
      }
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [isInView, from, to, duration, shouldReduceMotion])
  return (
    <span ref={ref} className={className}>
      {prefix}
      {count}
      {suffix}
    </span>
  )
}
