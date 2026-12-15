import { Brain, Dumbbell, Activity, ShieldCheck } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
import { SplitText } from '../motion/SplitText'
import { SpotlightCard } from '../motion/SpotlightCard'
const features = [
  {
    icon: Brain,
    title: 'Personal training',
    description: 'Ask a trainer to help you choose exercises and work on your technique.',
  },
  {
    icon: Dumbbell,
    title: 'Strength training',
    description: 'Start with the basic lifts. Build confidence with each set and add weight when you’re ready.',
  },
  {
    icon: Activity,
    title: 'Movement & fitness',
    description: 'Pair strength sessions with conditioning and mobility work that suits your routine.',
  },
  {
    icon: ShieldCheck,
    title: 'Clear pricing',
    description: 'See the price, duration and inclusions for each membership before you join.',
  },
]
export function WhyChooseUs({ name }) {
  return (
    <section className="py-16 md:py-20 lg:py-20 lg:min-h-screen  lg:flex lg:flex-col lg:justify-center bg-[#090909] relative overflow-hidden">
      {/* Subtle Radial Neon-Green Ambient Glow */}
      <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[650px] max-w-full h-[320px] bg-[#B8FF2C]/5 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 w-full relative z-10 my-auto">
        {/* Section Header */}
        <AnimatedContent duration={0.6} distance={25}>
          <div className="text-center mb-8 lg:mb-10 space-y-3 lg:space-y-3.5">
            {/* Minimal Editorial Badge */}
            <div className="inline-block px-3.5 py-1 rounded-full border border-[#B8FF2C]/30 bg-black/40 text-[#B8FF2C] font-body text-[11px] font-bold uppercase tracking-[0.2em] shadow-md">
              WHY {name}
            </div>

            {/* Headline with "FITCORE" Highlighted in Neon Green */}
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F5F5F5] uppercase tracking-tight leading-none">
              <SplitText
                text={'THE ' + name.toUpperCase() + ' ADVANTAGE'}
                highlightWord={name.split(' ')[0]}
                highlightClass="text-[#B8FF2C] drop-shadow-[0_0_20px_rgba(184,255,44,0.25)]"
              />
            </h2>

            {/* Accent Divider Bar */}
            <div className="w-14 h-1 bg-[#B8FF2C] mx-auto rounded-full mt-3 mb-3" />

            {/* Supporting Subtitle */}
            <p className="font-body text-xs sm:text-sm md:text-base text-[#B8BEC8] font-normal leading-relaxed max-w-[580px] mx-auto">
              We combine science, innovation, and personalized care to deliver an unmatched fitness experience.
            </p>
          </div>
        </AnimatedContent>

        {/* Feature Cards Grid (4 Glassmorphic Spotlight Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
          {features.map((feature, idx) => {
            const Icon = feature.icon
            return (
              <AnimatedContent key={idx} delay={idx * 0.08} duration={0.55} distance={25}>
                <SpotlightCard
                  spotlightColor="rgba(184, 255, 44, 0.07)"
                  className="relative rounded-[20px] lg:rounded-[24px] overflow-hidden p-6 lg:p-7 flex flex-col items-center text-center bg-gradient-to-b from-white/5 to-white/[0.02] backdrop-blur-md border border-white/10 hover:border-[#B8FF2C]/40 transition-all duration-400 group cursor-default shadow-xl hover:-translate-y-1.5 hover:shadow-[0_16px_40px_rgba(184,255,44,0.12)] min-h-[300px] lg:min-h-[330px] justify-between"
                >
                  <div className="flex flex-col items-center text-center w-full relative z-10">
                    {/* Glowing Circular Glass Container for Icon */}
                    <div className="w-14 h-14 rounded-full bg-[#1c2018] border border-[#B8FF2C]/35 flex items-center justify-center text-[#B8FF2C] shadow-[0_0_20px_rgba(184,255,44,0.2)] mb-5 group-hover:scale-110 transition-transform duration-300">
                      <Icon className="w-6 h-6" />
                    </div>

                    {/* Title */}
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#FFFFFF] uppercase tracking-wide group-hover:text-[#B8FF2C] transition-colors">
                      {feature.title}
                    </h3>

                    {/* Accent Divider Line */}
                    <div className="w-8 h-[2px] bg-[#B8FF2C] mx-auto my-3 transition-all duration-300 group-hover:w-14" />

                    {/* Description */}
                    <p className="font-body text-xs sm:text-sm text-[#B8BEC8] font-normal leading-[1.65]">
                      {feature.description}
                    </p>
                  </div>

                  {/* Bottom Neon Accent Bar on Hover */}
                  <div className="absolute bottom-0 left-6 right-6 h-[2px] bg-[#B8FF2C] opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-full" />
                </SpotlightCard>
              </AnimatedContent>
            )
          })}
        </div>
      </div>
    </section>
  )
}
