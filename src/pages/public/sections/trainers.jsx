import { User, Award } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
export function Trainers({ trainers }) {
  const displayTrainers = trainers
  const gridClass =
    displayTrainers.length === 1
      ? 'grid grid-cols-1 max-w-sm lg:max-w-md mx-auto gap-8 items-stretch'
      : displayTrainers.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 max-w-3xl lg:max-w-4xl mx-auto gap-8 items-stretch'
        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto gap-8 items-stretch'
  return (
    <section
      id="trainers"
      className="min-h-screen  flex flex-col justify-center py-16 lg:py-16 bg-[#121414] relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 w-full">
        {/* Header */}
        <AnimatedContent duration={0.5} distance={20}>
          <div className="text-center mb-6 lg:mb-8 space-y-2">
            <div className="inline-block px-3.5 py-1 rounded-full border border-[#B8FF2C]/30 bg-black/40 text-[#B8FF2C] font-body text-[11px] font-bold uppercase tracking-widest">
              World-Class Staff
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white uppercase tracking-tight">
              {trainers.length === 1 ? 'Meet Our Trainer' : 'Meet Our Elite Trainers'}
            </h2>
            <div className="w-12 h-1 bg-[#B8FF2C] mx-auto rounded-full" />
            <p className="font-body text-xs sm:text-sm text-white/70 max-w-xl mx-auto">
              Meet the people who can help you choose a starting point and plan your next session.
            </p>
          </div>
        </AnimatedContent>

        {/* Trainers Grid - Uniform Equal Aspect Ratio & Height */}
        <div className={gridClass}>
          {displayTrainers.map((trainer, idx) => {
            const hasPhoto = Boolean(trainer.profile_photo)
            return (
              <AnimatedContent
                key={trainer.id || idx}
                delay={idx * 0.1}
                duration={0.5}
                distance={20}
                className="h-full"
              >
                <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-20px overflow-hidden group hover:bg-white/10 hover:border-[#B8FF2C]/30 transition-all duration-300 shadow-xl hover:-translate-y-1 flex flex-col h-full justify-between">
                  {/* Uniform Aspect Ratio Photo Container */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/60 flex items-center justify-center border-b border-white/10 shrink-0">
                    {hasPhoto ? (
                      <img
                        loading="lazy"
                        src={trainer.profile_photo}
                        alt={trainer.name}
                        sizes="(max-width: 768px) 100vw, 450px"
                        className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        priority
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-white/10 to-black/60 text-[#B8FF2C]">
                        <User className="w-16 h-16 opacity-60 mb-1.5" />
                        <span className="font-display text-[11px] uppercase tracking-wider text-white/50">
                          {trainer.specialization}
                        </span>
                      </div>
                    )}

                    {/* Subtle Top Gradient for badge readability */}
                    <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />

                    {/* Floating Expertise Tags */}
                    <div className="absolute top-3 right-3 flex flex-wrap gap-1 z-10 justify-end max-w-[85%]">
                      {trainer.expertise &&
                        trainer.expertise.slice(0, 2).map((t, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 bg-black/80 backdrop-blur-md border border-white/15 rounded-full font-body text-[9px] text-[#B8FF2C] font-bold uppercase tracking-wider shadow-lg"
                          >
                            {t}
                          </span>
                        ))}
                    </div>

                    {/* Experience Badge */}
                    {Number(trainer.experience_years) > 0 && (
                      <div className="absolute bottom-3 left-3 z-10 px-2.5 py-0.5 bg-black/85 backdrop-blur-md border border-[#B8FF2C]/40 rounded-full font-body text-[10px] text-white font-bold uppercase tracking-wider flex items-center gap-1 shadow-lg">
                        <Award className="w-3.5 h-3.5 text-[#B8FF2C]" />
                        <span>{trainer.experience_years}+ Yrs Exp</span>
                      </div>
                    )}
                  </div>

                  {/* Uniform Trainer Info Card Body */}
                  <div className="p-5 text-center flex flex-col justify-between flex-grow space-y-3">
                    <div className="space-y-1">
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-white uppercase group-hover:text-[#B8FF2C] transition-colors leading-tight">
                        {trainer.name}
                      </h3>
                      <p className="font-body text-xs font-bold text-[#B8FF2C] uppercase tracking-wider">
                        {trainer.specialization}
                      </p>
                      {trainer.tagline ? (
                        <p className="font-body text-[11px] italic text-white/50">
                          &quot;{trainer.tagline}&quot;
                        </p>
                      ) : (
                        <div className="h-4" />
                      )}
                    </div>

                    {/* Trainer biography */}
                    <div className="min-h-[36px] flex items-center justify-center">
                      <p className="font-body text-xs text-white/70 leading-relaxed ">
                        {trainer.bio ||
                          'Dedicated fitness coach specializing in performance, strength, and body transformations.'}
                      </p>
                    </div>

                    {/* Certifications row with uniform height */}
                    <div className="pt-3 border-t border-white/10 min-h-[32px] flex items-center justify-center">
                      {trainer.certifications && trainer.certifications.length > 0 ? (
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {trainer.certifications.slice(0, 2).map((cert, cIdx) => (
                            <span
                              key={cIdx}
                              className="text-[9px] font-body text-white/60 bg-white/5 px-2 py-0.5 rounded border border-white/5 whitespace-nowrap"
                            >
                              {cert}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </AnimatedContent>
            )
          })}
        </div>
      </div>
    </section>
  )
}
