
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  DragDropContext,
  Draggable,
  DropResult,
} from "@hello-pangea/dnd";
import { StrictModeDroppable } from "@/components/dashboard/StrictModeDroppable";
import {
  ChevronLeft,
  Save,
  GripVertical,
  Trash2,
  Search,
  Flame,
  Dna,
  Loader2,
} from "lucide-react";
import LocalizedLink from "@/components/LocalizedLink";

// --------------------------------------------------
// Interfaces
// --------------------------------------------------

interface Meal {
  id: string;
  instanceId: string;
  title: string;
  calories: number;
  protein: string;
}

interface DaySchedule {
  day: string;
  meals: Meal[];
}

interface MealPlanFormData {
  title: string;
  trainee_id: string;
  duration: string;
  schedule: DaySchedule[];
}

interface MealIngredientRow {
  id: number;
  meal_id: number;
  ingredient_tid: number;
  amount: number;
  measure: string;
  ingredients:
    | {
        field_calories_per_100g_kcal: number | null;
        field_protein_per_100g_g: number | null;
      }
    | {
        field_calories_per_100g_kcal: number | null;
        field_protein_per_100g_g: number | null;
      }[]
    | null;
}

// --------------------------------------------------
// Supabase
// --------------------------------------------------

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// --------------------------------------------------
// Nutrition calculations
// --------------------------------------------------

const getMealStats = (mealIngredients: MealIngredientRow[] = []) => {
  let totalCalories = 0;
  let totalProtein = 0;

  mealIngredients.forEach((item) => {
    const ingredient = Array.isArray(item.ingredients)
      ? item.ingredients[0]
      : item.ingredients;

    if (!ingredient) return;

    const multiplier = (Number(item.amount) || 0) / 100;

    totalCalories +=
      (Number(ingredient.field_calories_per_100g_kcal) || 0) *
      multiplier;

    totalProtein +=
      (Number(ingredient.field_protein_per_100g_g) || 0) *
      multiplier;
  });

  return {
    calories: Math.round(totalCalories),
    protein: totalProtein.toFixed(1),
  };
};

// --------------------------------------------------
// Component
// --------------------------------------------------

