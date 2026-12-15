import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
export function AnimatedContent({
  children,
  className = '',
  delay = 0,
  duration = 0.6,
  distance = 30,
  direction = 'up',
  viewportMargin = '-40px',
}) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: viewportMargin })
  const getInitialOffset = () => {
    switch (direction) {
      case 'up':
        return { y: distance, x: 0 }
      case 'down':
        return { y: -distance, x: 0 }
      case 'left':
        return { x: distance, y: 0 }
      case 'right':
        return { x: -distance, y: 0 }
      default:
        return { y: distance, x: 0 }
    }
  }
  const initial = { opacity: 0, ...getInitialOffset() }
  return (
    <motion.div
      ref={ref}
      initial={initial}
      animate={isInView ? { opacity: 1, x: 0, y: 0 } : initial}
      transition={{
        duration,
        delay,
        ease: 'easeOut',
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
