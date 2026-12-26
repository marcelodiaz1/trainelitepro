
"use client";

import { motion } from "framer-motion";
import LocalizedLink from "@/components/LocalizedLink";
import {
  Dumbbell,
  Users,
  Salad,
  ChartNoAxesColumn,
  Zap,
  Heart,
  Trophy,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";

const benefitIcons = [
  Users,
  Dumbbell,
  Salad,
  ChartNoAxesColumn,
  Zap,
  Heart,
  Trophy,
];

export default function Benefits({ dict }: { dict: any }) {
  const t = dict?.benefitsPage;

  if (!t) return null;

  return (
    <main className="bg-[#0b0b0b] text-white overflow-hidden">
      <Hero
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        ctaText={t.hero.cta}
        ctaLink="/register"
      />

      {/* BENEFITS */}
      <section className="py-24 md:py-28 px-6">
        <div className="max-w-7xl mx-auto">

          {/* Section heading */}
          <div className="max-w-3xl mx-auto text-center mb-16 md:mb-20">
            <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
              TrainElitePro
            </span>

            <h2 className="text-4xl md:text-5xl font-bold mt-4 leading-tight">
              {t.mainTitle}
            </h2>

            <div className="w-20 h-1 bg-[#ff6b1a] rounded-full mx-auto mt-7" />
          </div>

          {/* Benefit cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {t.items.map((item: any, i: number) => {
              const Icon = benefitIcons[i] || Dumbbell;

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 35 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.5,
                    delay: (i % 3) * 0.08,
                  }}
                  whileHover={{ y: -8 }}
                  className="group relative bg-[#161616] border border-gray-800 hover:border-[#ff6b1a] rounded-2xl p-8 md:p-9 flex flex-col items-center text-center transition-all duration-300 min-h-[300px]"
                >
                  {/* Number */}
                  <span className="absolute top-5 right-6 text-gray-700 font-bold text-sm tracking-widest group-hover:text-[#ff6b1a] transition-colors">
                    {String(i + 1).padStart(2, "0")}
                  </span>

                  {/* Icon */}
                  <div className="w-20 h-20 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center text-[#ff6b1a] mb-7 group-hover:bg-[#ff6b1a] group-hover:text-black transition-all duration-300">
                    <Icon size={42} strokeWidth={1.7} />
                  </div>

                  {/* Text */}
                  <h3 className="text-xl md:text-2xl font-bold mb-4 group-hover:text-[#ff6b1a] transition-colors">
                    {item.title}
                  </h3>

                  <p className="text-gray-400 leading-relaxed">
                    {item.text}
                  </p>

                  {/* Bottom accent */}
                  <div className="w-10 h-1 rounded-full bg-gray-800 mt-auto pt-0 group-hover:bg-[#ff6b1a] group-hover:w-16 transition-all duration-300" />
                </motion.div>
              );
            })}
          </div>

          {/* Main CTA */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-20 text-center"
          >
            <p className="text-gray-400 text-lg mb-7">
              {t.ctaDescription}
            </p>

            <LocalizedLink
              href="/register"
              className="inline-flex items-center justify-center gap-3 bg-[#ff6b1a] text-black px-10 md:px-12 py-4 md:py-5 rounded-xl font-bold text-lg md:text-xl shadow-lg hover:bg-orange-500 hover:scale-105 transition-all"
            >
              {t.ctaButton}
              <ArrowRight size={22} />
            </LocalizedLink>
          </motion.div>
        </div>
      </section>

      {/* WHY TRAINELITEPRO */}
      <section className="py-24 px-6 bg-[#111111]">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-14 items-center">

          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
              TRAINELITEPRO
            </span>

            <h2 className="text-4xl md:text-5xl font-bold mt-4 mb-6 leading-tight">
              {t.whyJoin.title}
            </h2>

            <p className="text-gray-400 text-lg leading-relaxed mb-8">
              {t.whyJoin.description}
            </p>

            <LocalizedLink
              href="/register"
              className="inline-flex items-center gap-3 text-[#ff6b1a] font-bold text-lg hover:gap-5 transition-all"
            >
              {t.whyJoin.link}
              <ArrowRight size={20} />
            </LocalizedLink>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="bg-[#161616] border border-gray-800 rounded-3xl p-8 md:p-10"
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 bg-[#ff6b1a]/10 rounded-xl flex items-center justify-center text-[#ff6b1a]">
                <CheckCircle2 size={30} />
              </div>

              <div>
                <h3 className="text-xl font-bold">
                  {t.whyJoin.panelTitle}
                </h3>
                <p className="text-gray-500 text-sm">
                  {t.whyJoin.panelSubtitle}
                </p>
              </div>
            </div>

            <div className="space-y-5">
              {t.whyJoin.points.map((point: string, i: number) => (
                <div key={i} className="flex items-start gap-3">
                  <CheckCircle2
                    size={21}
                    className="text-[#ff6b1a] shrink-0 mt-0.5"
                  />
                  <p className="text-gray-300">{point}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative py-28 md:py-32 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[#161616] to-[#0b0b0b]" />

        <div className="relative max-w-3xl mx-auto">
          <div className="flex justify-center mb-7">
            <div className="w-16 h-16 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center text-[#ff6b1a]">
              <Trophy size={36} />
            </div>
          </div>

          <h2 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            {t.finalCta.title}{" "}
            <span className="text-[#ff6b1a]">
              {t.finalCta.highlight}
            </span>
          </h2>

          <p className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto mb-12">
            {t.finalCta.description}
          </p>

          <LocalizedLink
            href="/register"
            className="inline-flex items-center gap-3 bg-[#ff6b1a] text-black px-10 md:px-12 py-5 text-xl md:text-2xl rounded-xl font-bold shadow-lg hover:bg-orange-500 hover:scale-105 transition-all"
          >
            {t.finalCta.button}
            <ArrowRight size={23} />
          </LocalizedLink>
        </div>
      </section>

      <Footer dict={dict} />
    </main>
  );
}
