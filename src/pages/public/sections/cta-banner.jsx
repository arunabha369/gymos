import { Link } from 'react-router-dom'
import { ArrowRight, Flame } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
import { Magnet } from '../motion/Magnet'
export function CtaBanner({ site }) {
  return (
    <section className="py-16 md:py-24 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <AnimatedContent duration={0.65} distance={30}>
        <div className="bg-[#B8FF2C] text-[#131f00] px-5 py-9 sm:p-12 lg:p-16 rounded-20px relative overflow-hidden shadow-[0_0_50px_rgba(184,255,44,0.3)]">
          {/* Ambient Dark Gradient Pattern */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/10 pointer-events-none" />
          <div className="absolute right-0 top-0 w-[350px] h-[350px] bg-black/10 blur-[80px] rounded-full pointer-events-none" />

          <div className="max-w-3xl mx-auto text-center relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/20 text-[#131f00] font-body text-xs font-extrabold uppercase tracking-widest mx-auto">
              <Flame className="w-4 h-4 fill-[#131f00]" />
              <span>Start Your Journey Today</span>
            </div>

            <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-[#131f00]">
              Ready To Transform?
            </h2>

            <p className="font-body text-base sm:text-lg text-[#131f00]/90 max-w-2xl mx-auto font-medium leading-relaxed">
              Join {site.name} in {site.settings.address}. Choose your membership or come and meet the team.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              {/* Primary CTA wrapped in React Bits Magnet */}
              <Magnet strength={0.15}>
                <Link
                  to={site.membership}
                  className="bg-[#090909] text-white px-8 py-4 rounded-20px font-body text-xs sm:text-sm font-extrabold uppercase tracking-wider hover:bg-black transition-all duration-300 shadow-2xl block"
                >
                  Claim Membership
                </Link>
              </Magnet>

              <Link
                to={site.contact}
                className="border-2 border-[#131f00] text-[#131f00] px-8 py-4 rounded-20px font-body text-xs sm:text-sm font-extrabold uppercase tracking-wider hover:bg-[#131f00]/10 transition-all duration-300 flex items-center justify-center gap-2"
              >
                <span>Plan a visit</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </AnimatedContent>
    </section>
  )
}
