
"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import LocalizedLink from "@/components/LocalizedLink";
import HeroSlider from "@/components/HeroSlider";
import TestimonialCard from "@/components/TestimonialCard";
import Footer from "@/components/Footer";
import {
  Dumbbell,
  Users,
  Salad,
  ChartNoAxesColumn,
  CheckCircle2,
  UserPlus,
  ClipboardList,
  TrendingUp,
  Star,
  ArrowRight,
  Award,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Trainer = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  specialty: string | null;
  profile_picture: string | null;
  bio: string | null;
  rating: number | null;
  address: string | null;
};

const iconMap: Record<string, ReactNode> = {
  Users: <Users size={48} strokeWidth={1.7} />,
  Dumbbell: <Dumbbell size={48} strokeWidth={1.7} />,
  Salad: <Salad size={48} strokeWidth={1.7} />,
  ChartNoAxesColumn: <ChartNoAxesColumn size={48} strokeWidth={1.7} />,
};

const stepIcons = [UserPlus, ClipboardList, TrendingUp];

export default function HomeClient({ dict }: { dict: any }) {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [trainersLoading, setTrainersLoading] = useState(true);

  useEffect(() => {
    async function fetchFeaturedTrainers() {
      try {
        const { data, error } = await supabase
          .from("users")
          .select(
            "id, first_name, last_name, specialty, profile_picture, bio, rating, address"
          )
          .eq("role", "trainer")
          .eq("status", "active")
          .order("rating", { ascending: false, nullsFirst: false })
          .limit(3);

        if (error) throw error;

        setTrainers(data || []);
      } catch (error) {
        console.error("Error loading featured trainers:", error);
      } finally {
        setTrainersLoading(false);
      }
    }

    fetchFeaturedTrainers();
  }, []);

  const featureItems = dict.features?.items || [];
  const testimonialItems = dict.testimonials?.items || [];
  const howItWorksSteps = dict.howItWorks?.steps || [];
  const memberBenefits = dict.memberBenefits?.items || [];

  return (
    <main className="bg-[#0b0b0b] text-white overflow-hidden">
      <HeroSlider dict={dict} />

      {/* STATS */}
      <section className="py-20 md:py-24 bg-[#111111]">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 text-center gap-10">
          <Stat number="10k+" label={dict.stats.workouts} />
          <Stat number="5k+" label={dict.stats.trainers} />
          <Stat number="40k+" label={dict.stats.trainees} />
          <Stat number="98%" label={dict.stats.satisfaction} />
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-24 md:py-28 px-6">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 md:mb-20">
            {dict.features.mainTitle}
          </h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {featureItems.map((feature: any, i: number) => {
              const iconName = String(feature.icon || "").replace(
                /[< />0-9size={}]/g,
                ""
              );

              const IconComponent =
                iconMap[iconName] || <Dumbbell size={48} strokeWidth={1.7} />;

              return (
                <motion.div
                  key={i}
                  whileHover={{ y: -8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  initial={{ opacity: 0, y: 30 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: i * 0.08 }}
                  className="w-full max-w-sm mx-auto min-h-[280px] bg-[#161616] p-8 rounded-2xl border border-gray-800 hover:border-[#ff6b1a] transition flex flex-col items-center text-center"
                >
                  <div className="text-[#ff6b1a] mb-7 flex justify-center items-center">
                    {IconComponent}
                  </div>

                  <h3 className="text-xl md:text-2xl font-semibold mb-3">
                    {feature.title}
                  </h3>

                  <p className="text-gray-400 leading-relaxed">
                    {feature.text}
                  </p>
                </motion.div>
              );
            })}
          </div>

          <div className="text-center mt-16">
            <LocalizedLink
              href="/register"
              className="inline-flex items-center gap-2 bg-[#ff6b1a] text-black px-10 py-4 rounded-xl font-bold text-lg md:text-xl shadow-lg hover:scale-105 hover:bg-orange-500 transition"
            >
              {dict.features.cta}
              <ArrowRight size={20} />
            </LocalizedLink>
          </div>
        </div>
      </section>

      {/* FEATURED TRAINERS */}
      <section className="py-24 px-6 bg-[#111111]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
              {dict.featuredTrainers?.eyebrow}
            </span>

            <h2 className="text-4xl md:text-5xl font-bold mt-4 mb-5">
              {dict.featuredTrainers?.title}
            </h2>

            <p className="text-gray-400 text-lg">
              {dict.featuredTrainers?.description}
            </p>
          </div>

          {trainersLoading ? (
            <div className="text-center py-12 text-gray-500">
              {dict.featuredTrainers?.loading}
            </div>
          ) : trainers.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-8">
              {trainers.map((trainer, i) => {
                const fullName = [
                  trainer.first_name,
                  trainer.last_name,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <motion.div
                    key={trainer.id}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.45, delay: i * 0.08 }}
                    className="bg-[#161616] rounded-2xl border border-gray-800 overflow-hidden hover:border-[#ff6b1a] transition"
                  >
                    <div className="h-64 bg-[#222222] overflow-hidden">
                      {trainer.profile_picture ? (
                        <img
                          src={trainer.profile_picture}
                          alt={fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Users size={64} className="text-gray-600" />
                        </div>
                      )}
                    </div>

                    <div className="p-7">
                      <h3 className="text-2xl font-bold mb-2">
                        {fullName || dict.featuredTrainers?.trainerFallback}
                      </h3>

                      {trainer.specialty && (
                        <p className="text-[#ff6b1a] font-medium mb-3">
                          {trainer.specialty}
                        </p>
                      )}

                      {trainer.rating !== null &&
                        trainer.rating !== undefined && (
                          <div className="flex items-center gap-2 mb-4 text-sm">
                            <Star
                              size={16}
                              className="text-[#ff6b1a] fill-[#ff6b1a]"
                            />
                            <span className="text-white font-semibold">
                              {Number(trainer.rating).toFixed(1)}
                            </span>
                          </div>
                        )}

                      {trainer.bio && (
                        <p className="text-gray-400 leading-relaxed line-clamp-3 mb-6">
                          {trainer.bio}
                        </p>
                      )}

                      <LocalizedLink
                        href={`/trainers/${trainer.id}`}
                        className="inline-flex items-center gap-2 text-[#ff6b1a] font-semibold hover:gap-3 transition-all"
                      >
                        {dict.featuredTrainers?.viewProfile}
                        <ArrowRight size={18} />
                      </LocalizedLink>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-10">
              {dict.featuredTrainers?.empty}
            </p>
          )}

          <div className="text-center mt-12">
            <LocalizedLink
              href="/trainers"
              className="inline-flex items-center gap-2 border border-[#ff6b1a] text-[#ff6b1a] px-8 py-3 rounded-xl font-bold hover:bg-[#ff6b1a] hover:text-black transition"
            >
              {dict.featuredTrainers?.allTrainers}
              <ArrowRight size={18} />
            </LocalizedLink>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      {howItWorksSteps.length > 0 && (
        <section className="py-24 md:py-28 px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
                {dict.howItWorks.eyebrow}
              </span>

              <h2 className="text-4xl md:text-5xl font-bold mt-4 mb-5">
                {dict.howItWorks.title}
              </h2>

              <p className="text-gray-400 text-lg">
                {dict.howItWorks.description}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-10">
              {howItWorksSteps.map((step: any, i: number) => {
                const StepIcon = stepIcons[i] || CheckCircle2;

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="relative bg-[#161616] border border-gray-800 rounded-2xl p-8 text-center"
                  >
                    <div className="text-[#ff6b1a] mb-6 flex justify-center">
                      <StepIcon size={48} strokeWidth={1.6} />
                    </div>

                    <span className="text-[#ff6b1a] text-sm font-bold tracking-widest">
                      {dict.howItWorks.stepLabel} {i + 1}
                    </span>

                    <h3 className="text-2xl font-bold mt-3 mb-4">
                      {step.title}
                    </h3>

                    <p className="text-gray-400 leading-relaxed">
                      {step.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TESTIMONIALS */}
      <section className="py-24 md:py-28 px-6 bg-[#111111]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
              {dict.testimonials?.eyebrow}
            </span>

            <h2 className="text-4xl md:text-5xl font-bold mt-4">
              {dict.testimonials.title}
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {testimonialItems.map((testimonial: any, i: number) => (
              <TestimonialCard
                key={i}
                name={testimonial.name}
                role={testimonial.role}
                image={testimonial.image}
                quote={testimonial.quote}
              />
            ))}
          </div>
        </div>
      </section>

      {/* WHY JOIN */}
      {memberBenefits.length > 0 && (
        <section className="py-24 md:py-28 px-6">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="text-[#ff6b1a] uppercase tracking-[0.2em] text-sm font-semibold">
                {dict.memberBenefits.eyebrow}
              </span>

              <h2 className="text-4xl md:text-5xl font-bold mt-4 mb-6">
                {dict.memberBenefits.title}
              </h2>

              <p className="text-gray-400 text-lg leading-relaxed mb-8">
                {dict.memberBenefits.description}
              </p>

              <LocalizedLink
                href="/register"
                className="inline-flex items-center gap-2 bg-[#ff6b1a] text-black px-8 py-4 rounded-xl font-bold text-lg shadow-lg hover:scale-105 hover:bg-orange-500 transition"
              >
                {dict.memberBenefits.cta}
                <ArrowRight size={20} />
              </LocalizedLink>
            </div>

            <div className="space-y-5">
              {memberBenefits.map((benefit: any, i: number) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 25 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="flex gap-5 items-start bg-[#161616] border border-gray-800 rounded-xl p-6"
                >
                  <div className="shrink-0 bg-[#ff6b1a]/10 rounded-xl p-3 text-[#ff6b1a]">
                    <CheckCircle2 size={25} />
                  </div>

                  <div>
                    <h3 className="text-xl font-semibold mb-2">
                      {benefit.title}
                    </h3>
                    <p className="text-gray-400 leading-relaxed">
                      {benefit.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FINAL CTA */}
      <section className="py-28 md:py-32 px-6 text-center bg-[#111111]">
        <div className="max-w-3xl mx-auto">
          <div className="flex justify-center mb-6 text-[#ff6b1a]">
            <Award size={48} />
          </div>

          <h2 className="text-4xl md:text-6xl font-bold mb-6">
            {dict.finalCta.titlePre}{" "}
            <span className="text-[#ff6b1a]">
              {dict.finalCta.titleHighlight}
            </span>
          </h2>

          <p className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto mb-12">
            {dict.finalCta.description}
          </p>

          <LocalizedLink
            href="/register"
            className="inline-flex items-center gap-2 bg-[#ff6b1a] text-black px-10 md:px-12 py-5 text-xl md:text-2xl rounded-xl font-bold shadow-lg hover:scale-105 hover:bg-orange-500 transition"
          >
            {dict.finalCta.button}
            <ArrowRight size={22} />
          </LocalizedLink>
        </div>
      </section>

      <Footer dict={dict} />
    </main>
  );
}

function Stat({ number, label }: any) {
  return (
    <motion.div
      whileInView={{ opacity: 1, y: 0 }}
      initial={{ opacity: 0, y: 40 }}
      viewport={{ once: true }}
    >
      <h3 className="text-4xl md:text-5xl font-bold text-[#ff6b1a] mb-2">
        {number}
      </h3>
      <p className="text-gray-400">{label}</p>
    </motion.div>
  );
}
