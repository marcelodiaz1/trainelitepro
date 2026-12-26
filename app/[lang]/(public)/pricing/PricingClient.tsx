
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import LocalizedLink from "@/components/LocalizedLink";
import Footer from "@/components/Footer";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type PricingPlan = {
  id: string;
  title: string;
  price: string;
  features: string[];
  trainee_limit?: number | null;
  routine_limit?: number | null;
  evaluation_limit?: number | null;
  meal_plan_limit?: number | null;
  meal_limit?: number | null;
  plan_limit?: number | null;
  payment_method?: string | null;
  show_bank_details?: boolean | null;
};

type FeatureKey =
  | "trainees"
  | "evaluations"
  | "mealPlans"
  | "workoutRoutines"
  | "subscriptionPlans"
  | "meals";

export default function PricingClient({ dict }: { dict: any }) {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const t = dict?.pricingPage;

  function translatePlanName(name: string) {
    return t?.planNames?.[name] || name;
  }

  function translateFeature(feature: string) {
    const translations = t?.planFeatures;

    if (!translations) return feature;

    const managedMatch = feature.match(
      /^Manage up to\s+(\d+)\s+(.+)$/i
    );

    const unlimitedMatch = feature.match(
      /^Unlimited\s+(.+)$/i
    );

    const rawItem = managedMatch
      ? managedMatch[2]
      : unlimitedMatch
        ? unlimitedMatch[1]
        : null;

    if (!rawItem) return feature;

    const normalized = rawItem
      .trim()
      .toLowerCase()
      .replace(/s$/, "");

    const itemKeys: Record<string, FeatureKey> = {
      trainee: "trainees",
      client: "trainees",
      evaluation: "evaluations",
      "meal plan": "mealPlans",
      "workout routine": "workoutRoutines",
      "subscription plan": "subscriptionPlans",
      meal: "meals",
    };

    const key = itemKeys[normalized];

    if (!key) return feature;

    if (managedMatch) {
      const item = translations.managedItems?.[key];

      if (!item || !translations.manage) return feature;

      return translations.manage
        .replace("{limit}", managedMatch[1])
        .replace("{item}", item);
    }

    if (unlimitedMatch) {
      const item = translations.items?.[key];

      if (!item || !translations.unlimited) return feature;

      return translations.unlimited.replace("{item}", item);
    }

    return feature;
  }

  useEffect(() => {
    async function fetchPlans() {
      try {
        setLoading(true);
        setError("");

        const { data, error: plansError } = await supabase.rpc(
          "get_registration_plans"
        );

        if (plansError) throw plansError;

        const formattedPlans: PricingPlan[] = (data || []).map(
          (plan: any) => ({
            id: plan.id,
            title: plan.title,
            price: plan.price,
            features: plan.features || [],
            trainee_limit: plan.trainee_limit,
            routine_limit: plan.routine_limit,
            evaluation_limit: plan.evaluation_limit,
            meal_plan_limit: plan.meal_plan_limit,
            meal_limit: plan.meal_limit,
            plan_limit: plan.plan_limit,
            payment_method: plan.payment_method,
            show_bank_details: plan.show_bank_details,
          })
        );

        setPlans(formattedPlans);
      } catch (err) {
        console.error("Error fetching pricing plans:", err);
        setError(
          t?.errors?.loadPlans ||
            "Unable to load pricing plans. Please try again later."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchPlans();
  }, []);

  if (!t) return null;

  return (
    <main className="bg-[#0b0b0b] text-white overflow-hidden">
      {/* Hero */}
      <section className="pt-32 px-6 text-center bg-gradient-to-b from-[#111111] to-[#0b0b0b]">
        <h1
          className="text-5xl md:text-6xl font-bold mb-6"
          dangerouslySetInnerHTML={{ __html: t.hero.title }}
        />

        <p className="text-gray-400 text-lg md:text-xl max-w-3xl mx-auto mb-12">
          {t.hero.subtitle}
        </p>
      </section>

      {/* Pricing plans */}
      <section className="px-6 pb-20">
        {loading ? (
          <div className="flex flex-col justify-center items-center h-64 gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[#ff6b1a]" />
            <p className="text-gray-500">{t.loading}</p>
          </div>
        ) : error ? (
          <div className="text-center py-20 text-red-400">
            {error}
          </div>
        ) : plans.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            {t.noPlans || "No pricing plans are currently available."}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            {plans.map((plan, i) => (
              <motion.div
                key={plan.id}
                whileHover={{ scale: 1.02, y: -5 }}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className={`bg-[#161616] p-8 rounded-2xl border flex flex-col justify-between ${
                  plan.title === "Elite"
                    ? "border-[#ff6b1a]"
                    : "border-gray-800"
                }`}
              >
                <div>
                  <h3 className="text-2xl md:text-3xl font-bold mb-4">
                    {translatePlanName(plan.title)}
                  </h3>

                  <p className="text-4xl md:text-5xl font-extrabold text-[#ff6b1a] mb-6">
                    {plan.price}
                  </p>

                  <ul className="mb-8 space-y-4">
                    {plan.features.map((feature, idx) => (
                      <li
                        key={idx}
                        className="text-gray-400 flex items-start gap-3"
                      >
                        <Check
                          size={20}
                          className="text-[#ff6b1a] shrink-0 mt-0.5"
                        />
                        <span>{translateFeature(feature)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Choose plan */}
                <LocalizedLink
                  href={`/register?plan=${encodeURIComponent(plan.id)}`}
                  className="bg-[#ff6b1a] text-black font-bold px-8 py-3 rounded-xl text-lg text-center shadow-lg hover:scale-105 hover:bg-orange-500 transition"
                >
                  {t.buttons.choosePlan}
                </LocalizedLink>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Final CTA */}
      <section className="py-32 px-6 text-center bg-[#111111]">
        <h2
          className="text-5xl md:text-6xl font-bold mb-6"
          dangerouslySetInnerHTML={{ __html: t.finalCta.title }}
        />

        <p className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto mb-12">
          {t.finalCta.description}
        </p>

        <LocalizedLink
          href="/register"
          className="bg-[#ff6b1a] px-12 py-5 text-xl md:text-2xl rounded-xl font-bold shadow-lg hover:scale-105 transition inline-block text-black"
        >
          {t.finalCta.button}
        </LocalizedLink>
      </section>

      <Footer dict={dict} />
    </main>
  );
}
