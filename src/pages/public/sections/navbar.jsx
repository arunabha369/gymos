import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, ArrowRight } from 'lucide-react'
import { Magnet } from '../motion/Magnet'
export function Navbar({ site }) {
  const navLinks = [
    { name: 'Home', href: site.home },
    { name: 'About', href: site.home + '#about' },
    { name: 'Programs', href: site.home + '#programs' },
    ...(site.trainers.length ? [{ name: 'Trainers', href: site.home + '#trainers' }] : []),
    { name: 'Membership', href: site.membership },
    { name: 'Contact', href: site.contact },
  ]
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [hoveredLink, setHoveredLink] = useState(null)
  const location = useLocation()
  const pathname = location.pathname + location.hash
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])
  const logoUrl = site.logo
  const brandName = site.name
  const renderBrandText = () => {
    const parts = brandName.split(' ')
    if (parts.length > 1) {
      return (
        <>
          <span className="text-[#B8FF2C]">{parts[0]}</span>
          <span className="text-white ml-1.5">{parts.slice(1).join(' ')}</span>
        </>
      )
    }
    return <span className="text-[#B8FF2C]">{brandName}</span>
  }
  return (
    <header
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setMobileMenuOpen(false)
          event.currentTarget.querySelector('button')?.focus()
        }
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMobileMenuOpen(false)
      }}
      className="fixed top-3 md:top-4 left-0 right-0 z-50 flex justify-center px-4 md:px-6 pointer-events-none"
    >
      <motion.nav
        aria-label="Main"
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: 'easeOut', delay: 0.1 }}
        className="w-full min-w-0 max-w-[1700px] pointer-events-auto relative"
      >
        {/* Floating Glassmorphic Navbar Container */}
        <div
          className="flex gap-2 justify-between items-center px-4 sm:px-6 md:px-8 transition-all duration-500 rounded-full"
          style={{
            height: '70px',
            background: scrolled ? 'rgba(9, 9, 9, 0.92)' : 'rgba(255, 255, 255, 0.07)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            boxShadow: scrolled ? '0 10px 40px rgba(0, 0, 0, 0.8)' : '0 8px 32px rgba(0, 0, 0, 0.4)',
          }}
        >
          {/* Brand Logo or Dynamic Name */}
          <Link
            to={site.home}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 hover:opacity-90 transition-opacity select-none py-1"
          >
            {logoUrl ? (
              <div className="relative h-12 sm:h-[54px] w-36 sm:w-48 md:w-52 flex items-center">
                <img
                  src={logoUrl}
                  alt={brandName}
                  className="h-full w-full object-contain object-left drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] scale-110 sm:scale-115 origin-left"
                />
              </div>
            ) : (
              <span
                className="font-display font-extrabold leading-tight italic tracking-tighter"
                style={{ fontSize: 'clamp(18px, 5.5vw, 22px)' }}
              >
                {renderBrandText()}
              </span>
            )}
          </Link>

          {/* Desktop Links */}
          <div className="hidden xl:flex items-center gap-1 2xl:gap-2 relative shrink-0 whitespace-nowrap">
            {navLinks.map((link) => {
              const isActive = pathname === link.href
              return (
                <Link
                  key={link.name}
                  to={link.href}
                  aria-current={isActive ? 'page' : void 0}
                  onMouseEnter={() => setHoveredLink(link.name)}
                  onMouseLeave={() => setHoveredLink(null)}
                  className="relative font-body text-xs uppercase tracking-widest px-3 2xl:px-4 py-2 rounded-full transition-colors duration-300 font-bold"
                  style={{
                    color: isActive ? '#B8FF2C' : hoveredLink === link.name ? '#D1D5DB' : '#A1A1AA',
                  }}
                >
                  {/* Background Hover Pill */}
                  {hoveredLink === link.name && (
                    <motion.span
                      layoutId="navHover"
                      className="absolute inset-0 rounded-full bg-white/5"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}

                  {/* Active Link Underline Indicator */}
                  {isActive && (
                    <motion.span
                      layoutId="navActive"
                      className="absolute bottom-1 left-4 right-4 h-[2px] bg-[#B8FF2C] rounded-full"
                      transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                    />
                  )}
                  <span className="relative z-10">{link.name}</span>
                </Link>
              )
            })}
          </div>

          {/* Desktop CTA & Mobile Toggle */}
          <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
            <Magnet strength={0.12}>
              <Link
                to={site.membership}
                className="hidden xl:flex items-center justify-center font-body text-xs font-extrabold uppercase tracking-wider rounded-full transition-all duration-300 hover:bg-[#99da00] shadow-[0_0_18px_rgba(184,255,44,0.3)] hover:shadow-[0_0_28px_rgba(184,255,44,0.6)] cursor-pointer"
                style={{
                  height: '42px',
                  paddingLeft: '24px',
                  paddingRight: '24px',
                  background: '#B8FF2C',
                  color: '#0B0B0B',
                }}
              >
                Join Now
              </Link>
            </Magnet>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="xl:hidden size-11 shrink-0 rounded-full flex items-center justify-center text-[#E5E7EB] hover:text-[#B8FF2C] hover:bg-white/10 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.97 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="max-h-[calc(100dvh-110px)] overflow-y-auto xl:hidden mt-3 flex flex-col gap-3 p-6 rounded-3xl"
              style={{
                background: 'rgba(18, 20, 20, 0.96)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                boxShadow: '0 16px 48px rgba(0, 0, 0, 0.6)',
              }}
            >
              {[...navLinks, { name: site.staffLabel, href: site.staff }].map((link) => (
                <Link
                  key={link.name}
                  to={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="font-display text-base uppercase tracking-wider text-[#A1A1AA] hover:text-[#B8FF2C] py-2.5 border-b border-white/5 flex items-center justify-between transition-colors"
                >
                  <span>{link.name}</span>
                  <ArrowRight className="w-4 h-4 text-[#B8FF2C]" />
                </Link>
              ))}
              <Link
                to={site.membership}
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 w-full text-center font-body text-sm font-extrabold uppercase tracking-wider text-[#0B0B0B] bg-[#B8FF2C] rounded-full py-3.5 transition-colors hover:bg-[#99da00] shadow-lg shadow-[#B8FF2C]/20 cursor-pointer"
              >
                Join Now
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </header>
  )
}
