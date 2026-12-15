export function BorderGlow({ children, className = '', glowColor = '#B8FF2C' }) {
  return (
    <div
      className={`relative rounded-20px transition-all duration-300 ${className}`}
      style={{
        boxShadow: `0 0 25px ${glowColor}25, inset 0 0 15px ${glowColor}10`,
      }}
    >
      {children}
    </div>
  )
}
