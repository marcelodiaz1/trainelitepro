
"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

import {
  ChevronLeft,
  Save,
  Trash2,
  Search,
  Flame,
  Dna,
  Utensils,
  Info,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function EditMealClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const router = useRouter();
  const params = useParams();

  const rawId = params.id;
  const mealId = Array.isArray(rawId) ? rawId[0] : rawId;

  const t = dict.editMeal;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [allIngredients, setAllIngredients] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [name, setName] = useState("");
  const [pictureUrl, setPictureUrl] = useState("");
  const [recipe, setRecipe] = useState("");

  const [mealTrainerId, setMealTrainerId] = useState<string | null>(null);

  const [selectedIngredients, setSelectedIngredients] = useState<any[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // --------------------------------------------------
  // LOAD MEAL, INGREDIENTS AND THEIR QUANTITIES
  // --------------------------------------------------

  useEffect(() => {
    if (!mealId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadData = async () => {
      setLoading(true);

      try {
        const [
          { data: ingredients, error: ingredientsError },
          { data: meal, error: mealError },
        ] = await Promise.all([
          supabase
            .from("ingredients")
            .select("*")
            .order("name", { ascending: true }),

          supabase
            .from("meals")
            .select("*")
            .eq("id", mealId)
            .single(),
        ]);

        if (ingredientsError) throw ingredientsError;
        if (mealError) throw mealError;
        if (!meal) throw new Error("Meal not found.");

        if (cancelled) return;

        const catalogue = ingredients || [];

        setAllIngredients(catalogue);
        setName(meal.name || "");
        setPictureUrl(meal.picture_url || "");
        setRecipe(meal.recipe || "");
        setMealTrainerId(meal.trainer_id || null);

        // meals.ingredients contains ingredient IDs.
        const ingredientIds: number[] = Array.isArray(meal.ingredients)
          ? meal.ingredients.map((id: any) => Number(id))
          : [];

        // Load quantities belonging ONLY to this meal.
        const {
          data: quantityRows,
          error: quantityError,
        } = await supabase
          .from("meal_ingredients")
          .select(`
            id,
            meal_id,
            ingredient_tid,
            amount,
            measure
          `)
          .eq("meal_id", meal.id)
          .order("id", { ascending: true });

        if (quantityError) throw quantityError;

        if (cancelled) return;

        // Match each quantity row to its ingredient ID.
        const quantitiesByIngredient = new Map<number, any>();

        (quantityRows || []).forEach((row: any) => {
          const ingredientId = Number(row.ingredient_tid);

          if (Number.isFinite(ingredientId)) {
            quantitiesByIngredient.set(ingredientId, row);
          }
        });

        const existingIngredients = ingredientIds
          .map((ingredientId) => {
            const ingredient = catalogue.find(
              (item: any) =>
                Number(item.id) === ingredientId
            );

            if (!ingredient) return null;

            const quantity = quantitiesByIngredient.get(ingredientId);

            return {
              ...ingredient,

              // Use the quantity stored for this specific meal.
              // Fall back to 100g only if no linked quantity exists.
              amount:
                quantity?.amount !== null &&
                quantity?.amount !== undefined
                  ? Number(quantity.amount)
                  : 100,

              measure: quantity?.measure || "g",

              // Keep the relationship row ID available.
              mealIngredientId: quantity?.id ?? null,
            };
          })
          .filter(Boolean);

        setSelectedIngredients(existingIngredients);
      } catch (error: any) {
        console.error("Error loading meal:", error);

        if (!cancelled) {
          alert(error.message || "Unable to load meal data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [mealId]);

  // --------------------------------------------------
  // INGREDIENT SEARCH
  // --------------------------------------------------

  const filteredSearch = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    if (!term) return [];

    return allIngredients
      .filter((ingredient) => {
        const ingredientName = String(
          ingredient.name || ""
        ).toLowerCase();

        const alreadySelected = selectedIngredients.some(
          (selected) =>
            Number(selected.id) === Number(ingredient.id)
        );

        return ingredientName.includes(term) && !alreadySelected;
      })
      .slice(0, 5);
  }, [allIngredients, searchTerm, selectedIngredients]);

  // --------------------------------------------------
  // ADD INGREDIENT
  // --------------------------------------------------

  const addIngredient = (ingredient: any) => {
    const alreadySelected = selectedIngredients.some(
      (item) => Number(item.id) === Number(ingredient.id)
    );

    if (alreadySelected) return;

    setSelectedIngredients((current) => [
      ...current,
      {
        ...ingredient,
        amount: 100,
        measure: "g",
        mealIngredientId: null,
      },
    ]);

    setSearchTerm("");
  };

  // --------------------------------------------------
  // REMOVE INGREDIENT
  // --------------------------------------------------

  const removeIngredient = (ingredientId: number) => {
    setSelectedIngredients((current) =>
      current.filter(
        (item) => Number(item.id) !== Number(ingredientId)
      )
    );
  };

  // --------------------------------------------------
  // UPDATE QUANTITY
  // --------------------------------------------------

  const updateAmount = (ingredientId: number, amount: number) => {
    setSelectedIngredients((current) =>
      current.map((item) =>
        Number(item.id) === Number(ingredientId)
          ? {
              ...item,
              amount: Number.isFinite(amount)
                ? Math.max(0, amount)
                : 0,
            }
          : item
      )
    );
  };

  // --------------------------------------------------
  // CALCULATE NUTRITION
  // --------------------------------------------------

  const totals = useMemo(() => {
    return selectedIngredients.reduce(
      (acc, ingredient) => {
        const multiplier =
          (Number(ingredient.amount) || 0) / 100;

        return {
          cal:
            acc.cal +
            (Number(
              ingredient.field_calories_per_100g_kcal
            ) || 0) *
              multiplier,

          pro:
            acc.pro +
            (Number(
              ingredient.field_protein_per_100g_g
            ) || 0) *
              multiplier,

          carb:
            acc.carb +
            (Number(
              ingredient.field_carbs_per_100g_g
            ) || 0) *
              multiplier,

          fat:
            acc.fat +
            (Number(
              ingredient.field_fat_per_100g_g
            ) || 0) *
              multiplier,
        };
      },
      {
        cal: 0,
        pro: 0,
        carb: 0,
        fat: 0,
      }
    );
  }, [selectedIngredients]);

  // --------------------------------------------------
  // SAVE MEAL AND INGREDIENT QUANTITIES
  // --------------------------------------------------

  const handleUpdate = async () => {
    if (!name.trim() || selectedIngredients.length === 0) {
      alert(t.missingData);
      return;
    }

    if (!mealId) {
      alert("Invalid meal ID.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authUser) {
        throw new Error(
          "User session not found. Please log in again."
        );
      }

      let finalImageUrl = pictureUrl || null;

      // Upload a new image only when one has been selected.
      if (selectedFile) {
        const fileExt =
          selectedFile.name.split(".").pop()?.toLowerCase() || "jpg";

        const fileName = `${Date.now()}-${Math.random()
          .toString(36)
          .substring(2, 7)}.${fileExt}`;

        const filePath = `meal-previews/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("meal-images")
          .upload(filePath, selectedFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage
          .from("meal-images")
          .getPublicUrl(filePath);

        finalImageUrl = publicUrl;
      }

      // Ingredient IDs for meals.ingredients.
      const ingredientIds = selectedIngredients.map((item) =>
        Number(item.id)
      );

      // Update the main meal record.
      const {
        data: updatedMeal,
        error: updateError,
      } = await supabase
        .from("meals")
        .update({
          name: name.trim(),
          picture_url: finalImageUrl,
          recipe,
          ingredients: ingredientIds,

          total_calories: Number(totals.cal.toFixed(2)),
          total_protein: Number(totals.pro.toFixed(2)),
          total_carbs: Number(totals.carb.toFixed(2)),
          total_fat: Number(totals.fat.toFixed(2)),
        })
        .eq("id", mealId)
        .select("id")
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updatedMeal) {
        throw new Error(
          "The meal could not be updated. Check your permissions or whether the meal still exists."
        );
      }

      // Remove only the quantity rows belonging to this meal.
      // Never delete by ingredient_tid alone because ingredients
      // can be shared by multiple meals.
      const {
        error: deleteQuantitiesError,
      } = await supabase
        .from("meal_ingredients")
        .delete()
        .eq("meal_id", updatedMeal.id);

      if (deleteQuantitiesError) {
        throw deleteQuantitiesError;
      }

      // Reinsert the current ingredient quantities with this meal's ID.
      const quantityRows = selectedIngredients.map((item) => ({
        meal_id: updatedMeal.id,
        ingredient_tid: Number(item.id),
        amount: Number(item.amount) || 0,
        measure: item.measure || "g",
        trainer_id: mealTrainerId || authUser.id,
      }));

      const {
        error: insertQuantitiesError,
      } = await supabase
        .from("meal_ingredients")
        .insert(quantityRows);

      if (insertQuantitiesError) {
        throw insertQuantitiesError;
      }

      router.push(`/${lang}/dashboard/meals/${mealId}`);
      router.refresh();
    } catch (error: any) {
      console.error("Error updating meal:", error);

      alert(
        error.message || "Unable to update meal."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="bg-[#050505] min-h-screen flex items-center justify-center">
        <Loader2
          className="animate-spin text-orange-500"
          size={28}
        />
      </div>
    );
  }

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <main className="bg-[#050505] text-white min-h-screen flex">
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">

        {/* HEADER */}

        <header className="p-6 border-b border-slate-800 flex justify-between items-center bg-[#0b0b0b]">
          <div className="flex items-center gap-4 min-w-0">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-slate-800 rounded-full transition-colors"
              type="button"
            >
              <ChevronLeft className="text-slate-500" />
            </button>

            <h1 className="text-xl font-black uppercase italic tracking-tighter truncate">
              {t.header}: {name}
            </h1>
          </div>

          <button
            onClick={handleUpdate}
            disabled={saving}
            type="button"
            className="bg-orange-600 hover:bg-orange-500 disabled:opacity-30 px-6 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-orange-900/20"
          >
            {saving ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <Save size={16} />
            )}

            {saving ? t.updating : t.updateButton}
          </button>
        </header>

        {/* MAIN CONTENT */}

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">

            {/* LEFT COLUMN */}

            <div className="lg:col-span-2 space-y-6">

              {/* IMAGE PREVIEW */}

              <section className="bg-[#0b0b0b] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl relative h-64 group">
                <img
                  src={
                    pictureUrl ||
                    "https://images.unsplash.com/photo-1490645935967-10de6ba17061?q=80&w=2053"
                  }
                  className="w-full h-full object-cover opacity-40 grayscale group-hover:grayscale-0 transition-all duration-700"
                  alt="Meal Preview"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0b] via-transparent to-transparent" />

                <div className="absolute bottom-6 left-6">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-500 mb-2 block">
                    {t.visualReference}
                  </span>

                  <h2 className="text-3xl font-black uppercase italic tracking-tighter">
                    {name || t.unnamed}
                  </h2>
                </div>
              </section>

              {/* BASIC DETAILS */}

              <section className="bg-[#0b0b0b] border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 mb-2 text-orange-500 font-bold uppercase text-[10px] tracking-widest">
                  <Info size={14} />
                  {t.basicDetails}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                      {t.mealNameLabel}
                    </label>

                    <input
                      type="text"
                      value={name}
                      onChange={(event) =>
                        setName(event.target.value)
                      }
                      className="w-full bg-black border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                      {t.changeImage}
                    </label>

                    <input
                      type="file"
                      accept="image/*"
                      id="meal-upload"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];

                        if (file) {
                          setSelectedFile(file);
                          setPictureUrl(URL.createObjectURL(file));
                        }
                      }}
                    />

                    <label
                      htmlFor="meal-upload"
                      className={`flex items-center justify-center gap-3 w-full bg-black border-2 border-dashed rounded-xl px-4 py-[11px] cursor-pointer transition-all ${
                        selectedFile
                          ? "border-orange-600 text-orange-500"
                          : "border-slate-800 text-slate-500 hover:border-slate-700"
                      }`}
                    >
                      <ImageIcon size={16} />

                      <span className="text-[10px] font-black uppercase tracking-widest truncate">
                        {selectedFile
                          ? selectedFile.name
                          : t.selectImage}
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                    {t.recipeLabel}
                  </label>

                  <textarea
                    rows={6}
                    value={recipe}
                    onChange={(event) =>
                      setRecipe(event.target.value)
                    }
                    className="w-full bg-black border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm resize-none transition-all"
                  />
                </div>
              </section>

              {/* INGREDIENTS */}

              <section className="bg-[#0b0b0b] border border-slate-800 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-2 text-orange-500 font-bold uppercase text-[10px] tracking-widest">
                    <Utensils size={14} />
                    {t.ingredientMix}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                      size={14}
                    />

                    <input
                      type="text"
                      placeholder={t.addIngredientPlaceholder}
                      value={searchTerm}
                      onChange={(event) =>
                        setSearchTerm(event.target.value)
                      }
                      className="w-full bg-black border border-slate-800 rounded-lg py-2 pl-9 pr-4 text-xs outline-none focus:border-orange-500"
                    />

                    {searchTerm.trim() && (
                      <div className="absolute top-full left-0 right-0 mt-2 bg-[#151515] border border-slate-700 rounded-xl overflow-hidden shadow-2xl z-30">
                        {filteredSearch.length > 0 ? (
                          filteredSearch.map((ingredient) => (
                            <button
                              key={ingredient.id}
                              type="button"
                              onClick={() =>
                                addIngredient(ingredient)
                              }
                              className="w-full text-left px-4 py-3 hover:bg-orange-600/10 border-b border-slate-800 last:border-0 transition-colors flex items-center justify-between gap-3"
                            >
                              <span className="text-xs font-bold text-slate-200">
                                {ingredient.name}
                              </span>

                              <span className="text-[9px] text-orange-500 font-black uppercase">
                                + Add
                              </span>
                            </button>
                          ))
                        ) : (
                          <p className="px-4 py-3 text-xs text-slate-500">
                            {t.noSearchResults || "No ingredients found."}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* SELECTED INGREDIENTS */}

                <div className="space-y-3">
                  {selectedIngredients.length === 0 ? (
                    <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center">
                      <Utensils
                        size={24}
                        className="mx-auto mb-3 text-slate-700"
                      />

                      <p className="text-xs text-slate-500">
                        {t.noIngredients || t.missingData}
                      </p>
                    </div>
                  ) : (
                    selectedIngredients.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-4 bg-black border border-slate-800 p-3 rounded-xl"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-200 truncate">
                            {item.name}
                          </p>

                          <p className="text-[10px] text-slate-500 mt-1">
                            {Number(
                              item.field_calories_per_100g_kcal
                            ) || 0}{" "}
                            kcal / 100g
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            value={item.amount}
                            onChange={(event) =>
                              updateAmount(
                                item.id,
                                Number(event.target.value)
                              )
                            }
                            className="w-20 bg-[#111] border border-slate-800 rounded-lg px-2 py-1 text-xs text-center text-orange-500 font-bold outline-none focus:border-orange-500"
                          />

                          <span className="text-[10px] text-slate-500">
                            {item.measure || "g"}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              removeIngredient(item.id)
                            }
                            className="p-2 text-slate-600 hover:text-red-500 transition-colors"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* NUTRITION SUMMARY */}

            <div className="space-y-6">
              <section className="bg-orange-600 rounded-2xl p-6 shadow-2xl shadow-orange-900/20 relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-[10px] font-black uppercase text-orange-200 tracking-widest mb-6 italic">
                    {t.mealSummary}
                  </h3>

                  <div className="space-y-6">
                    <div className="flex justify-between items-end border-b border-orange-500 pb-2">
                      <span className="text-xs font-bold uppercase text-orange-100 flex items-center gap-2">
                        <Flame size={16} />
                        {t.calories}
                      </span>

                      <span className="text-2xl font-black italic">
                        {Math.round(totals.cal)}{" "}
                        <small className="text-[10px] uppercase opacity-60 font-normal">
                          kcal
                        </small>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <SummaryRow
                        label={t.protein}
                        value={`${totals.pro.toFixed(1)}g`}
                        icon={<Dna size={14} />}
                      />

                      <SummaryRow
                        label={t.carbs}
                        value={`${totals.carb.toFixed(1)}g`}
                      />

                      <SummaryRow
                        label={t.fat}
                        value={`${totals.fat.toFixed(1)}g`}
                      />
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

// --------------------------------------------------
// NUTRITION SUMMARY ROW
// --------------------------------------------------

function SummaryRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: any;
}) {
  return (
    <div className="flex justify-between items-center bg-orange-700/30 p-3 rounded-xl border border-orange-400/20">
      <span className="text-[10px] font-black uppercase text-orange-100 flex items-center gap-2">
        {icon}
        {label}
      </span>

      <span className="text-sm font-black">{value}</span>
    </div>
  );
}
