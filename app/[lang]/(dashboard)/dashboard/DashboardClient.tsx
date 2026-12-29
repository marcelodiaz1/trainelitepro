
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import LocalizedLink from "@/components/LocalizedLink";
import PaymentApprovals from "@/components/PaymentApprovals";

import {
  Users,
  Dumbbell,
  Activity,
  UtensilsCrossed,
  ClipboardList,
  PlusCircle,
  Zap,
  ChevronRight,
  ShieldCheck,
  LayoutGrid,
  Calendar,
} from "lucide-react";

import { motion } from "framer-motion";

const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface TrainerPlan {
  name: string;
  trainee_limit: number;
  routine_limit: number;
  evaluation_limit: number;
  meal_plan_limit: number;
  meal_limit: number;
  plan_limit: number;
}

interface DashboardProps {
  dict: any;
}

type UserRole = "admin" | "trainer" | "trainee";

// SUPABASE ERROR LOGGER
function logSupabaseError(name: string, error: any) {
  if (!error) return;

  console.error(`[DASHBOARD] ${name}`, {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
    status: error.status,
  });
}

export default function Dashboard({ dict }: DashboardProps) {
  const t = dict.dashboard;
  const router = useRouter();
  const pathname = usePathname();

  const locale = pathname.split("/").filter(Boolean)[0] || "en";

  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [user, setUser] = useState<any>(null);

  const [traineesData, setTraineesData] = useState<any[]>([]);
  const [trainerPlan, setTrainerPlan] = useState<TrainerPlan | null>(null);
  const [sessionData, setSessionData] = useState<any[]>([]);
  const [assignedTrainer, setAssignedTrainer] = useState<any>(null);

  const [stats, setStats] = useState({
    routines: 0,
    evaluations: 0,
    meals: 0,
    mealPlans: 0,
    customPlans: 0,
    totalTrainers: 0,
    totalUsers: 0,
  });

  useEffect(() => {
    let cancelled = false;

    async function initializeDashboard() {
      try {
        setLoading(true);
        setDashboardError("");

        console.info("[DASHBOARD] Initialization started");

        // 1. AUTHENTICATION

        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) {
          logSupabaseError("Authentication", authError);
          throw authError;
        }

        if (!authUser) {
          router.replace(`/${locale}/login`);
          return;
        }

        if (cancelled) return;

        setUser(authUser);

        console.info("[DASHBOARD] Authenticated:", authUser.id);

        // 2. USER PROFILE

        const {
          data: profile,
          error: profileError,
        } = await supabase
          .from("users")
          .select(
            "id, email, role, status, selected_plan, own_plans, trainer_id"
          )
          .eq("id", authUser.id)
          .maybeSingle();

        if (profileError) {
          logSupabaseError("Profile query", profileError);

          throw new Error(
            `Unable to retrieve your profile: ${profileError.message}`
          );
        }

        if (!profile) {
          throw new Error(
            "Your account profile could not be found. Please contact support."
          );
        }

        if (cancelled) return;

        // 3. ACCOUNT APPROVAL

        if (profile.status !== "active") {
          const statusMessage =
            profile.status === "pending"
              ? "Your account is awaiting admin approval. Please wait until your account is approved."
              : profile.status === "blocked"
              ? "Your account has been blocked. Please contact support."
              : "Your account is not active. Please contact support.";

          console.warn("[DASHBOARD] Access denied:", {
            userId: authUser.id,
            status: profile.status,
          });

          await supabase.auth.signOut();

          if (cancelled) return;

          router.replace(
            `/${locale}/login?reason=${encodeURIComponent(
              profile.status || "inactive"
            )}&message=${encodeURIComponent(statusMessage)}`
          );

          router.refresh();
          return;
        }

        // 4. ACCOUNT ROLE

        const currentRole: UserRole =
          authUser.id === ADMIN_UID
            ? "admin"
            : profile.role;

        if (
          currentRole !== "admin" &&
          currentRole !== "trainer" &&
          currentRole !== "trainee"
        ) {
          throw new Error(`Invalid account role: ${profile.role}`);
        }

        if (cancelled) return;

        setRole(currentRole);

        console.info("[DASHBOARD] Role:", currentRole);

        // 5. TRAINER DASHBOARD

        if (currentRole === "trainer") {
          console.info("[DASHBOARD] Loading trainer data");

          const [
            routines,
            evals,
            meals,
            mealPlans,
            trainees,
            sessions,
          ] = await Promise.all([
            supabase
              .from("workout_routines")
              .select("*", { count: "exact", head: true })
              .eq("trainer_id", authUser.id),

            supabase
              .from("evaluations")
              .select("*", { count: "exact", head: true })
              .eq("trainer_id", authUser.id),

            supabase
              .from("meals")
              .select("*", { count: "exact", head: true })
              .eq("trainer_id", authUser.id),

            supabase
              .from("meal_plans")
              .select("*", { count: "exact", head: true })
              .eq("trainer_id", authUser.id),

            supabase
              .from("users")
              .select("*")
              .eq("role", "trainee")
              .eq("trainer_id", authUser.id),

            supabase
              .from("sessions")
              .select("*")
              .eq("trainer_id", authUser.id)
              .limit(3),
          ]);

          if (cancelled) return;

          // LOG INDIVIDUAL QUERY ERRORS

          logSupabaseError("Workout routines", routines.error);
          logSupabaseError("Evaluations", evals.error);
          logSupabaseError("Meals", meals.error);
          logSupabaseError("Meal plans", mealPlans.error);
          logSupabaseError("Trainees", trainees.error);
          logSupabaseError("Sessions", sessions.error);

          // TRAINER MEMBERSHIP PLAN

          if (profile.selected_plan) {
            console.info(
              "[DASHBOARD] Loading trainer plan:",
              profile.selected_plan
            );

            const {
              data: planData,
              error: planError,
            } = await supabase
              .from("plans")
              .select("*")
              .eq("id", profile.selected_plan)
              .maybeSingle();

            if (planError) {
              logSupabaseError("Trainer membership plan", planError);
            }

            if (planData && !cancelled) {
              setTrainerPlan({
                name: planData.title,
                trainee_limit: planData.trainee_limit ?? 0,
                routine_limit: planData.routine_limit ?? 0,
                evaluation_limit: planData.evaluation_limit ?? 0,
                meal_plan_limit: planData.meal_plan_limit ?? 0,
                meal_limit: planData.meal_limit ?? 0,
                plan_limit: planData.plan_limit ?? 0,
              });
            } else if (!planError) {
              console.warn(
                "[DASHBOARD] Selected trainer plan was not found."
              );
            }
          } else {
            console.warn(
              "[DASHBOARD] Trainer has no selected membership plan."
            );
          }

          if (cancelled) return;

          // UPDATE STATISTICS

          setStats((prev) => ({
            ...prev,
            routines: routines.count || 0,
            evaluations: evals.count || 0,
            meals: meals.count || 0,
            mealPlans: mealPlans.count || 0,
            customPlans: profile.own_plans?.length || 0,
          }));

          setTraineesData(trainees.data || []);
          setSessionData(sessions.data || []);

          console.info("[DASHBOARD] Trainer data loaded");
        }

        // 6. ADMIN DASHBOARD

        else if (currentRole === "admin") {
          console.info("[DASHBOARD] Loading admin data");

          const [trainers, allUsers, plans] = await Promise.all([
            supabase
              .from("users")
              .select("*", { count: "exact", head: true })
              .eq("role", "trainer"),

            supabase
              .from("users")
              .select("*", { count: "exact", head: true }),

            supabase
              .from("plans")
              .select("*"),
          ]);

          if (cancelled) return;

          logSupabaseError("Admin trainers", trainers.error);
          logSupabaseError("Admin users", allUsers.error);
          logSupabaseError("Admin plans", plans.error);

          setStats((prev) => ({
            ...prev,
            totalTrainers: trainers.count || 0,
            totalUsers: allUsers.count || 0,
          }));

          setTraineesData(plans.data || []);

          console.info("[DASHBOARD] Admin data loaded");
        }

        // 7. TRAINEE DASHBOARD

        else if (currentRole === "trainee") {
          console.info("[DASHBOARD] Loading trainee data");

          const [routines, mealPlans, trainer] = await Promise.all([
            supabase
              .from("workout_routines")
              .select("*")
              .eq("trainee_id", authUser.id),

            supabase
              .from("meal_plans")
              .select("*")
              .eq("trainee_id", authUser.id),

            profile.trainer_id
              ? supabase
                  .from("users")
                  .select("first_name, last_name, email")
                  .eq("id", profile.trainer_id)
                  .maybeSingle()
              : Promise.resolve({
                  data: null,
                  error: null,
                }),
          ]);

          if (cancelled) return;

          logSupabaseError("Trainee routines", routines.error);
          logSupabaseError("Trainee meal plans", mealPlans.error);
          logSupabaseError("Assigned trainer", trainer.error);

          setStats((prev) => ({
            ...prev,
            routines: routines.data?.length || 0,
            mealPlans: mealPlans.data?.length || 0,
          }));

          setSessionData(routines.data || []);
          setAssignedTrainer(trainer.data);

          console.info("[DASHBOARD] Trainee data loaded");
        }

        console.info("[DASHBOARD] Initialization completed");
      } catch (error: any) {
        console.group("[DASHBOARD] INITIALIZATION ERROR");

        console.error("Original error:", error);

        console.error("Error details:", {
          name: error?.name,
          message: error?.message,
          code: error?.code,
          details: error?.details,
          hint: error?.hint,
          status: error?.status,
          stack: error?.stack,
          stringified: JSON.stringify(
            error,
            Object.getOwnPropertyNames(error || {})
          ),
        });

        console.groupEnd();

        const errorMessage =
          error?.message ||
          error?.details ||
          error?.hint ||
          (typeof error === "string" ? error : "") ||
          "An unexpected dashboard error occurred.";

        if (!cancelled) {
          setDashboardError(errorMessage);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initializeDashboard();

    return () => {
      cancelled = true;
    };
  }, [locale, router]);

  // LOADING

  if (loading) {
    return <LoadingScreen dict={dict} />;
  }

  // ERROR

  if (dashboardError) {
    return (
      <main className="min-h-screen bg-[#0b0b0b] text-white flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-[#111] border border-red-500/20 rounded-3xl p-8">
          <ShieldCheck className="text-red-500 mb-4" size={32} />

          <h1 className="text-2xl font-black uppercase italic mb-3">
            Dashboard Error
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed">
            {dashboardError}
          </p>

          <p className="text-gray-600 text-xs mt-5 break-all">
            Authenticated user: {user?.id || "Unknown"}
          </p>

          <button
            onClick={() => window.location.reload()}
            className="mt-6 bg-[#ff6b1a] text-black px-6 py-3 rounded-xl font-black uppercase text-xs"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-[#0b0b0b] text-white min-h-screen flex">
      <div className="p-8 flex-1 max-w-7xl w-full">

        {/* HEADER */}

        <div className="border-l-4 border-[#ff6b1a] pl-6 mb-10">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">
            {role === "trainer"
              ? t.headers.trainer
              : role === "admin"
              ? t.headers.admin
              : t.headers.trainee}
          </h1>

          <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest mt-1">
            {user?.email} • {role} {t.headers.mode}
          </p>
        </div>

        {/* TRAINER */}

        {role === "trainer" && (
          trainerPlan ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

              {/* ACTIVE TRAINEES - NO ACTION BUTTON */}

              <CapacityCard
                title={t.cards.activeTrainees}
                current={traineesData.length}
                limit={trainerPlan.trainee_limit}
                icon={Users}
                label={t.labels.trainees}
                tierName={trainerPlan.name}
                dict={dict}
                showAction={false}
              />

              <CapacityCard
                title={t.cards.routines}
                current={stats.routines}
                limit={trainerPlan.routine_limit}
                icon={Dumbbell}
                label={t.labels.plans}
                actionHref="/dashboard/routines/new"
                actionLabel={t.actions.new}
                dict={dict}
              />

              <CapacityCard
                title={t.cards.evaluations}
                current={stats.evaluations}
                limit={trainerPlan.evaluation_limit}
                icon={Activity}
                label={t.labels.evals}
                actionHref="/dashboard/evaluations/new"
                actionLabel={t.actions.new}
                dict={dict}
              />

              <CapacityCard
                title={t.cards.mealPlans}
                current={stats.mealPlans}
                limit={trainerPlan.meal_plan_limit}
                icon={ClipboardList}
                label={t.labels.plans}
                actionHref="/dashboard/meal-plans/new"
                actionLabel={t.actions.new}
                dict={dict}
              />

              <CapacityCard
                title={t.cards.individualMeals}
                current={stats.meals}
                limit={trainerPlan.meal_limit}
                icon={UtensilsCrossed}
                label={t.labels.meals}
                actionHref="/dashboard/meals/new"
                actionLabel={t.actions.new}
                dict={dict}
              />

              <CapacityCard
                title={t.cards.subTiers}
                current={stats.customPlans}
                limit={trainerPlan.plan_limit}
                icon={Zap}
                label={t.labels.slots}
                actionHref="/dashboard/plans/new"
                actionLabel={t.actions.new}
                dict={dict}
              />

            </div>
          ) : (
            <p className="text-gray-500">
              No membership plan is assigned to this trainer.
            </p>
          )
        )}

        {/* ADMIN */}

        {role === "admin" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <StatBox
              title={t.cards.totalTrainers}
              value={stats.totalTrainers}
              icon={ShieldCheck}
            />

            <StatBox
              title={t.cards.totalUsers}
              value={stats.totalUsers}
              icon={Users}
            />

          </div>
        )}

        {/* PAYMENT APPROVALS */}

        {(role === "admin" || role === "trainer") && user?.id && (
          <div className="mt-10">
            <PaymentApprovals
              userId={user.id}
              role={role}
            />
          </div>
        )}

        {/* TRAINEE */}

        {role === "trainee" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

            <div className="space-y-6">

              <section className="bg-gradient-to-br from-[#1a1a1a] to-[#111] p-8 rounded-[2.5rem] border border-white/5">

                <h3 className="text-gray-500 text-[10px] font-black uppercase tracking-widest mb-4">
                  {t.cards.assignedCoach}
                </h3>

                {assignedTrainer ? (
                  <div className="flex items-center gap-4">

                    <div className="w-12 h-12 bg-[#ff6b1a] rounded-full flex items-center justify-center text-black font-bold">
                      {assignedTrainer.first_name?.[0]}
                    </div>

                    <div>
                      <p className="font-black italic uppercase">
                        {assignedTrainer.first_name} {assignedTrainer.last_name}
                      </p>

                      <p className="text-[10px] text-gray-500">
                        {assignedTrainer.email}
                      </p>
                    </div>

                  </div>
                ) : (
                  <p className="text-gray-600 italic text-sm">
                    {t.actions.noTrainer}
                  </p>
                )}

              </section>

              <div className="grid grid-cols-2 gap-4">

                <StatBox
                  title={t.cards.myRoutines}
                  value={stats.routines}
                  icon={Dumbbell}
                />

                <StatBox
                  title={t.cards.myMealPlans}
                  value={stats.mealPlans}
                  icon={UtensilsCrossed}
                />

              </div>

            </div>

            <DashboardList
              title={t.cards.activeAssignments}
              data={sessionData}
              type="session"
              dict={dict}
            />

          </div>
        )}

      </div>
    </main>
  );
}

// STAT CARD

function StatBox({ title, value, icon: Icon }: any) {
  return (
    <div className="bg-[#111] border border-white/5 p-8 rounded-[2.5rem]">
      <Icon className="text-[#ff6b1a] mb-4" size={24} />

      <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest">
        {title}
      </p>

      <h3 className="text-4xl font-black italic">{value}</h3>
    </div>
  );
}

// TRAINER CAPACITY CARD

function CapacityCard({
  title,
  current,
  limit,
  icon: Icon,
  label,
  isLarge,
  tierName,
  actionHref,
  actionLabel,
  actionIcon,
  showAction = true,
  dict,
}: any) {
  const percentage =
    limit > 0 ? Math.min((current / limit) * 100, 100) : 0;

  const isAtLimit = limit > 0 && current >= limit;
  const t = dict.dashboard;

  return (
    <section
      className={`bg-[#111] border border-white/5 rounded-[2.5rem] relative overflow-hidden p-7 ${
        isLarge ? "md:col-span-2" : ""
      }`}
    >

      <div className="flex justify-between items-start mb-6">

        <div>
          <h2
            className={`${
              isLarge ? "text-2xl" : "text-lg"
            } font-black italic uppercase tracking-tighter flex items-center gap-3`}
          >
            <Icon
              className="text-[#ff6b1a]"
              size={isLarge ? 28 : 20}
            />

            {title}
          </h2>

          {isLarge && (
            <p className="text-[#ff6b1a] text-[10px] font-black uppercase tracking-widest mt-1">
              {t.labels.tier}: {tierName}
            </p>
          )}
        </div>

        {showAction && (
          <LocalizedLink
            href={
              isAtLimit
                ? "/pricing"
                : actionHref || "/pricing"
            }
            className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase flex items-center gap-2 transition-all ${
              isAtLimit
                ? "bg-red-500/10 text-red-500 border border-red-500/20"
                : "bg-[#ff6b1a] text-black"
            }`}
          >
            {isAtLimit ? t.actions.upgrade : actionLabel}

            {isAtLimit ? (
              <Zap size={14} />
            ) : (
              actionIcon || <PlusCircle size={14} />
            )}
          </LocalizedLink>
        )}

      </div>

      <div className="space-y-4">

        <div className="flex items-baseline gap-2">

          <span
            className={`${
              isLarge ? "text-6xl" : "text-4xl"
            } font-black italic text-white`}
          >
            {current}
          </span>

          <span className="text-gray-600 font-black uppercase italic text-sm">
            / {limit === -1 ? "∞" : limit} {label}
          </span>

        </div>

        <div className="h-2 bg-white/5 rounded-full overflow-hidden">

          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            className={`h-full rounded-full ${
              percentage > 90
                ? "bg-red-500"
                : "bg-[#ff6b1a]"
            }`}
          />

        </div>

      </div>

    </section>
  );
}

// DASHBOARD LIST

function DashboardList({ title, data, type, dict }: any) {
  const t = dict.dashboard;

  return (
    <section className="bg-[#111] border border-white/5 p-8 rounded-[2.5rem] h-full">

      <h2 className="text-[10px] font-black uppercase tracking-widest mb-6 text-gray-500 flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-[#ff6b1a] rounded-full" />
        {title}
      </h2>

      <div className="space-y-3">

        {data.length > 0 ? (
          data.map((item: any, idx: number) => (
            <div
              key={idx}
              className="bg-white/5 p-4 rounded-2xl flex justify-between items-center group hover:bg-white/10 transition-all cursor-pointer"
            >

              <div className="flex items-center gap-4">

                <div className="p-2 bg-black rounded-lg text-[#ff6b1a]">
                  {type === "session" ? (
                    <Calendar size={16} />
                  ) : (
                    <LayoutGrid size={16} />
                  )}
                </div>

                <div>

                  <p className="text-sm font-bold uppercase italic">
                    {item.first_name
                      ? `${item.first_name} ${item.last_name}`
                      : item.title || item.name || t.labels.systemEntry}
                  </p>

                  <p className="text-[10px] text-gray-500 uppercase font-black">
                    {item.email || item.description || t.labels.details}
                  </p>

                </div>

              </div>

              <ChevronRight
                size={14}
                className="text-gray-700 group-hover:text-[#ff6b1a]"
              />

            </div>
          ))
        ) : (
          <p className="text-center py-10 text-[10px] font-black uppercase text-gray-700 tracking-[.2em]">
            {t.actions.noData}
          </p>
        )}

      </div>

    </section>
  );
}

// LOADING SCREEN

function LoadingScreen({ dict }: { dict: any }) {
  return (
    <div className="min-h-screen bg-[#0b0b0b] flex flex-col items-center justify-center">

      <div className="w-12 h-12 border-t-2 border-[#ff6b1a] rounded-full animate-spin mb-4" />

      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
        {dict?.dashboard?.loading || "Loading..."}
      </p>

    </div>
  );
}
