
"use client";

import { motion } from "framer-motion";
import Footer from "@/components/Footer";
import {
  ShieldCheck,
  Database,
  UserRound,
  CreditCard,
  Lock,
  Globe,
  Cookie,
  Mail,
  FileText,
  Clock,
  Users,
} from "lucide-react";

const sectionIcons = [
  FileText,
  Database,
  Users,
  UserRound,
  CreditCard,
  Globe,
  Lock,
  Clock,
  UserRound,
  Cookie,
  Globe,
  ShieldCheck,
  FileText,
  ShieldCheck,
  Mail,
];

export default function PrivacyClient({ dict }: { dict: any }) {
  const t = dict?.privacyPage;

  if (!t) return null;

  const sections = t.sections ?? [];

  return (
    <main className="bg-[#0b0b0b] text-white min-h-screen">

      {/* HEADER */}
      <section className="pt-32 pb-20 px-6 text-center bg-gradient-to-b from-[#151515] to-[#0b0b0b]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mx-auto mb-8">
            <ShieldCheck size={32} className="text-[#ff6b1a]" />
          </div>

          <p className="text-[#ff6b1a] uppercase tracking-[0.3em] text-xs font-bold mb-5">
            TrainElitePro
          </p>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 tracking-tight">
            {t.title}
          </h1>

          <p className="text-gray-400 text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
            {t.subtitle}
          </p>

          <p className="text-gray-500 text-xs uppercase tracking-widest font-semibold mt-8">
            {t.lastUpdated}: {t.lastUpdatedDate}
          </p>
        </motion.div>
      </section>

      {/* INTRODUCTION NOTICE */}
      <section className="px-6 pb-12">
        <div className="max-w-4xl mx-auto rounded-2xl border border-orange-500/20 bg-orange-500/5 p-6 md:p-8">
          <div className="flex gap-4 items-start">
            <ShieldCheck
              size={24}
              className="text-[#ff6b1a] shrink-0 mt-1"
            />

            <div>
              <h2 className="text-white font-bold text-lg mb-2">
                {t.intro.title}
              </h2>

              <p className="text-gray-400 text-sm leading-relaxed">
                {t.intro.content}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* POLICY CONTENT */}
      <section className="px-6 pb-24">
        <div className="max-w-4xl mx-auto">

          {/* TABLE OF CONTENTS */}
          <div className="mb-16 p-6 md:p-8 rounded-2xl bg-[#111111] border border-white/5">
            <h2 className="text-white text-xl font-bold mb-6">
              {t.tableOfContents}
            </h2>

            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
              {sections.map((section: any, index: number) => (
                <a
                  key={index}
                  href={`#privacy-section-${index + 1}`}
                  className="text-sm text-gray-400 hover:text-[#ff6b1a] transition-colors"
                >
                  {section.heading}
                </a>
              ))}
            </div>
          </div>

          {/* SECTIONS */}
          <div className="space-y-6">
            {sections.map((section: any, index: number) => {
              const Icon = sectionIcons[index] ?? FileText;

              return (
                <motion.section
                  key={index}
                  id={`privacy-section-${index + 1}`}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.45 }}
                  className="scroll-mt-28 p-6 md:p-9 rounded-2xl bg-[#111111] border border-white/5"
                >
                  {/* SECTION HEADING */}
                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-11 h-11 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
                      <Icon size={21} className="text-[#ff6b1a]" />
                    </div>

                    <div>
                      <p className="text-orange-500/50 text-xs font-bold tracking-widest mb-1">
                        {t.sectionLabel} {String(index + 1).padStart(2, "0")}
                      </p>

                      <h2 className="text-xl md:text-2xl font-bold text-white">
                        {section.heading}
                      </h2>
                    </div>
                  </div>

                  {/* PARAGRAPHS */}
                  <div className="space-y-5 text-gray-400 text-sm md:text-base leading-8">
                    {section.paragraphs?.map(
                      (paragraph: string, i: number) => (
                        <p key={i}>{paragraph}</p>
                      )
                    )}

                    {/* SUBSECTIONS */}
                    {section.subsections?.map(
                      (subsection: any, i: number) => (
                        <div key={i} className="pt-2">
                          <h3 className="text-white font-semibold text-base mb-2">
                            {subsection.heading}
                          </h3>

                          <p>{subsection.text}</p>
                        </div>
                      )
                    )}

                    {/* BULLET POINTS */}
                    {section.bullets && (
                      <ul className="space-y-3 pl-1">
                        {section.bullets.map(
                          (bullet: string, i: number) => (
                            <li
                              key={i}
                              className="flex gap-3 items-start"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] mt-3 shrink-0" />
                              <span>{bullet}</span>
                            </li>
                          )
                        )}
                      </ul>
                    )}

                    {/* IMPORTANT NOTICE */}
                    {section.note && (
                      <div className="mt-5 p-5 rounded-xl bg-white/[0.03] border border-white/5 text-gray-400 text-sm">
                        <span className="text-[#ff6b1a] font-semibold">
                          {t.importantLabel}{" "}
                        </span>

                        {section.note}
                      </div>
                    )}
                  </div>

                  <div className="h-px w-full bg-white/5 mt-8" />
                </motion.section>
              );
            })}
          </div>

          {/* CONTACT BOX */}
          <div className="mt-12 p-8 md:p-10 rounded-3xl bg-gradient-to-br from-[#19130f] to-[#111111] border border-orange-500/20 text-center">
            <div className="w-14 h-14 rounded-2xl bg-orange-500/10 flex items-center justify-center mx-auto mb-6">
              <Mail size={26} className="text-[#ff6b1a]" />
            </div>

            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              {t.contact.title}
            </h2>

            <p className="text-gray-400 mb-7 max-w-xl mx-auto leading-relaxed">
              {t.contact.description}
            </p>

            <a
              href="mailto:privacy@trainelitepro.com"
              className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#ff6b1a] text-black font-bold hover:bg-orange-400 transition-colors"
            >
              <Mail size={17} />
              privacy@trainelitepro.com
            </a>
          </div>

          {/* FOOTNOTE */}
          <p className="text-xs text-gray-600 leading-relaxed text-center mt-10 max-w-3xl mx-auto">
            {t.disclaimer}
          </p>
        </div>
      </section>

      <Footer dict={dict} />
    </main>
  );
}
