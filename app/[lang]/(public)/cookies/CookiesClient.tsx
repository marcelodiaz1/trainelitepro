
"use client";

import { motion } from "framer-motion";
import Footer from "@/components/Footer";
import {
  Cookie,
  ShieldCheck,
  Settings,
  BarChart3,
  Target,
  Lock,
  Globe,
  Clock,
  Mail,
} from "lucide-react";

export default function CookiesClient({ dict }: { dict: any }) {
  const t = dict.cookiesPage;

  const icons = [
    ShieldCheck,
    Settings,
    BarChart3,
    Target,
  ];

  const sectionIcons = [
    Cookie,
    Lock,
    Settings,
    Globe,
    Clock,
    ShieldCheck,
  ];

  return (
    <main className="min-h-screen bg-[#0b0b0b] text-white">
      {/* HERO */}
      <section className="bg-gradient-to-b from-[#111111] to-[#0b0b0b] px-6 pb-16 pt-32 text-center">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto max-w-4xl"
        >
          <div className="mb-6 flex justify-center">
            <div className="rounded-full border border-[#ff6b1a]/30 bg-white/5 p-4">
              <Cookie size={48} className="text-[#ff6b1a]" />
            </div>
          </div>

          <h1 className="mb-4 text-5xl font-black uppercase italic tracking-tighter md:text-7xl">
            {t.title}
          </h1>

          <div className="mx-auto mb-6 h-1 w-24 bg-[#ff6b1a]" />

          <p className="mx-auto max-w-2xl text-lg italic leading-relaxed text-gray-400">
            {t.intro}
          </p>

          <p className="mt-6 text-xs font-bold uppercase tracking-[0.25em] text-gray-500">
            {t.lastUpdatedLabel}: {t.lastUpdated}
          </p>
        </motion.div>
      </section>

      {/* INTRODUCTION */}
      <section className="px-6 pb-10">
        <div className="mx-auto max-w-5xl rounded-3xl border border-white/5 bg-[#111111] p-8 md:p-10">
          <div className="mb-4 flex items-center gap-3">
            <ShieldCheck className="shrink-0 text-[#ff6b1a]" size={26} />
            <h2 className="text-xl font-black uppercase italic md:text-2xl">
              {t.overview.title}
            </h2>
          </div>

          <p className="leading-relaxed text-gray-400">
            {t.overview.content}
          </p>
        </div>
      </section>

      {/* COOKIE TYPES */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-[#ff6b1a]">
              {t.typesLabel}
            </p>

            <h2 className="text-3xl font-black uppercase italic tracking-tight md:text-4xl">
              {t.typesTitle}
            </h2>

            <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-gray-400">
              {t.typesDescription}
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {t.types.map((type: any, index: number) => {
              const Icon = icons[index] || Cookie;

              return (
                <motion.article
                  key={type.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08 }}
                  className="group rounded-3xl border border-white/5 bg-[#111111] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#ff6b1a]/50"
                >
                  <div className="mb-6 inline-flex rounded-2xl border border-[#ff6b1a]/20 bg-[#ff6b1a]/10 p-4 transition-transform group-hover:scale-110">
                    <Icon size={30} className="text-[#ff6b1a]" />
                  </div>

                  <h3 className="mb-3 text-lg font-black uppercase italic">
                    {type.title}
                  </h3>

                  <p className="text-sm leading-relaxed text-gray-400">
                    {type.description}
                  </p>

                  {type.status && (
                    <p className="mt-5 border-t border-white/5 pt-4 text-xs font-bold uppercase tracking-wider text-[#ff6b1a]">
                      {type.status}
                    </p>
                  )}
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* DETAILED POLICY */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-[#ff6b1a]">
              {t.detailsLabel}
            </p>

            <h2 className="text-3xl font-black uppercase italic tracking-tight md:text-4xl">
              {t.detailsTitle}
            </h2>
          </div>

          <div className="space-y-10">
            {t.sections.map((section: any, index: number) => {
              const Icon = sectionIcons[index % sectionIcons.length];

              return (
                <motion.article
                  key={section.heading}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="relative border-l border-white/10 pl-7 transition-colors hover:border-[#ff6b1a] md:pl-10"
                >
                  <span className="absolute -left-[17px] top-0 flex h-8 w-8 items-center justify-center rounded-full border border-[#ff6b1a]/40 bg-[#0b0b0b]">
                    <Icon size={15} className="text-[#ff6b1a]" />
                  </span>

                  <h3 className="mb-5 text-xl font-black uppercase italic leading-snug md:text-2xl">
                    {section.heading}
                  </h3>

                  {section.paragraphs?.map((paragraph: string, i: number) => (
                    <p
                      key={i}
                      className="mb-4 text-sm leading-7 text-gray-400 md:text-base"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.subsections?.map((sub: any, i: number) => (
                    <div key={i} className="mb-6">
                      <h4 className="mb-2 font-bold text-white">
                        {sub.heading}
                      </h4>
                      <p className="text-sm leading-7 text-gray-400 md:text-base">
                        {sub.text}
                      </p>
                    </div>
                  ))}

                  {section.bullets && (
                    <ul className="mb-5 space-y-3">
                      {section.bullets.map((item: string, i: number) => (
                        <li
                          key={i}
                          className="flex gap-3 text-sm leading-6 text-gray-400 md:text-base"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6b1a]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.note && (
                    <div className="mt-5 rounded-xl border border-[#ff6b1a]/20 bg-[#ff6b1a]/5 p-5">
                      <p className="text-sm leading-7 text-gray-300">
                        {section.note}
                      </p>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* COOKIE MANAGEMENT */}
      <section className="px-6 py-12">
        <div className="mx-auto max-w-4xl rounded-3xl border border-[#ff6b1a]/30 bg-gradient-to-br from-[#171717] to-[#101010] p-8 md:p-10">
          <div className="mb-5 flex items-center gap-3">
            <Settings size={28} className="text-[#ff6b1a]" />
            <h2 className="text-2xl font-black uppercase italic">
              {t.howToManage.title}
            </h2>
          </div>

          <p className="mb-5 text-sm leading-7 text-gray-300 md:text-base">
            {t.howToManage.content}
          </p>

          {t.howToManage.bullets && (
            <ul className="space-y-3">
              {t.howToManage.bullets.map((item: string, index: number) => (
                <li
                  key={index}
                  className="flex gap-3 text-sm leading-6 text-gray-400"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6b1a]" />
                  {item}
                </li>
              ))}
            </ul>
          )}

          {t.howToManage.note && (
            <p className="mt-6 border-t border-white/10 pt-5 text-sm italic leading-7 text-gray-400">
              {t.howToManage.note}
            </p>
          )}
        </div>
      </section>

      {/* CONTACT */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 flex justify-center">
            <div className="rounded-full border border-[#ff6b1a]/30 bg-[#ff6b1a]/10 p-4">
              <Mail size={28} className="text-[#ff6b1a]" />
            </div>
          </div>

          <h2 className="mb-4 text-2xl font-black uppercase italic md:text-3xl">
            {t.contact.title}
          </h2>

          <p className="mb-5 leading-relaxed text-gray-400">
            {t.contact.description}
          </p>

          <a
            href={`mailto:${t.contact.email}`}
            className="font-bold text-[#ff6b1a] transition-colors hover:text-white"
          >
            {t.contact.email}
          </a>
        </div>
      </section>

      <Footer dict={dict} />
    </main>
  );
}