export default function NewMealPlanClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const router = useRouter();
  const t = dict.mealPlanCreate;

  const [loading, setLoading] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);

  const [trainees, setTrainees] = useState<any[]>([]);
  const [availableMeals, setAvailableMeals] = useState<Meal[]>([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<MealPlanFormData>({
    title: "",
    trainee_id: "",
    duration: "weekly",
    schedule: [],
  });

  // --------------------------------------------------
  // Initialize page
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const initializePage = async () => {
      setCheckingAccess(true);
      setDataLoading(true);
      setError(null);

      try {
        // Get authenticated user
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authUser) {
          if (!cancelled) {
            router.replace(`/${lang}/login`);
          }
          return;
        }

        if (cancelled) return;

        // Get user profile
        const {
          data: currentUser,
          error: userError,
        } = await supabase
          .from("users")
          .select("id, role, selected_plan")
          .eq("id", authUser.id)
          .single();

        if (userError) throw userError;

        if (!currentUser) {
          throw new Error("User profile not found.");
        }

        if (cancelled) return;

        setTrainerId(currentUser.id);

        // Initialize weekly schedule
        setFormData((previous) => ({
          ...previous,
          schedule: (t.days || []).map((dayName: string) => ({
            day: dayName,
            meals: [],
          })),
        }));

        // --------------------------------------------------
        // Fetch trainees
        // --------------------------------------------------

        let traineeQuery = supabase
          .from("users")
          .select("id, first_name, last_name")
          .eq("role", "trainee");

        if (currentUser.role !== "admin") {
          traineeQuery = traineeQuery.eq(
            "trainer_id",
            currentUser.id
          );
        }

        const {
          data: users,
          error: traineesError,
        } = await traineeQuery.order("first_name", {
          ascending: true,
        });

        if (traineesError) throw traineesError;

        if (cancelled) return;

        setTrainees(users || []);

        // --------------------------------------------------
        // Fetch meals
        // --------------------------------------------------

        const {
          data: mealsData,
          error: mealsError,
        } = await supabase
          .from("meals")
          .select("id, name, ingredients")
          .order("name", { ascending: true });

        if (mealsError) throw mealsError;

        if (cancelled) return;

        if (!mealsData || mealsData.length === 0) {
          setAvailableMeals([]);
          return;
        }

        const mealIds = mealsData.map((meal: any) =>
          Number(meal.id)
        );

        // Fetch quantities using meal_id, not meal_ingredients.id.
        const {
          data: ingredientRows,
          error: ingredientsError,
        } = await supabase
          .from("meal_ingredients")
          .select(`
            id,
            meal_id,
            ingredient_tid,
            amount,
            measure,
            ingredients (
              field_calories_per_100g_kcal,
              field_protein_per_100g_g
            )
          `)
          .in("meal_id", mealIds);

        if (ingredientsError) throw ingredientsError;

        if (cancelled) return;

        const typedRows = (ingredientRows ||
          []) as unknown as MealIngredientRow[];

        const ingredientsByMeal: Record<
          number,
          MealIngredientRow[]
        > = {};

        typedRows.forEach((item) => {
          const mealId = Number(item.meal_id);

          if (!ingredientsByMeal[mealId]) {
            ingredientsByMeal[mealId] = [];
          }

          ingredientsByMeal[mealId].push(item);
        });

        const processedMeals: Meal[] = mealsData.map(
          (meal: any) => {
            const mealId = Number(meal.id);

            const ingredientIds: number[] = Array.isArray(
              meal.ingredients
            )
              ? meal.ingredients.map(Number)
              : [];

            const matchingIngredients = (
              ingredientsByMeal[mealId] || []
            ).filter((item) =>
              ingredientIds.includes(
                Number(item.ingredient_tid)
              )
            );

            const stats = getMealStats(matchingIngredients);

            return {
              id: String(meal.id),
              instanceId: "",
              title: meal.name,
              calories: stats.calories,
              protein: stats.protein,
            };
          }
        );

        if (cancelled) return;

        setAvailableMeals(processedMeals);
      } catch (err: any) {
        console.error("[MEAL PLAN CREATE]", err);

        if (!cancelled) {
          setError(
            err?.message || "Unable to initialize meal plan."
          );
        }
      } finally {
        if (!cancelled) {
          setCheckingAccess(false);
          setDataLoading(false);
        }
      }
    };

    initializePage();

    return () => {
      cancelled = true;
    };
  }, [lang, router, t.days]);

  // --------------------------------------------------
  // Filter meals
  // --------------------------------------------------

  const filteredMeals = availableMeals.filter((meal) =>
    meal.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // --------------------------------------------------
  // Drag and drop
  // --------------------------------------------------

  const onDragEnd = (result: DropResult) => {
    const { source, destination } = result;

    if (!destination) return;

    setFormData((previous) => {
      const newSchedule = previous.schedule.map((day) => ({
        ...day,
        meals: [...day.meals],
      }));

      // Library -> Day
      if (
        source.droppableId === "available-meals" &&
        destination.droppableId !== "available-meals"
      ) {
        const mealToAdd = filteredMeals[source.index];

        if (!mealToAdd) return previous;

        const targetDayIndex = newSchedule.findIndex(
          (day) => day.day === destination.droppableId
        );

        if (targetDayIndex === -1) return previous;

        newSchedule[targetDayIndex].meals.splice(
          destination.index,
          0,
          {
            ...mealToAdd,
            instanceId: `${mealToAdd.id}-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 9)}`,
          }
        );
      }

      // Day -> Day
      else if (
        source.droppableId !== "available-meals" &&
        destination.droppableId !== "available-meals"
      ) {
        const sourceIndex = newSchedule.findIndex(
          (day) => day.day === source.droppableId
        );

        const destinationIndex = newSchedule.findIndex(
          (day) => day.day === destination.droppableId
        );

        if (sourceIndex === -1 || destinationIndex === -1) {
          return previous;
        }

        const [movedMeal] = newSchedule[sourceIndex].meals.splice(
          source.index,
          1
        );

        if (!movedMeal) return previous;

        newSchedule[destinationIndex].meals.splice(
          destination.index,
          0,
          movedMeal
        );
      }

      return {
        ...previous,
        schedule: newSchedule,
      };
    });
  };

  // --------------------------------------------------
  // Remove meal
  // --------------------------------------------------

  const removeMeal = (dayName: string, index: number) => {
    setFormData((previous) => ({
      ...previous,
      schedule: previous.schedule.map((day) => {
        if (day.day !== dayName) return day;

        const meals = [...day.meals];
        meals.splice(index, 1);

        return { ...day, meals };
      }),
    }));
  };

  // --------------------------------------------------
  // Save meal plan
  // --------------------------------------------------

  const handleSave = async () => {
    if (!trainerId || loading) return;

    if (!formData.title.trim()) {
      setError("Please enter a meal plan title.");
      return;
    }

    if (!formData.trainee_id) {
      setError("Please select a trainee.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const allMealIds = Array.from(
        new Set(
          formData.schedule.flatMap((day) =>
            day.meals.map((meal) => Number(meal.id))
          )
        )
      );

      const { error: saveError } = await supabase
        .from("meal_plans")
        .insert({
          title: formData.title.trim(),
          trainee_id: formData.trainee_id,
          trainer_id: trainerId,
          duration: formData.duration,
          schedule: formData.schedule,
          all_meal_ids: allMealIds,
        });

      if (saveError) throw saveError;

      router.push(`/${lang}/dashboard/meal-plans`);
    } catch (err: any) {
      console.error("[MEAL PLAN SAVE]", err);

      setError(
        err?.message || "Unable to save meal plan."
      );

      setLoading(false);
    }
  };

  // --------------------------------------------------
  // Loading screen
  // --------------------------------------------------

  if (checkingAccess) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="h-10 w-10 text-orange-500 animate-spin mb-4" />

        <p className="animate-pulse font-medium tracking-widest text-[10px] uppercase">
          {t.verifying}
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // Main UI
  // --------------------------------------------------

  return (
    <main className="bg-[#050505] text-white min-h-screen flex h-screen overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden">

        <header className="p-6 border-b border-slate-800 flex justify-between items-center bg-[#0b0b0b]">
          <div className="flex items-center gap-4">
            <LocalizedLink href={`/${lang}/dashboard/meal-plans`}>
              <ChevronLeft className="text-slate-500 hover:text-white transition-colors" />
            </LocalizedLink>

            <h1 className="text-xl font-black uppercase italic tracking-tighter">
              {t.title}
            </h1>
          </div>

          <button
            onClick={handleSave}
            disabled={
              loading ||
              !formData.title.trim() ||
              !formData.trainee_id
            }
            className="bg-orange-600 hover:bg-orange-500 disabled:opacity-30 px-6 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition-all shadow-lg shadow-orange-600/20"
          >
            {loading ? (
              <Loader2 className="animate-spin h-4 w-4" />
            ) : (
              <Save size={16} />
            )}

            {loading ? t.saving : t.savePlan}
          </button>
        </header>

        <div className="flex-1 flex overflow-hidden">
          <DragDropContext onDragEnd={onDragEnd}>

            {/* Meal Library */}
            <div className="w-80 border-r border-slate-800 bg-[#080808] flex flex-col">
              <div className="p-4 border-b border-slate-800">
                <div className="relative">
                  <Search
                    className="absolute left-3 top-3 text-slate-600"
                    size={14}
                  />

                  <input
                    value={searchTerm}
                    onChange={(event) =>
                      setSearchTerm(event.target.value)
                    }
                    placeholder={t.searchPlaceholder}
                    className="w-full bg-black border border-slate-800 rounded-lg py-2 pl-9 pr-4 text-xs outline-none focus:border-orange-500 transition-colors"
                  />
                </div>
              </div>

              <StrictModeDroppable
                droppableId="available-meals"
                isDropDisabled={true}
              >
                {(provided) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar"
                  >
                    <p className="text-[10px] font-black text-slate-500 uppercase mb-4 tracking-widest text-left">
                      {t.library}
                    </p>

                    {dataLoading ? (
                      <div className="flex justify-center py-10">
                        <Loader2 className="w-4 h-4 text-orange-500 animate-spin" />
                      </div>
                    ) : (
                      filteredMeals.map((meal, index) => (
                        <Draggable
                          key={`lib-${meal.id}`}
                          draggableId={`lib-${meal.id}`}
                          index={index}
                        >
                          {(provided) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className="bg-[#111] border border-slate-800 p-3 rounded-xl flex items-center gap-3 group hover:border-orange-500/50 transition-all cursor-grab active:cursor-grabbing shadow-lg"
                            >
                              <GripVertical
                                size={14}
                                className="text-slate-700"
                              />

                              <div className="flex-1 text-left">
                                <div className="text-xs font-bold text-slate-200 group-hover:text-white transition-colors">
                                  {meal.title}
                                </div>

                                <div className="flex gap-3 mt-1">
                                  <div className="flex items-center gap-1 text-[9px] font-bold text-orange-500/70">
                                    <Flame size={10} />
                                    {meal.calories} kcal
                                  </div>

                                  <div className="flex items-center gap-1 text-[9px] font-bold text-blue-500/70">
                                    <Dna size={10} />
                                    {meal.protein}g P
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))
                    )}

                    {provided.placeholder}
                  </div>
                )}
              </StrictModeDroppable>
            </div>

            {/* Plan Editor */}
            <div className="flex-1 overflow-y-auto p-8 bg-black custom-scrollbar">
              <div className="max-w-4xl mx-auto space-y-8">

                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-[10px] font-black uppercase">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-6 text-left">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      {t.planTitleLabel}
                    </label>

                    <input
                      className="w-full bg-[#0b0b0b] border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm transition-colors"
                      placeholder={t.planTitlePlaceholder}
                      value={formData.title}
                      onChange={(event) =>
                        setFormData((previous) => ({
                          ...previous,
                          title: event.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      {t.assignTrainee}
                    </label>

                    <select
                      className="w-full bg-[#0b0b0b] border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-orange-500 text-sm transition-colors cursor-pointer"
                      value={formData.trainee_id}
                      onChange={(event) =>
                        setFormData((previous) => ({
                          ...previous,
                          trainee_id: event.target.value,
                        }))
                      }
                    >
                      <option value="">
                        {t.selectTrainee}
                      </option>

                      {trainees.map((trainee) => (
                        <option
                          key={trainee.id}
                          value={trainee.id}
                        >
                          {trainee.first_name} {trainee.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {formData.schedule.map((day) => {
                    const dayTotalCals = day.meals.reduce(
                      (sum, meal) => sum + meal.calories,
                      0
                    );

                    return (
                      <div
                        key={day.day}
                        className="bg-[#0b0b0b] border border-slate-800 rounded-2xl p-5 shadow-2xl"
                      >
                        <div className="flex justify-between items-center mb-4">
                          <h3 className="text-xs font-black uppercase text-orange-500 tracking-widest italic">
                            {day.day}
                          </h3>

                          {dayTotalCals > 0 && (
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-800/50 px-3 py-1 rounded-full">
                              {t.total}: {dayTotalCals} kcal
                            </span>
                          )}
                        </div>

                        <StrictModeDroppable droppableId={day.day}>
                          {(provided, snapshot) => (
                            <div
                              {...provided.droppableProps}
                              ref={provided.innerRef}
                              className={`min-h-[100px] rounded-xl border-2 border-dashed transition-all flex flex-wrap gap-3 p-4 ${
                                snapshot.isDraggingOver
                                  ? "border-orange-500/50 bg-orange-500/5 shadow-inner"
                                  : "border-slate-800/50"
                              }`}
                            >
                              {day.meals.map((meal, index) => (
                                <Draggable
                                  key={meal.instanceId}
                                  draggableId={meal.instanceId}
                                  index={index}
                                >
                                  {(provided) => (
                                    <div
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      className="bg-black border border-slate-700 px-4 py-2 rounded-xl flex items-center gap-3 group hover:border-slate-400 transition-all shadow-lg text-left"
                                    >
                                      <div className="flex flex-col">
                                        <span className="text-xs font-bold text-slate-200">
                                          {meal.title}
                                        </span>

                                        <span className="text-[9px] text-slate-500">
                                          {meal.calories} kcal
                                        </span>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeMeal(day.day, index)
                                        }
                                        className="text-slate-600 hover:text-red-500 transition-colors ml-2"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  )}
                                </Draggable>
                              ))}

                              {provided.placeholder}

                              {day.meals.length === 0 &&
                                !snapshot.isDraggingOver && (
                                  <div className="w-full flex justify-center items-center">
                                    <p className="text-[10px] text-slate-700 font-bold uppercase tracking-widest">
                                      {t.dropHere}
                                    </p>
                                  </div>
                                )}
                            </div>
                          )}
                        </StrictModeDroppable>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </DragDropContext>
        </div>
      </div>
    </main>
  );
}
