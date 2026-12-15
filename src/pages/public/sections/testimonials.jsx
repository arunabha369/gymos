import { Star, Quote } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
export function Testimonials({ testimonials }) {
  const displayTestimonials = testimonials
  return (
    <section className="py-24 md:py-32 bg-[#1a1c1c] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        {/* Header */}
        <AnimatedContent duration={0.6} distance={30}>
          <div className="text-center mb-16 space-y-4">
            <div className="inline-block px-4 py-1.5 rounded-full border border-[#B8FF2C]/30 bg-black/40 text-[#B8FF2C] font-body text-xs font-bold uppercase tracking-widest">
              Transformation Stories
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white uppercase tracking-tight">
              Member Success Stories
            </h2>
            <div className="w-16 h-1 bg-[#B8FF2C] mx-auto rounded-full" />
          </div>
        </AnimatedContent>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {displayTestimonials.map((item, idx) => (
            <AnimatedContent key={item.id || idx} delay={idx * 0.12} duration={0.6}>
              <div className="bg-white/5 backdrop-blur-md border border-white/10 p-8 rounded-20px relative flex flex-col justify-between hover:bg-white/10 hover:border-[#B8FF2C]/30 transition-all duration-300 shadow-xl group hover:-translate-y-1.5 h-full">
                <Quote className="w-12 h-12 text-[#B8FF2C]/20 absolute top-6 right-6 group-hover:text-[#B8FF2C]/40 transition-colors" />

                <div className="space-y-4 relative z-10">
                  {/* Rating Stars */}
                  <div className="flex gap-1 text-[#B8FF2C]">
                    {Array.from({ length: Math.min(5, Math.max(0, Number(item.rating) || 0)) }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#B8FF2C]" />
                    ))}
                  </div>

                  {/* Quote */}
                  <p className="font-body text-base text-white/80 italic leading-relaxed font-medium">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                {/* Author Info */}
                <div className="pt-6 mt-6 border-t border-white/10">
                  <p className="font-display text-lg font-bold text-white uppercase group-hover:text-[#B8FF2C] transition-colors">
                    {item.member_name}
                  </p>
                  {item.location && <p className="font-body text-xs text-white/50 mt-0.5">{item.location}</p>}
                </div>
              </div>
            </AnimatedContent>
          ))}
        </div>
      </div>
    </section>
  )
}
