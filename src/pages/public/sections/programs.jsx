import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles, Zap, Target, Activity } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
import { SplitText } from '../motion/SplitText'
import { SpotlightCard } from '../motion/SpotlightCard'
const getCategoryIcon = (category) => {
  const cat = category.toUpperCase()
  if (cat.includes('PREMIUM')) return Sparkles
  if (cat.includes('CORE') || cat.includes('STRENGTH')) return Zap
  if (cat.includes('FOCUS') || cat.includes('FAT')) return Target
  if (cat.includes('AGILITY') || cat.includes('MOVE')) return Activity
  return Zap
}
export function Programs({ programs, contact }) {
  const displayPrograms = programs
  return (
    <section
      id="programs"
      className="py-16 md:py-20 lg:py-20 lg:min-h-screen  lg:flex lg:flex-col lg:justify-center bg-[#090909] relative overflow-hidden"
    >
      {/* Subtle Radial Neon-Green Ambient Glow */}
      <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[650px] max-w-full h-[320px] bg-[#B8FF2C]/5 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-[1380px] mx-auto px-4 md:px-8 w-full relative z-10 my-auto">
        {/* Clean Centered Header Row */}
        <AnimatedContent duration={0.6} distance={25}>
          <div className="text-center mb-6 lg:mb-8 space-y-2 lg:space-y-3">
            {/* Minimal Editorial Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#B8FF2C]/30 bg-black/40 text-[#B8FF2C] font-body text-[11px] font-bold uppercase tracking-[0.2em] shadow-md">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B8FF2C]" />
              <span>TRAINING DISCIPLINES</span>
            </div>

            {/* Headline with "PROGRAMS" Highlighted in Neon Green */}
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F5F5F5] uppercase tracking-tight leading-none mt-1">
              <SplitText
                text="OUR PROGRAMS"
                highlightWord="PROGRAMS"
                highlightClass="text-[#B8FF2C] drop-shadow-[0_0_20px_rgba(184,255,44,0.25)]"
              />
            </h2>

            {/* Accent Divider Bar */}
            <div className="w-14 h-1 bg-[#B8FF2C] mx-auto rounded-full mt-2 mb-2" />

            {/* Supporting Subtitle */}
            <p className="font-body text-xs sm:text-sm md:text-base text-[#B8BEC8] font-normal leading-relaxed max-w-[540px] mx-auto">
              Science-backed training programs designed to build strength, improve performance, and transform
              your lifestyle.
            </p>
          </div>
        </AnimatedContent>

        {/* Clean Balanced Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
          {displayPrograms.map((prog, idx) => {
            const Icon = getCategoryIcon(prog.category)
            const imageSrc = prog.image_url
            return (
              <AnimatedContent key={prog.id || idx} delay={idx * 0.08} duration={0.55} distance={25}>
                <Link
                  className="block rounded-20px"
                  to={contact + '?program=' + encodeURIComponent(prog.name) + '#join'}
                >
                  <SpotlightCard
                    spotlightColor="rgba(184, 255, 44, 0.08)"
                    className="group relative min-h-[420px] lg:min-h-[450px] flex flex-col rounded-[20px] lg:rounded-[24px] overflow-hidden cursor-pointer shadow-2xl border border-white/10 hover:border-[#B8FF2C]/40 transition-all duration-400 hover:-translate-y-2 hover:shadow-[0_20px_50px_rgba(184,255,44,0.15)]"
                  >
                    {/* Full-Bleed Background Image */}
                    <img
                      loading="lazy"
                      src={imageSrc}
                      alt={prog.name}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />

                    {/* Dark Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent transition-opacity duration-300 group-hover:from-black/90 group-hover:via-black/50" />

                    {/* Card Content Stack */}
                    <div className="relative z-10 p-6 lg:p-7 flex flex-col justify-between min-h-[420px] lg:min-h-[450px] gap-16">
                      {/* Top Category Chip */}
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-black/60 backdrop-blur-md border border-[#B8FF2C]/40 rounded-full font-body text-[10px] sm:text-[11px] text-[#B8FF2C] uppercase tracking-widest font-bold w-fit shadow-md">
                        <Icon className="w-3.5 h-3.5 text-[#B8FF2C]" />
                        <span>{prog.category}</span>
                      </div>

                      {/* Bottom Details */}
                      <div>
                        {/* Title */}
                        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#FFFFFF] uppercase leading-[1.05] group-hover:text-[#B8FF2C] transition-colors">
                          {prog.name}
                        </h3>

                        {/* Accent Divider */}
                        <div className="w-8 h-[2px] bg-[#B8FF2C] my-2.5 transition-all duration-300 group-hover:w-14" />

                        {/* Description */}
                        <p className="font-body text-xs sm:text-sm text-[#C8CDD3] leading-[1.6] font-normal mb-4">
                          {prog.description}
                        </p>

                        {/* Learn More Link */}
                        <div className="flex items-center gap-2 font-body text-xs font-extrabold uppercase tracking-wider text-[#B8FF2C] group-hover:translate-x-1 transition-transform">
                          <span>LEARN MORE</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>

                    {/* Bottom Neon Accent Bar on Hover */}
                    <div className="absolute bottom-0 left-6 right-6 h-[2px] bg-[#B8FF2C] opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-full z-20" />
                  </SpotlightCard>
                </Link>
              </AnimatedContent>
            )
          })}
        </div>
      </div>
    </section>
  )
}
