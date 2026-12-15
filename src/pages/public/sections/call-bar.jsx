import { Phone, MessageCircle } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
import { Magnet } from '../motion/Magnet'
export function MobileCallBar({ site }) {
  const phone = site.settings.phone
  if (!phone) return null
  return (
    <aside
      aria-label="Quick Actions"
      className={
        'studio-call fixed bottom-6 right-5 sm:right-8 z-40 pointer-events-auto ' +
        (!site.whatsapp ? 'md:hidden' : '')
      }
    >
      <AnimatedContent duration={0.6} distance={20}>
        <Magnet strength={0.08}>
          <div
            className="flex items-center gap-1 p-2 rounded-full transition-all duration-300 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(184,255,44,0.15)] hover:-translate-y-0.5"
            style={{
              background: 'rgba(10, 12, 12, 0.88)',
              border: '1px solid rgba(184, 255, 44, 0.35)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            {/* WhatsApp Action Button (Visible on ALL devices) */}
            {site.whatsapp && (
              <a
                href={site.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Inquiry"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-full text-white hover:bg-white/10 transition-all duration-300 font-body text-xs font-bold uppercase tracking-wider group"
              >
                <div className="w-8 h-8 rounded-full bg-[#25D366]/20 border border-[#25D366]/40 flex items-center justify-center text-[#25D366] shrink-0 group-hover:scale-105 transition-transform">
                  <MessageCircle className="w-4 h-4 fill-[#25D366]" />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-extrabold text-white group-hover:text-[#25D366] transition-colors whitespace-nowrap">
                  WhatsApp
                </span>
              </a>
            )}

            {/* Divider Line (Mobile screens only, hidden on md+ desktop) */}
            <div className="md:hidden w-[1px] h-6 bg-white/15 mx-0.5" />

            {/* Call Now Action Button (Mobile screens only, hidden on md+ desktop) */}
            <a
              href={`tel:${phone}`}
              aria-label="Call the studio"
              className="flex md:hidden items-center gap-2 px-2.5 py-1.5 rounded-full text-white hover:bg-white/10 transition-all duration-300 font-body text-xs font-bold uppercase tracking-wider group"
            >
              <div className="w-8 h-8 rounded-full bg-[#B8FF2C]/20 border border-[#B8FF2C]/40 flex items-center justify-center text-[#B8FF2C] shrink-0 group-hover:scale-105 transition-transform relative">
                <span className="absolute inset-0 rounded-full bg-[#B8FF2C] animate-ping opacity-25 pointer-events-none" />
                <Phone className="w-4 h-4 fill-[#B8FF2C]" />
              </div>
              <span className="hidden sm:inline-block text-[11px] font-extrabold text-[#B8FF2C] whitespace-nowrap">
                Call Now
              </span>
            </a>
          </div>
        </Magnet>
      </AnimatedContent>
    </aside>
  )
}
