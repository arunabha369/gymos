import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { AnimatedContent } from '../motion/AnimatedContent'
export function FAQ({ faqs }) {
  const [openIndex, setOpenIndex] = useState(0)
  const displayFaqs = faqs
  const toggle = (idx) => {
    setOpenIndex(openIndex === idx ? null : idx)
  }
  return (
    <section id="faq" className="py-24 md:py-32 bg-[#0c0f0f] relative overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 md:px-8">
        {/* Header */}
        <AnimatedContent duration={0.6} distance={30}>
          <div className="text-center mb-16 space-y-4">
            <div className="inline-block px-4 py-1.5 rounded-full border border-[#B8FF2C]/30 bg-black/40 text-[#B8FF2C] font-body text-xs font-bold uppercase tracking-widest">
              Got Questions?
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white uppercase tracking-tight">
              Frequently Asked Questions
            </h2>
            <div className="w-16 h-1 bg-[#B8FF2C] mx-auto rounded-full" />
          </div>
        </AnimatedContent>

        {/* Accordion List */}
        <div className="space-y-4">
          {displayFaqs.map((faq, idx) => {
            const isOpen = openIndex === idx
            return (
              <AnimatedContent key={faq.id || idx} delay={idx * 0.08} duration={0.5}>
                <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-20px overflow-hidden transition-colors">
                  <button
                    onClick={() => toggle(idx)}
                    aria-expanded={isOpen}
                    className="w-full p-6 text-left flex justify-between items-center gap-4 hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-lg md:text-xl font-bold text-white uppercase tracking-wide">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#B8FF2C] transition-transform duration-300 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                      >
                        <div className="px-6 pb-6 pt-2 font-body text-sm md:text-base text-white/70 border-t border-white/5 leading-relaxed">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </AnimatedContent>
            )
          })}
        </div>
      </div>
    </section>
  )
}
