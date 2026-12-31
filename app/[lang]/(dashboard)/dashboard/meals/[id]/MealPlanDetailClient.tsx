
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Flame,
  Dna,
  Wheat,
  Droplets,
  UtensilsCrossed,
  ShoppingCart,
} from "lucide-react";

let supabaseInstance: any;

const getSupabase = () => {
  if (!supabaseInstance) {
    supabaseInstance = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  return supabaseInstance;
};

export default function MealPlanDetailClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const params = useParams();
  const id = params?.id;
  const router = useRouter();
  const supabase = getSupabase();
  const t = dict.mealDetail;

  const [meal, setMeal] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchMealDetail = async () => {
      if (!id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // 1. Fetch the meal.
        const { data: mealData, error: mealError } = await supabase
          .from("meals")
          .select("*")
          .eq("id", id)
          .single();

        if (mealError || !mealData) {
          console.error("[MEAL DETAIL] Meal error:", mealError);

          if (!cancelled) {
            setError(t.notFound);
          }

          return;
        }

        // 2. Extract ingredient IDs.
        const ingredientIds: number[] = Array.isArray(
          mealData.ingredients
        )
          ? Array.from(
              new Set<number>(
                (mealData.ingredients as unknown[])
                  .map((value: unknown) => Number(value))
                  .filter(
                    (value: number) =>
                      Number.isInteger(value) && value > 0
                  )
              )
            )
          : [];

        let formattedIngredients: any[] = [];

        if (ingredientIds.length > 0) {
          // 3. Fetch ingredient information.
          const {
            data: ingredientsData,
            error: ingredientsError,
          } = await supabase
            .from("ingredients")
            .select(`
              id,
              name,
              field_media_image,
              field_calories_per_100g_kcal,
              field_protein_per_100g_g,
              field_carbs_per_100g_g,
              field_fat_per_100g_g
            `)
            .in("id", ingredientIds);

          if (ingredientsError) {
            console.error(
              "[MEAL DETAIL] Ingredients error:",
              ingredientsError
            );
          }

          // 4. Fetch quantities ONLY for this meal.
          const {
            data: quantitiesData,
            error: quantitiesError,
          } = await supabase
            .from("meal_ingredients")
            .select(`
              id,
              meal_id,
              ingredient_tid,
              amount,
              measure
            `)
            .eq("meal_id", mealData.id)
            .in("ingredient_tid", ingredientIds)
            .order("id", { ascending: true });

          if (quantitiesError) {
            console.error(
              "[MEAL DETAIL] Quantities error:",
              quantitiesError
            );
          }

          console.log("[MEAL DETAIL] Meal ID:", mealData.id);
          console.log(
            "[MEAL DETAIL] Ingredient IDs:",
            ingredientIds
          );
          console.log(
            "[MEAL DETAIL] Ingredient records:",
            ingredientsData
          );
          console.log(
            "[MEAL DETAIL] Meal-specific quantity records:",
            quantitiesData
          );

          // 5. Create ingredient lookup.
          const ingredientsById = new Map<number, any>(
            (ingredientsData || []).map((ingredient: any) => [
              Number(ingredient.id),
              ingredient,
            ])
          );

          // 6. Create quantity lookup.
          const quantitiesByIngredientId = new Map<number, any[]>();

          (quantitiesData || []).forEach((quantity: any) => {
            const ingredientId = Number(quantity.ingredient_tid);

            if (!quantitiesByIngredientId.has(ingredientId)) {
              quantitiesByIngredientId.set(ingredientId, []);
            }

            quantitiesByIngredientId
              .get(ingredientId)!
              .push(quantity);
          });

          // 7. Combine ingredients with their meal-specific quantities.
          formattedIngredients = ingredientIds.flatMap(
            (ingredientId) => {
              const ingredient = ingredientsById.get(ingredientId);

              if (!ingredient) {
                return [];
              }

              const quantities =
                quantitiesByIngredientId.get(ingredientId) || [];

              if (quantities.length === 0) {
                return [
                  {
                    id: `ingredient-${ingredientId}`,
                    ingredients: ingredient,
                    amount: null,
                    measure: null,
                  },
                ];
              }

              return quantities.map((quantity: any) => ({
                id: quantity.id,
                ingredients: ingredient,
                amount: quantity.amount,
                measure: quantity.measure,
              }));
            }
          );
        }

        console.log(
          "[MEAL DETAIL] Final formatted ingredients:",
          formattedIngredients
        );

        if (!cancelled) {
          setMeal({
            ...mealData,
            meal_ingredients: formattedIngredients,
          });
        }
      } catch (err) {
        console.error("[MEAL DETAIL] Unexpected error:", err);

        if (!cancelled) {
          setError(t.notFound);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchMealDetail();

    return () => {
      cancelled = true;
    };
  }, [id, t.notFound]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="h-12 w-12 border-t-2 border-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !meal) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center">
        <h2 className="text-2xl font-bold mb-4 italic uppercase">
          {error || t.notFound}
        </h2>

        <button
          onClick={() => router.push(`/${lang}/dashboard`)}
          className="text-orange-500 underline uppercase text-[10px] font-black tracking-widest"
        >
          {t.returnButton}
        </button>
      </div>
    );
  }

  return (
    <main className="bg-[#050505] text-slate-200 min-h-screen flex font-sans">
      <div className="flex-1 overflow-y-auto">
        {/* Hero image */}
        <div className="relative h-[45vh] w-full">
          <img
            src={meal.picture_url || "/api/placeholder/800/400"}
            className="w-full h-full object-cover opacity-40 grayscale hover:grayscale-0 transition-all duration-700"
            alt={meal.name}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-transparent to-transparent" />

          <button
            onClick={() => router.back()}
            className="absolute top-8 left-8 bg-black/40 backdrop-blur-xl p-3 rounded-full hover:bg-orange-600 transition-all border border-white/10"
          >
            <ChevronLeft size={24} className="text-white" />
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-8 -mt-40 relative z-10 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 text-left">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-10">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
              >
                <h1 className="text-7xl font-black text-white mb-6 tracking-tighter leading-none uppercase italic">
                  {meal.name}
                </h1>
              </motion.div>

              {/* Nutrition statistics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                  label={t.calories}
                  val={meal.total_calories}
                  icon={<Flame size={18} />}
                  color="text-orange-500"
                />

                <StatCard
                  label={t.protein}
                  val={meal.total_protein}
                  icon={<Dna size={18} />}
                  color="text-blue-500"
                />

                <StatCard
                  label={t.carbs}
                  val={meal.total_carbs}
                  icon={<Wheat size={18} />}
                  color="text-emerald-500"
                />

                <StatCard
                  label={t.fat}
                  val={meal.total_fat}
                  icon={<Droplets size={18} />}
                  color="text-pink-500"
                />
              </div>

              {/* Preparation instructions */}
              <div className="bg-[#0a0a0a] border border-white/5 rounded-[2.5rem] p-10 shadow-2xl">
                <h2 className="text-2xl font-black text-white mb-8 flex items-center gap-4 uppercase tracking-tighter italic">
                  <UtensilsCrossed
                    className="text-orange-600"
                    size={28}
                  />

                  {t.preparation}
                </h2>

                <div className="text-slate-400 leading-relaxed text-lg whitespace-pre-wrap font-medium">
                  {meal.recipe || t.noInstructions}
                </div>
              </div>
            </div>

            {/* Ingredients sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-[#0a0a0a] border border-white/5 rounded-[2.5rem] p-8 sticky top-8 shadow-2xl">
                <div className="flex items-center gap-3 mb-8">
                  <ShoppingCart
                    size={20}
                    className="text-orange-500"
                  />

                  <h3 className="text-xl font-black text-white uppercase tracking-tighter">
                    {t.ingredientsTitle}
                  </h3>
                </div>

                <div className="space-y-6">
                  {meal.meal_ingredients &&
                  meal.meal_ingredients.length > 0 ? (
                    meal.meal_ingredients.map(
                      (mi: any, idx: number) => (
                        <div
                          key={mi.id ?? `ingredient-row-${idx}`}
                          className="flex gap-4 items-center border-b border-white/5 pb-4 last:border-0 group"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 border border-white/10 flex-shrink-0">
                            <img
                              src={
                                mi.ingredients?.field_media_image ||
                                "/api/placeholder/48/48"
                              }
                              alt={mi.ingredients?.name || ""}
                              className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all"
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-white font-bold text-sm leading-tight group-hover:text-orange-500 transition-colors">
                              {mi.ingredients?.name ||
                                t.unidentifiedResource}
                            </p>

                            {mi.amount != null && mi.measure && (
                              <p className="text-[10px] text-slate-500 uppercase font-black mt-1 tracking-widest">
                                {Number(mi.amount).toLocaleString()}{" "}
                                {mi.measure}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    )
                  ) : (
                    <p className="text-slate-600 text-xs italic uppercase tracking-widest text-center py-10">
                      {t.noData}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function StatCard({
  label,
  val,
  icon,
  color,
}: {
  label: string;
  val: number;
  icon: any;
  color: string;
}) {
  return (
    <div className="bg-[#0a0a0a] border border-white/5 p-6 rounded-[2rem] hover:border-white/10 transition-all text-left">
      <div className={`${color} mb-3`}>{icon}</div>

      <div className="text-3xl font-black text-white">
        {Number(val || 0).toFixed(0)}
      </div>

      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">
        {label}
      </div>
    </div>
  );
}
