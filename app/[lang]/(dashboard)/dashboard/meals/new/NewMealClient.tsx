
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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

export default function NewMealClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const router = useRouter();
  const t = dict.newMeal;

  const [loading, setLoading] = useState(false);
  const [checkingLimit, setCheckingLimit] = useState(true);

  const [allIngredients, setAllIngredients] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [name, setName] = useState("");
  const [pictureUrl, setPictureUrl] = useState("");
  const [recipe, setRecipe] = useState("");

  const [selectedIngredients, setSelectedIngredients] = useState<any[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    validateAccess();
    fetchIngredients();
  }, []);

  // --------------------------------------------------
  // VALIDATE TRAINER ACCESS AND MEAL LIMIT
  // --------------------------------------------------

  const validateAccess = async () => {
    try {
      setCheckingLimit(true);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.push(`/${lang}/login`);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, selected_plan")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      if (profile?.role !== "trainer" && profile?.role !== "admin") {
        router.push(`/${lang}/dashboard`);
        return;
      }

      if (profile?.role === "trainer") {
        const { count, error: countError } = await supabase
          .from("meals")
          .select("*", { count: "exact", head: true })
          .eq("trainer_id", user.id);

        if (countError) throw countError;

        if (profile.selected_plan) {
          const { data: planData, error: planError } = await supabase
            .from("plans")
            .select("meal_limit")
            .eq("id", profile.selected_plan)
            .single();

          if (planError) throw planError;

          if (
            planData &&
            planData.meal_limit !== null &&
            planData.meal_limit !== -1 &&
            (count || 0) >= planData.meal_limit
          ) {
            router.push(`/${lang}/pricing?reason=limit_reached`);
            return;
          }
        }
      }

      setCheckingLimit(false);
    } catch (err) {
      console.error("Access validation error:", err);
      setCheckingLimit(false);
    }
  };

  // --------------------------------------------------
  // FETCH EXISTING INGREDIENTS
  // --------------------------------------------------

  const fetchIngredients = async () => {
    try {
      const { data, error } = await supabase
        .from("ingredients")
        .select("*")
        .order("name", { ascending: true });

      if (error) throw error;

      setAllIngredients(data || []);
    } catch (err) {
      console.error("Error fetching ingredients:", err);
    }
  };

  // --------------------------------------------------
  // INGREDIENT SELECTION
  // --------------------------------------------------

  const addIngredient = (ing: any) => {
    if (selectedIngredients.find((item) => item.id === ing.id)) {
      return;
    }

    setSelectedIngredients((prev) => [
      ...prev,
      {
        ...ing,
        amount: 100,
        measure: "g",
      },
    ]);

    setSearchTerm("");
  };

  const removeIngredient = (id: number) => {
    setSelectedIngredients((prev) =>
      prev.filter((item) => item.id !== id)
    );
  };

  const updateAmount = (id: number, amount: number) => {
    setSelectedIngredients((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, amount }
          : item
      )
    );
  };

  // --------------------------------------------------
  // CALCULATE NUTRITIONAL TOTALS
  // --------------------------------------------------

  const totals = selectedIngredients.reduce(
    (acc, curr) => {
      const mult = (Number(curr.amount) || 0) / 100;

      return {
        cal:
          acc.cal +
          (Number(curr.field_calories_per_100g_kcal) || 0) * mult,

        pro:
          acc.pro +
          (Number(curr.field_protein_per_100g_g) || 0) * mult,

        carb:
          acc.carb +
          (Number(curr.field_carbs_per_100g_g) || 0) * mult,

        fat:
          acc.fat +
          (Number(curr.field_fat_per_100g_g) || 0) * mult,
      };
    },
    {
      cal: 0,
      pro: 0,
      carb: 0,
      fat: 0,
    }
  );

  // --------------------------------------------------
  // SAVE MEAL AND INGREDIENT QUANTITIES
  // --------------------------------------------------

  const handleSave = async () => {
    if (!name.trim() || selectedIngredients.length === 0) {
      alert(t.validationError);
      return;
    }

    if (
      selectedIngredients.some(
        (item) =>
          !Number.isFinite(Number(item.amount)) ||
          Number(item.amount) <= 0
      )
    ) {
      alert("Please enter a valid amount for every ingredient.");
      return;
    }

    setLoading(true);

    let finalImageUrl = pictureUrl;

    try {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authUser) {
        throw new Error("User session not found. Please log in again.");
      }

      // --------------------------------------------------
      // UPLOAD IMAGE IF SELECTED
      // --------------------------------------------------

      if (selectedFile) {
        const fileExt = selectedFile.name.split(".").pop();

        const fileName = `${Date.now()}-${Math.random()
          .toString(36)
          .substring(2, 7)}.${fileExt}`;

        const filePath = `meal-previews/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("meal-images")
          .upload(filePath, selectedFile);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage
          .from("meal-images")
          .getPublicUrl(filePath);

        finalImageUrl = publicUrl;
      }

      // --------------------------------------------------
      // PREPARE MEAL DATA
      // --------------------------------------------------

      const ingredientIds = selectedIngredients.map(
        (item) => Number(item.id)
      );

      // --------------------------------------------------
      // STEP 1: CREATE MEAL AND GET ITS DATABASE ID
      // --------------------------------------------------

      const { data: savedMeal, error: mealError } = await supabase
        .from("meals")
        .insert({
          name: name.trim(),
          trainer_id: authUser.id,
          picture_url: finalImageUrl || null,
          recipe: recipe,
          ingredients: ingredientIds,

          total_calories: Number(totals.cal.toFixed(2)),
          total_protein: Number(totals.pro.toFixed(2)),
          total_carbs: Number(totals.carb.toFixed(2)),
          total_fat: Number(totals.fat.toFixed(2)),
        })
        .select("id")
        .single();

      if (mealError) throw mealError;

      if (!savedMeal?.id) {
        throw new Error("The meal was created, but its ID could not be retrieved.");
      }

      // --------------------------------------------------
      // STEP 2: SAVE INGREDIENT QUANTITIES LINKED TO THIS MEAL
      // --------------------------------------------------

      const ingredientQuantityRows = selectedIngredients.map((item) => ({
        meal_id: savedMeal.id,
        ingredient_tid: Number(item.id),
        amount: Number(item.amount),
        measure: item.measure || "g",
        trainer_id: authUser.id,
      }));

      const {
        error: quantitiesError,
      } = await supabase
        .from("meal_ingredients")
        .insert(ingredientQuantityRows);

      if (quantitiesError) {
        console.error(
          "Error saving meal ingredient quantities:",
          quantitiesError
        );

        // Attempt to remove the meal if its quantities could not be saved.
        const { error: cleanupError } = await supabase
          .from("meals")
          .delete()
          .eq("id", savedMeal.id);

        if (cleanupError) {
          console.error("Could not clean up incomplete meal:", cleanupError);
        }

        throw new Error(
          `The ingredient quantities could not be saved: ${quantitiesError.message}`
        );
      }

      // --------------------------------------------------
      // SUCCESS
      // --------------------------------------------------

      router.push(`/${lang}/dashboard/meals`);
      router.refresh();

    } catch (err: any) {
      console.error("Error creating meal:", err);

      alert(
        err.message || "An error occurred while creating the meal."
      );
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (checkingLimit) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="h-10 w-10 text-orange-500 animate-spin mb-4" />

        <p className="animate-pulse font-black tracking-widest text-[10px] uppercase">
          {t.verifying}
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // INGREDIENT SEARCH
  // --------------------------------------------------

  const filteredSearch = allIngredients
    .filter(
      (i) =>
        i.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !selectedIngredients.find((s) => s.id === i.id)
    )
    .slice(0, 5);

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <main className="bg-[#050505] text-white min-h-screen flex">
      <div className="flex-1 flex flex-col h-screen overflow-hidden">

        {/* HEADER */}

        <header className="p-6 border-b border-slate-800 flex justify-between items-center bg-[#0b0b0b]">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-slate-800 rounded-full transition-colors"
            >
              <ChevronLeft className="text-slate-500" />
            </button>

            <h1 className="text-xl font-black uppercase italic tracking-tighter">
              {t.title}
            </h1>
          </div>

          <button
            onClick={handleSave}
            disabled={loading}
            className="bg-orange-600 hover:bg-orange-500 disabled:opacity-30 px-6 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 shadow-lg shadow-orange-900/20 transition-all active:scale-95"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <Save size={16} />
            )}

            {loading ? t.saving : t.saveButton}
          </button>
        </header>

        {/* MAIN CONTENT */}

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* LEFT COLUMN */}

            <div className="lg:col-span-2 space-y-6">

              {/* BASIC DETAILS */}

              <section className="bg-[#0b0b0b] border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 mb-2 text-orange-500 font-bold uppercase text-[10px] tracking-widest">
                  <Info size={14} />
                  {t.basicDetails}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  {/* NAME */}

                  <div className="text-left">
                    <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                      {t.nameLabel}
                    </label>

                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className="w-full bg-black border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm transition-all"
                    />
                  </div>

                  {/* IMAGE */}

                  <div className="text-left">
                    <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                      {t.imageLabel}
                    </label>

                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        id="meal-upload"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];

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
                            : t.imageSelect}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* IMAGE PREVIEW */}

                {pictureUrl && (
                  <div className="relative h-40 w-full rounded-xl overflow-hidden border border-slate-800 group">
                    <img
                      src={pictureUrl}
                      alt="Meal preview"
                      className="w-full h-full object-cover"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        if (pictureUrl.startsWith("blob:")) {
                          URL.revokeObjectURL(pictureUrl);
                        }

                        setSelectedFile(null);
                        setPictureUrl("");
                      }}
                      className="absolute top-2 right-2 p-2 bg-black/60 backdrop-blur-md rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={14} className="text-red-500" />
                    </button>
                  </div>
                )}

                {/* RECIPE */}

                <div className="text-left">
                  <label className="block text-[9px] font-black text-slate-500 uppercase mb-2">
                    {t.recipeLabel}
                  </label>

                  <textarea
                    rows={4}
                    value={recipe}
                    onChange={(e) => setRecipe(e.target.value)}
                    placeholder={t.recipePlaceholder}
                    className="w-full bg-black border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm transition-all resize-none"
                  />
                </div>
              </section>

              {/* INGREDIENTS */}

              <section className="bg-[#0b0b0b] border border-slate-800 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-2 text-orange-500 font-bold uppercase text-[10px] tracking-widest">
                    <Utensils size={14} />
                    {t.ingredientTitle}
                  </div>

                  {/* INGREDIENT SEARCH */}

                  <div className="relative w-full sm:w-64">
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                      size={14}
                    />

                    <input
                      type="text"
                      placeholder={t.ingredientPlaceholder}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-black border border-slate-800 rounded-lg py-2 pl-9 pr-4 text-xs outline-none focus:border-orange-500"
                    />

                    {searchTerm && (
                      <div className="absolute top-full left-0 w-full mt-2 bg-[#1a1a1a] border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                        {filteredSearch.length > 0 ? (
                          filteredSearch.map((ing) => (
                            <button
                              type="button"
                              key={ing.id}
                              onClick={() => addIngredient(ing)}
                              className="w-full text-left px-4 py-3 text-xs hover:bg-orange-500/10 hover:text-orange-500 transition-colors border-b border-slate-800 last:border-0"
                            >
                              {ing.name}
                            </button>
                          ))
                        ) : (
                          <p className="px-4 py-3 text-xs text-slate-500">
                            No ingredients found.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* SELECTED INGREDIENTS */}

                <div className="space-y-3">
                  {selectedIngredients.length === 0 ? (
                    <div className="py-10 text-center border-2 border-dashed border-slate-800 rounded-xl text-slate-600 text-[10px] uppercase font-bold italic tracking-widest">
                      {t.noIngredients}
                    </div>
                  ) : (
                    selectedIngredients.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-4 bg-black border border-slate-800 p-3 rounded-xl"
                      >
                        <div className="flex-1 text-left">
                          <p className="text-xs font-bold text-slate-200">
                            {item.name}
                          </p>

                          <p className="text-[9px] text-slate-500 uppercase tracking-tighter">
                            {item.field_calories_per_100g_kcal} kcal / 100g
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            value={item.amount}
                            onChange={(e) =>
                              updateAmount(
                                item.id,
                                Number(e.target.value)
                              )
                            }
                            className="w-20 bg-[#111] border border-slate-800 rounded-lg px-2 py-1 text-xs text-center text-orange-500 font-bold outline-none"
                          />

                          <span className="text-[10px] text-slate-500 font-bold uppercase">
                            g
                          </span>

                          <button
                            type="button"
                            onClick={() => removeIngredient(item.id)}
                            className="p-2 text-slate-600 hover:text-red-500 transition-colors"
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

            {/* RIGHT COLUMN: MACRO SUMMARY */}

            <div className="space-y-6">
              <section className="bg-orange-600 rounded-2xl p-6 shadow-2xl shadow-orange-900/20 relative overflow-hidden text-left">
                <div className="relative z-10">
                  <h3 className="text-[10px] font-black uppercase text-orange-200 tracking-widest mb-6 italic">
                    {t.macroSummary}
                  </h3>

                  <div className="space-y-6">

                    {/* CALORIES */}

                    <div className="flex justify-between items-end border-b border-orange-500 pb-2">
                      <span className="text-xs font-bold uppercase text-orange-100 flex items-center gap-2">
                        <Flame size={16} />
                        {t.calories}
                      </span>

                      <span className="text-2xl font-black italic">
                        {Math.round(totals.cal)}
                        <small className="text-[10px] uppercase opacity-60 font-normal">
                          {" "}kcal
                        </small>
                      </span>
                    </div>

                    {/* PROTEIN */}

                    <div className="grid grid-cols-1 gap-3">
                      <div className="flex justify-between items-center bg-orange-700/30 p-3 rounded-xl border border-orange-400/20">
                        <span className="text-[10px] font-black uppercase text-orange-100 flex items-center gap-2">
                          <Dna size={14} />
                          {t.protein}
                        </span>

                        <span className="text-sm font-black">
                          {totals.pro.toFixed(1)}g
                        </span>
                      </div>

                      {/* CARBS */}

                      <div className="flex justify-between items-center bg-orange-700/30 p-3 rounded-xl border border-orange-400/20">
                        <span className="text-[10px] font-black uppercase text-orange-100">
                          {t.carbs}
                        </span>

                        <span className="text-sm font-black">
                          {totals.carb.toFixed(1)}g
                        </span>
                      </div>

                      {/* FAT */}

                      <div className="flex justify-between items-center bg-orange-700/30 p-3 rounded-xl border border-orange-400/20">
                        <span className="text-[10px] font-black uppercase text-orange-100">
                          {t.fat}
                        </span>

                        <span className="text-sm font-black">
                          {totals.fat.toFixed(1)}g
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="absolute -bottom-4 -right-4 opacity-10 rotate-12">
                  <Utensils size={120} />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
