import studio from '../images/studio.webp'
import { Dumbbell, Target } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
import { SplitText } from '../motion/SplitText'
import { SpotlightCard } from '../motion/SpotlightCard'
export function About({ siteSettings }) {
  return (
    <section id="about" className="py-24 md:py-32 bg-[#0c0f0f] relative overflow-hidden">
      {/* Subtle Ambient Green Radial Glow */}
      <div className="absolute top-1/2 left-0 -translate-y-1/2 w-[550px] max-w-full h-[550px] bg-[#B8FF2C]/5 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 relative z-10">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-16 items-center">
          {/* Left Column - Text Content */}
          <div className="w-full lg:w-1/2 space-y-6">
            {/* Kicker Accent Badge */}
            <AnimatedContent duration={0.6} distance={25}>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-[1.5px] bg-[#B8FF2C]" />
                  <span className="font-body text-xs font-bold text-[#B8FF2C] uppercase tracking-[0.25em]">
                    ABOUT {siteSettings.gym_name.toUpperCase()}
                  </span>
                  <div className="w-6 h-[1.5px] bg-[#B8FF2C]" />
                </div>
              </div>
            </AnimatedContent>

            {/* Editorial Stacked Headline */}
            <AnimatedContent delay={0.1} duration={0.65} distance={25}>
              <div className="space-y-3">
                <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#F5F5F5] uppercase tracking-tight leading-[0.95]">
                  <SplitText
                    text={siteSettings.about_title || 'REDEFINING INDIAN FITNESS'}
                    highlightWord="INDIAN"
                    highlightClass="text-[#B8FF2C] drop-shadow-[0_0_18px_rgba(184,255,44,0.2)]"
                  />
                </h2>
                <div className="w-16 h-[3px] bg-[#B8FF2C] rounded-full mt-3" />
              </div>
            </AnimatedContent>

            {/* Paragraphs */}
            <AnimatedContent delay={0.2} duration={0.6} distance={25}>
              <div className="space-y-4 max-w-[560px] font-body text-sm sm:text-base text-[#B8BEC8] leading-[1.8] font-normal">
                <p>{siteSettings.about_description}</p>
                <p>{siteSettings.about_extra}</p>
              </div>
            </AnimatedContent>

            {/* Bottom Feature Cards */}
            <AnimatedContent delay={0.3} duration={0.6} distance={25}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-white/10">
                {/* Feature Card 1 */}
                <SpotlightCard
                  spotlightColor="rgba(184, 255, 44, 0.08)"
                  className="bg-white/5 backdrop-blur-md border border-white/10 p-4 rounded-20px hover:border-[#B8FF2C]/30 transition-all duration-300 group"
                >
                  <div className="flex items-center gap-4 relative z-10">
                    <div className="w-12 h-12 rounded-full bg-[#1e2222] border border-[#B8FF2C]/30 flex items-center justify-center text-[#B8FF2C] shrink-0 group-hover:scale-105 transition-transform">
                      <Dumbbell className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#B8FF2C] uppercase tracking-wider">
                        STRENGTH
                      </h3>
                      <p className="font-body text-xs text-[#9CA3AF] mt-0.5 leading-tight">
                        Learn the lifts and build a steady routine.
                      </p>
                    </div>
                  </div>
                </SpotlightCard>

                {/* Feature Card 2 */}
                <SpotlightCard
                  spotlightColor="rgba(184, 255, 44, 0.08)"
                  className="bg-white/5 backdrop-blur-md border border-white/10 p-4 rounded-20px hover:border-[#B8FF2C]/30 transition-all duration-300 group"
                >
                  <div className="flex items-center gap-4 relative z-10">
                    <div className="w-12 h-12 rounded-full bg-[#1e2222] border border-[#B8FF2C]/30 flex items-center justify-center font-display text-xs font-bold text-[#B8FF2C] shrink-0 group-hover:scale-105 transition-transform">
                      <Target size={22} />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#B8FF2C] uppercase tracking-wider">
                        LOCAL TEAM
                      </h3>
                      <p className="font-body text-xs text-[#9CA3AF] mt-0.5 leading-tight">
                        Plan a visit with the team in {siteSettings.address}.
                      </p>
                    </div>
                  </div>
                </SpotlightCard>
              </div>
            </AnimatedContent>
          </div>

          {/* Right Column - Image Card */}
          <div className="w-full lg:w-1/2">
            <AnimatedContent delay={0.2} duration={0.7} distance={30}>
              <div className="relative rounded-20px overflow-hidden shadow-2xl border border-white/10 bg-white/5 backdrop-blur-md hover:border-[#B8FF2C]/35 hover:shadow-[0_16px_50px_rgba(184,255,44,0.15)] transition-all duration-500 group hover:scale-[1.02]">
                {/* Main Facility Image */}
                <div className="relative h-[380px] sm:h-[480px] w-full">
                  <img
                    loading="lazy"
                    src={studio}
                    alt=""
                    className="absolute inset-0 w-full h-full studio-floor object-cover object-right opacity-90 group-hover:scale-[1.03] transition-transform duration-700 rounded-20px"
                  />
                </div>

                {/* Dark Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent pointer-events-none rounded-20px" />

                {/* Bottom Floating Glass Box with Target Icon */}
                <div className="absolute bottom-6 left-6 right-6 p-4 rounded-20px bg-black/65 backdrop-blur-md border border-white/15 flex items-center gap-4 shadow-xl">
                  <div className="w-10 h-10 rounded-xl bg-[#B8FF2C]/10 border border-[#B8FF2C]/30 flex items-center justify-center text-[#B8FF2C] shrink-0">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                      DESIGNED FOR FLOW &amp; FOCUS
                    </h4>
                    <p className="font-body text-xs text-[#B8FF2C] mt-0.5 font-medium">
                      {siteSettings.gym_name} • {siteSettings.address}
                    </p>
                  </div>
                </div>
              </div>
            </AnimatedContent>
          </div>
        </div>
      </div>
    </section>
  )
}
