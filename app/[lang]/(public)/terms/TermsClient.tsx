
"use client";

import { motion } from "framer-motion";
import Footer from "@/components/Footer";
import {
  FileText,
  Users,
  CreditCard,
  ShieldCheck,
  Dumbbell,
  AlertTriangle,
  Scale,
  Lock,
  Ban,
  Globe,
} from "lucide-react";

const sectionIcons = [
  FileText,
  Users,
  ShieldCheck,
  Dumbbell,
  CreditCard,
  Lock,
  Users,
  AlertTriangle,
  Scale,
  Ban,
  Globe,
  FileText,
];

export default function TermsClient({ dict }: { dict: any }) {
  const t = dict?.termsPage;

  if (!t) return null;

  const sections = t.sections ?? [];

  return (
    <main className="bg-[#0b0b0b] text-white min-h-screen">
      {/* HERO SECTION */}
      <section className="pt-32 pb-20 px-6 text-center bg-gradient-to-b from-[#151515] to-[#0b0b0b]">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 flex items-center justify-center mx-auto mb-8">
            <FileText className="w-8 h-8 text-[#ff6b1a]" />
          </div>

          <p className="text-[#ff6b1a] text-xs font-black uppercase tracking-[0.4em] mb-5">
            TrainElitePro
          </p>

          <h1 className="text-4xl md:text-7xl font-extrabold mb-6 italic uppercase tracking-tighter">
            {t.title}
          </h1>

          <div className="h-1 w-24 bg-[#ff6b1a] mx-auto mb-6" />

          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-xs md:text-sm">
            {t.effectiveDateLabel}: {t.effectiveDate}
          </p>

          <p className="text-gray-500 text-sm mt-6 max-w-2xl mx-auto leading-relaxed">
            {t.subtitle}
          </p>
        </motion.div>
      </section>

      {/* INTRODUCTION */}
      {t.intro && (
        <section className="px-6 pb-12">
          <div className="max-w-4xl mx-auto p-7 md:p-9 rounded-2xl bg-[#151515] border border-white/10">
            <div className="flex items-center gap-3 mb-4">
              <ShieldCheck className="w-6 h-6 text-[#ff6b1a] shrink-0" />
              <h2 className="text-xl font-black uppercase italic">
                {t.intro.title}
              </h2>
            </div>
            <p className="text-gray-400 leading-relaxed">
              {t.intro.content}
            </p>
          </div>
        </section>
      )}

      {/* TABLE OF CONTENTS */}
      {t.tableOfContents && (
        <section className="px-6 pb-16">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-sm font-black uppercase tracking-[0.25em] text-[#ff6b1a] mb-6">
              {t.tableOfContents}
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              {sections.map((section: any, index: number) => (
                <a
                  key={index}
                  href={`#terms-section-${index + 1}`}
                  className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/5 hover:border-[#ff6b1a]/40 hover:bg-[#ff6b1a]/5 transition-all group"
                >
                  <span className="text-[#ff6b1a] font-black text-xs tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm text-gray-400 group-hover:text-white transition-colors">
                    {section.heading}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TERMS CONTENT */}
      <section className="pb-20 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="space-y-14">
            {sections.map((section: any, index: number) => {
              const Icon = sectionIcons[index] ?? FileText;

              return (
                <motion.section
                  key={index}
                  id={`terms-section-${index + 1}`}
                  initial={{ opacity: 0, y: 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.45 }}
                  className="relative pl-7 md:pl-9 border-l border-white/10 hover:border-[#ff6b1a]/60 transition-colors scroll-mt-28"
                >
                  <span className="absolute -left-[15px] top-0 w-7 h-7 rounded-full bg-[#151515] border border-[#ff6b1a]/50 flex items-center justify-center">
                    <Icon className="w-3.5 h-3.5 text-[#ff6b1a]" />
                  </span>

                  <p className="text-[#ff6b1a] text-[10px] font-black tracking-[0.3em] mb-3 uppercase">
                    {t.sectionLabel} {String(index + 1).padStart(2, "0")}
                  </p>

                  <h2 className="text-xl md:text-2xl font-black uppercase italic mb-6 text-white">
                    {section.heading}
                  </h2>

                  {section.paragraphs?.map(
                    (paragraph: string, paragraphIndex: number) => (
                      <p
                        key={paragraphIndex}
                        className="text-gray-400 leading-[1.9] text-base mb-4"
                      >
                        {paragraph}
                      </p>
                    )
                  )}

                  {section.content && (
                    <p className="text-gray-400 leading-[1.9] text-base mb-4">
                      {section.content}
                    </p>
                  )}

                  {section.subsections?.map(
                    (subsection: any, subsectionIndex: number) => (
                      <div key={subsectionIndex} className="mt-7">
                        <h3 className="text-white font-bold text-base mb-3">
                          {subsection.heading}
                        </h3>
                        <p className="text-gray-400 leading-[1.9] text-base">
                          {subsection.text}
                        </p>
                      </div>
                    )
                  )}

                  {section.bullets && (
                    <ul className="space-y-3 mt-5 mb-5">
                      {section.bullets.map(
                        (bullet: string, bulletIndex: number) => (
                          <li
                            key={bulletIndex}
                            className="flex items-start gap-3 text-gray-400 leading-relaxed"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] mt-2.5 shrink-0" />
                            <span>{bullet}</span>
                          </li>
                        )
                      )}
                    </ul>
                  )}

                  {section.note && (
                    <div className="mt-6 p-5 rounded-xl bg-[#ff6b1a]/5 border border-[#ff6b1a]/15">
                      <p className="text-[#ff6b1a] text-xs font-black uppercase tracking-wider mb-2">
                        {t.importantLabel}
                      </p>
                      <p className="text-gray-400 text-sm leading-relaxed">
                        {section.note}
                      </p>
                    </div>
                  )}
                </motion.section>
              );
            })}
          </div>

          {/* DISCLAIMER */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-24 p-8 md:p-10 rounded-3xl bg-gradient-to-br from-[#161616] to-[#0f0f0f] border border-white/5 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-[0.04] text-8xl font-black italic">
              !
            </div>

            <div className="flex items-center gap-3 mb-5">
              <AlertTriangle className="w-6 h-6 text-[#ff6b1a]" />
              <h3 className="text-xl font-bold text-[#ff6b1a] uppercase">
                {t.disclaimer.title}
              </h3>
            </div>

            <p className="text-gray-300 leading-relaxed">
              {t.disclaimer.content}
            </p>
          </motion.div>

          {/* CONTACT */}
          {t.contact && (
            <div className="mt-12 text-center p-8 rounded-2xl border border-white/5 bg-white/[0.02]">
              <h3 className="text-xl font-black uppercase italic mb-3">
                {t.contact.title}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed mb-5">
                {t.contact.description}
              </p>
              <a
                href="mailto:privacy@trainelitepro.com"
                className="text-[#ff6b1a] font-bold hover:text-white transition-colors"
              >
                {t.contact.email || "privacy@trainelitepro.com"}
              </a>
            </div>
          )}
        </div>
      </section>

      <Footer dict={dict} />
    </main>
  );
}
