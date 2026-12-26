
"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Settings,
  Database,
  Users,
  Shield,
  User,
  Loader2,
  Dumbbell,
  Zap,
  LayoutGrid,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Copy,
  UploadCloud,
  ImagePlus,
  X,
  AlertCircle,
  Clock,
  CreditCard,
  Check,
  XCircle,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";
const RECEIPT_BUCKET = "receipts";
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;
const REQUEST_VALIDITY_HOURS = 24;
const REQUEST_VALIDITY_MS = REQUEST_VALIDITY_HOURS * 60 * 60 * 1000;

type PaymentCountry = "Australia" | "Taiwan" | "Chile";

type Plan = {
  id: string;
  title: string;
  price: string;
  trainee_limit: number;
};

const BANK_DETAILS: Record<
  PaymentCountry,
  {
    bank: string;
    currency: string;
    fields: { label: string; value: string }[];
  }
> = {
  Australia: {
    bank: "Commonwealth Bank of Australia",
    currency: "AUD",
    fields: [
      { label: "Account name", value: "Marcelo Diaz" },
      { label: "BSB", value: "062016" },
      { label: "Account number", value: "11420312" },
    ],
  },
  Taiwan: {
    bank: "Chunghwa Post Bank",
    currency: "TWD",
    fields: [
      { label: "Bank code", value: "700" },
      { label: "Branch / code", value: "0041305" },
      { label: "Account name", value: "Diaz Santis Marcelo Ignacio" },
      { label: "Account number", value: "0316214" },
    ],
  },
  Chile: {
    bank: "Banco de Chile",
    currency: "CLP",
    fields: [
      { label: "Account name", value: "Marcelo Diaz" },
      { label: "RUT", value: "16.374.444-9" },
      { label: "Account type", value: "Cuenta Vista" },
      { label: "Account number", value: "00544321123" },
    ],
  },
};

export default function SettingsClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const t = dict?.settings || {};
  const router = useRouter();

  const [profile, setProfile] = useState<any>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [traineeCount, setTraineeCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [expiring, setExpiring] = useState(false);

  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [upgradeStep, setUpgradeStep] = useState<1 | 2 | 3>(1);

  const [paymentCountry, setPaymentCountry] =
    useState<PaymentCountry>("Taiwan");

  const [transferReference, setTransferReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);
  const [pendingSubmissionId, setPendingSubmissionId] = useState<string | null>(null);
  const [pendingSubmittedAt, setPendingSubmittedAt] = useState<string | null>(null);

  const [timeLeft, setTimeLeft] = useState(0);
  const [showCancelConfirmation, setShowCancelConfirmation] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // LOAD PROFILE, PLANS AND PENDING SUBSCRIPTION REQUEST
  useEffect(() => {
    let mounted = true;

    async function getProfile() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in to view your settings.");

        const [
          profileResult,
          plansResult,
          traineeResult,
          pendingResult,
        ] = await Promise.all([
          supabase
            .from("users")
            .select("*, plans(*)")
            .eq("id", user.id)
            .single(),

          supabase.rpc("get_registration_plans"),

          supabase
            .from("users")
            .select("id", { count: "exact", head: true })
            .eq("trainer_id", user.id)
            .in("status", ["active", "pending"]),

          supabase
            .from("account_payment_submissions")
            .select("id, requested_plan_id, created_at")
            .eq("user_id", user.id)
            .eq("status", "pending")
            .not("requested_plan_id", "is", null)
            .order("created_at", { ascending: false })
            .limit(1),
        ]);

        if (profileResult.error) throw profileResult.error;
        if (plansResult.error) throw plansResult.error;
        if (traineeResult.error) throw traineeResult.error;

        if (!mounted) return;

        const loadedPlans: Plan[] = (plansResult.data || []).map(
          (plan: any) => ({
            id: String(plan.id),
            title: plan.title,
            price: String(plan.price ?? ""),
            trainee_limit: Number(plan.trainee_limit ?? 0),
          })
        );

        setProfile(profileResult.data);
        setPlans(loadedPlans);
        setTraineeCount(traineeResult.count || 0);

        const currentPlanId = profileResult.data.selected_plan || "";
        setSelectedPlanId(currentPlanId);

        if (pendingResult.error) {
          console.error(
            "Could not check pending plan payments:",
            pendingResult.error.message
          );
        } else if (pendingResult.data?.length) {
          const pending = pendingResult.data[0];
          const submittedAt = pending.created_at;
          const expiresAt =
            new Date(submittedAt).getTime() + REQUEST_VALIDITY_MS;

          if (Date.now() >= expiresAt) {
            // Expire an old request when the trainer next visits Settings.
            const { error: expireError } = await supabase
              .from("account_payment_submissions")
              .update({ status: "expired" })
              .eq("id", pending.id)
              .eq("user_id", user.id)
              .eq("status", "pending");

            if (expireError) {
              console.error("Could not expire old request:", expireError);
              throw new Error(
                "Your previous request has expired, but its status could not be updated. Please try again."
              );
            }
          } else {
            setPendingPlanId(pending.requested_plan_id);
            setPendingSubmissionId(pending.id);
            setPendingSubmittedAt(submittedAt);
            setSelectedPlanId(pending.requested_plan_id || currentPlanId);
            setUpgradeStep(3);
          }
        }
      } catch (err: any) {
        console.error("Error loading settings:", err.message);
        if (mounted) setError(err.message || "Unable to load settings.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    getProfile();

    return () => {
      mounted = false;
    };
  }, []);

  // CLEAN UP RECEIPT PREVIEW
  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  // 24-HOUR COUNTDOWN
  useEffect(() => {
    if (!pendingSubmittedAt || !pendingSubmissionId) return;

    const updateCountdown = () => {
      const expiresAt =
        new Date(pendingSubmittedAt).getTime() + REQUEST_VALIDITY_MS;

      const remaining = Math.max(
        0,
        Math.floor((expiresAt - Date.now()) / 1000)
      );

      setTimeLeft(remaining);
    };

    updateCountdown();

    const interval = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(interval);
  }, [pendingSubmittedAt, pendingSubmissionId]);

  // AUTOMATICALLY EXPIRE THE REQUEST WHEN THE COUNTDOWN REACHES ZERO
  useEffect(() => {
    if (
      !pendingSubmissionId ||
      !pendingSubmittedAt ||
      timeLeft > 0 ||
      expiring ||
      cancelling
    ) {
      return;
    }

    let mounted = true;

    async function expireRequest() {
      setExpiring(true);
      setError(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) throw new Error("Please sign in again.");

        const { data, error: updateError } = await supabase
          .from("account_payment_submissions")
          .update({ status: "expired" })
          .eq("id", pendingSubmissionId)
          .eq("user_id", user.id)
          .eq("status", "pending")
          .select("id")
          .maybeSingle();

        if (updateError) throw updateError;

        if (!mounted) return;

        if (data) {
          setSuccess("Your subscription request expired after 24 hours.");
        } else {
          setSuccess(
            "This request is no longer pending. Refreshing your settings..."
          );
        }

        setPendingPlanId(null);
        setPendingSubmissionId(null);
        setPendingSubmittedAt(null);
        setShowCancelConfirmation(false);
        setUpgradeStep(1);
      } catch (err: any) {
        console.error("Could not expire request:", err);
        if (mounted) {
          setError(
            err?.message ||
              "The request could not be expired automatically. Please refresh and try again."
          );
        }
      } finally {
        if (mounted) setExpiring(false);
      }
    }

    expireRequest();

    return () => {
      mounted = false;
    };
  }, [
    timeLeft,
    pendingSubmissionId,
    pendingSubmittedAt,
    expiring,
    cancelling,
  ]);

  const currentPlan = useMemo(() => {
    return (
      plans.find((plan) => plan.id === profile?.selected_plan) ||
      profile?.plans ||
      null
    );
  }, [plans, profile]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) || null,
    [plans, selectedPlanId]
  );

  const pendingPlan = useMemo(
    () => plans.find((plan) => plan.id === pendingPlanId) || null,
    [plans, pendingPlanId]
  );

  const isUnlimited = (limit: number) => limit === -1;

  const isDowngradeBlocked =
    !!selectedPlan &&
    selectedPlan.trainee_limit !== -1 &&
    traineeCount > selectedPlan.trainee_limit;

  const isCurrentPlan = selectedPlanId === profile?.selected_plan;
  const hasPendingUpgrade = !!pendingSubmissionId;

  const countdownHours = Math.floor(timeLeft / 3600);
  const countdownMinutes = Math.floor((timeLeft % 3600) / 60);
  const countdownSeconds = timeLeft % 60;

  const countdownProgress = Math.max(
    0,
    Math.min(100, (timeLeft / (REQUEST_VALIDITY_HOURS * 3600)) * 100)
  );

  const handleReceiptChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] || null;
    setError(null);

    if (!file) {
      setReceiptFile(null);
      setReceiptPreview(null);
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please upload a JPG, PNG, or WEBP receipt image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE) {
      setError("The receipt image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (receiptPreview) URL.revokeObjectURL(receiptPreview);

    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setSuccess("Copied to clipboard.");
      setTimeout(() => setSuccess(null), 2500);
    } catch {
      setError("Could not copy automatically. Please copy the value manually.");
    }
  };

  const goToPayment = () => {
    setError(null);
    setSuccess(null);

    if (!selectedPlan) {
      setError("Please select a membership plan.");
      return;
    }

    if (isCurrentPlan) {
      setError("You are already using this plan.");
      return;
    }

    if (isDowngradeBlocked) {
      setError(
        `This plan allows only ${selectedPlan.trainee_limit} trainees. You currently have ${traineeCount}. Remove at least ${
          traineeCount - selectedPlan.trainee_limit
        } trainee(s) before selecting this plan.`
      );
      return;
    }

    if (hasPendingUpgrade) {
      setError("You already have a subscription payment awaiting approval.");
      return;
    }

    setUpgradeStep(2);
  };

  // SUBMIT SUBSCRIPTION PAYMENT
  const handleSubmitPayment = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedPlan) {
      setError("The selected plan could not be found.");
      return;
    }

    if (isDowngradeBlocked) {
      setError(
        "Your current trainee count exceeds the selected plan's capacity."
      );
      return;
    }

    if (!transferReference.trim()) {
      setError("Please enter your bank transfer reference or transaction code.");
      return;
    }

    if (!receiptFile) {
      setError("Please upload your transfer receipt.");
      return;
    }

    setSubmitting(true);

    let receiptPath: string | null = null;

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      if (user.id !== profile?.id) {
        throw new Error("Your account session does not match your profile.");
      }

      const { data: existingPayment, error: existingError } = await supabase
        .from("account_payment_submissions")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "pending")
        .not("requested_plan_id", "is", null)
        .limit(1)
        .maybeSingle();

      if (existingError) throw existingError;

      if (existingPayment) {
        throw new Error(
          "You already have a subscription payment awaiting approval."
        );
      }

      const extension =
        receiptFile.name.split(".").pop()?.toLowerCase() || "jpg";

      const safeExtension = /^[a-z0-9]+$/.test(extension)
        ? extension
        : "jpg";

      receiptPath = `${user.id}/${crypto.randomUUID()}.${safeExtension}`;

      const { error: uploadError } = await supabase.storage
        .from(RECEIPT_BUCKET)
        .upload(receiptPath, receiptFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: receiptFile.type,
        });

      if (uploadError) throw uploadError;

      const { data: submission, error: submissionError } = await supabase
        .from("account_payment_submissions")
        .insert({
          user_id: user.id,
          recipient_user_id: ADMIN_UID,
          recipient_role: "admin",
          country: paymentCountry,
          transfer_reference: transferReference.trim(),
          receipt_path: receiptPath,
          requested_plan_id: selectedPlan.id,
          status: "pending",
        })
        .select("id, created_at")
        .single();

      if (submissionError) {
        await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
        receiptPath = null;
        throw submissionError;
      }

      setPendingPlanId(selectedPlan.id);
      setPendingSubmissionId(submission.id);
      setPendingSubmittedAt(submission.created_at);
      setSelectedPlanId(selectedPlan.id);

      setUpgradeStep(3);
      setTransferReference("");
      setReceiptFile(null);
      setReceiptPreview(null);
      setShowCancelConfirmation(false);
      setSuccess(null);
    } catch (err: any) {
      console.error("Subscription payment error:", err);

      if (receiptPath) {
        await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
      }

      setError(err?.message || "Unable to submit your payment.");
    } finally {
      setSubmitting(false);
    }
  };

  // CANCEL SUBSCRIPTION REQUEST
  const handleCancelRequest = async () => {
    if (!pendingSubmissionId) {
      setError("The pending request could not be found.");
      return;
    }

    setCancelling(true);
    setError(null);
    setSuccess(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) {
        throw new Error("Please sign in again to cancel your request.");
      }

      const { data, error: cancelError } = await supabase
        .from("account_payment_submissions")
        .update({ status: "cancelled" })
        .eq("id", pendingSubmissionId)
        .eq("user_id", user.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (cancelError) throw cancelError;

      if (!data) {
        throw new Error(
          "This request is no longer pending. It may already have been reviewed or expired. Please refresh your settings."
        );
      }

      setPendingPlanId(null);
      setPendingSubmissionId(null);
      setPendingSubmittedAt(null);
      setTimeLeft(0);
      setShowCancelConfirmation(false);
      setUpgradeStep(1);
      setSelectedPlanId(profile?.selected_plan || "");
      setSuccess(
        "Your subscription request has been cancelled. Your current plan remains active."
      );
    } catch (err: any) {
      console.error("Cancellation error:", err);
      setError(err?.message || "Unable to cancel your request.");
    } finally {
      setCancelling(false);
    }
  };

  const StatCard = ({
    label,
    value,
    icon: Icon,
    color,
  }: any) => (
    <div className="bg-[#111] border border-slate-800 p-6 rounded-3xl relative overflow-hidden group">
      <div
        className={`absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity ${color}`}
      >
        <Icon size={100} />
      </div>
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
        {label}
      </p>
      <div className="text-3xl font-black italic uppercase tracking-tighter text-white">
        {value}
      </div>
    </div>
  );

  const StepIndicator = () => {
    const steps = [
      { number: 1, label: "Select plan" },
      { number: 2, label: "Payment" },
      { number: 3, label: "Approval" },
    ];

    return (
      <div className="flex items-center w-full max-w-xl mx-auto">
        {steps.map((step, index) => {
          const completed = upgradeStep > step.number;
          const active = upgradeStep === step.number;

          return (
            <div
              key={step.number}
              className={`flex items-center ${
                index < 2 ? "flex-1" : ""
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all ${
                    completed
                      ? "bg-orange-500 border-orange-500 text-black"
                      : active
                        ? "border-orange-500 bg-orange-500/10 text-orange-400"
                        : "border-slate-700 text-slate-600"
                  }`}
                >
                  {completed ? (
                    <Check size={16} strokeWidth={3} />
                  ) : (
                    <span className="text-xs font-black">
                      {step.number}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[9px] uppercase tracking-widest font-black whitespace-nowrap ${
                    active || completed
                      ? "text-orange-400"
                      : "text-slate-600"
                  }`}
                >
                  {step.label}
                </span>
              </div>

              {index < 2 && (
                <div
                  className={`h-[2px] flex-1 min-w-6 mx-2 mb-5 ${
                    completed ? "bg-orange-500" : "bg-slate-800"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <main className="bg-[#050505] text-white min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-orange-500" size={40} />
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="bg-[#050505] text-white min-h-screen flex items-center justify-center p-8">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 text-red-400" size={36} />
          <p className="text-sm text-slate-300">
            {error || "Your profile could not be loaded."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-[#050505] text-white min-h-screen flex">
      <div className="flex-1 p-5 md:p-8 max-w-6xl mx-auto w-full">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <h1 className="text-4xl md:text-5xl font-black italic uppercase flex items-center gap-4 tracking-tighter">
              <Settings className="text-orange-500 shrink-0" size={40} />
              {t.title}{" "}
              <span className="text-orange-500">{t.titleAccent}</span>
            </h1>
            <p className="text-slate-500 text-sm mt-2 font-medium tracking-wide">
              {t.subtitle}
            </p>
          </div>

          <button
            onClick={() => router.push(`/${lang}/dashboard/settings/edit`)}
            className="px-8 py-4 bg-orange-500 hover:bg-orange-600 text-black rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all shadow-xl shadow-orange-500/10"
          >
            {t.editProfile}
          </button>
        </div>

        {(error || success) && (
          <div
            className={`mb-6 p-4 rounded-2xl border flex items-start gap-3 text-sm ${
              error
                ? "bg-red-500/10 border-red-500/20 text-red-400"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
            }`}
          >
            {error ? (
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
            )}
            <span>{error || success}</span>
          </div>
        )}

        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-gradient-to-b from-[#111] to-[#0a0a0a] border border-slate-800 rounded-[2.5rem] p-8 text-center">
                <div className="relative w-32 h-32 mx-auto mb-6">
                  <div className="absolute inset-0 bg-orange-500 rounded-[2rem] blur-2xl opacity-20 animate-pulse" />
                  <div className="relative w-32 h-32 bg-zinc-900 rounded-[2rem] border-2 border-orange-500/30 flex items-center justify-center overflow-hidden">
                    {profile?.profile_picture ? (
                      <img
                        src={profile.profile_picture}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={50} className="text-zinc-700" />
                    )}
                  </div>
                </div>

                <h2 className="text-2xl font-black uppercase italic leading-none mb-2">
                  {profile?.first_name}{" "}
                  <span className="text-orange-500">
                    {profile?.last_name}
                  </span>
                </h2>

                <p className="text-slate-500 text-xs font-mono mb-6">
                  {profile?.email}
                </p>

                <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/10 border border-orange-500/20 rounded-full">
                  <Zap size={14} className="text-orange-500" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-orange-500">
                    {currentPlan?.title || t.tierStandard}
                  </span>
                </div>
              </div>

              <div className="bg-[#111] border border-slate-800 rounded-3xl p-6">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-600 mb-4">
                  {t.quickStats}
                </h3>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-400">{t.status}</span>
                    <span className="text-xs font-bold text-emerald-500 uppercase">
                      {profile.status || t.statusActive}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-400">{t.role}</span>
                    <span className="text-xs font-bold uppercase italic">
                      {profile?.role || t.roleDefault}
                    </span>
                  </div>

                  {profile.role === "trainer" && (
                    <>
                      <div className="border-t border-slate-800 pt-4 flex justify-between items-center">
                        <span className="text-xs text-slate-400">
                          Trainees
                        </span>
                        <span className="text-xs font-bold text-white">
                          {traineeCount}
                        </span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-400">
                          Plan capacity
                        </span>
                        <span className="text-xs font-bold text-orange-400">
                          {currentPlan
                            ? isUnlimited(Number(currentPlan.trainee_limit))
                              ? "Unlimited"
                              : currentPlan.trainee_limit
                            : "—"}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="lg:col-span-8 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard
                  label={t.metrics?.trainees}
                  value={profile.role === "trainer" ? traineeCount : "—"}
                  icon={Users}
                  color="text-blue-500"
                />
                <StatCard
                  label={t.metrics?.workouts}
                  value="142"
                  icon={Dumbbell}
                  color="text-orange-500"
                />
                <StatCard
                  label={t.metrics?.evaluations}
                  value="89"
                  icon={LayoutGrid}
                  color="text-purple-500"
                />
              </div>

              {/* PLATFORM MODULES */}
              <div className="bg-[#111] border border-slate-800 rounded-[2.5rem] overflow-hidden">
                <div className="p-8 border-b border-slate-800 flex justify-between items-center">
                  <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-3">
                    <Database size={18} className="text-orange-500" />
                    {t.platform?.title}
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono italic">
                    v.2.0.4-stable
                  </span>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ConfigItem
                    title={t.platform?.integrations}
                    desc={t.platform?.integrationsDesc}
                    status={t.platform?.comingSoon}
                    icon={Zap}
                  />
                  <ConfigItem
                    title={t.platform?.security}
                    desc={t.platform?.securityDesc}
                    status={t.platform?.enabled}
                    icon={Shield}
                    active
                  />
                </div>
              </div>

              {/* THREE-STEP MEMBERSHIP WIZARD */}
              {profile.role === "trainer" && (
                <div className="bg-[#111] border border-slate-800 rounded-[2.5rem] overflow-hidden">
                  {/* SECTION HEADER */}
                  <div className="p-6 md:p-8 border-b border-slate-800">
                    <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                      <div>
                        <h3 className="text-xl font-black uppercase italic tracking-tight flex items-center gap-3">
                          <CreditCard
                            size={22}
                            className="text-orange-500"
                          />
                          Membership plans
                        </h3>
                        <p className="text-xs text-slate-500 mt-2">
                          Manage your coaching membership and subscription.
                        </p>
                      </div>

                      {currentPlan && (
                        <div className="px-4 py-3 rounded-xl bg-orange-500/10 border border-orange-500/20">
                          <p className="text-[9px] uppercase tracking-widest font-black text-slate-500">
                            Current membership
                          </p>
                          <p className="text-sm font-black text-orange-400">
                            {currentPlan.title} · {currentPlan.price}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-8">
                      <StepIndicator />
                    </div>
                  </div>

                  <div className="p-6 md:p-8">
                    {/* STEP 1: SELECT PLAN */}
                    {upgradeStep === 1 && (
                      <div className="space-y-6">
                        <div>
                          <h4 className="text-lg font-black uppercase italic">
                            Choose your plan
                          </h4>
                          <p className="text-xs text-slate-500 mt-1">
                            Select the membership that best fits your coaching
                            business.
                          </p>
                        </div>

                        {plans.length === 0 ? (
                          <p className="text-sm text-slate-500">
                            No membership plans are currently available.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                            {plans.map((plan) => {
                              const active = plan.id === selectedPlanId;
                              const current =
                                plan.id === profile.selected_plan;

                              const blocked =
                                plan.trainee_limit !== -1 &&
                                traineeCount > plan.trainee_limit;

                              return (
                                <button
                                  key={plan.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedPlanId(plan.id);
                                    setError(null);
                                  }}
                                  className={`text-left p-5 rounded-2xl border transition-all relative ${
                                    active
                                      ? "border-orange-500 bg-orange-500/10"
                                      : "border-slate-800 bg-[#0b0b0b] hover:border-slate-600"
                                  }`}
                                >
                                  {current && (
                                    <span className="absolute top-3 right-3 text-[8px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md">
                                      Current
                                    </span>
                                  )}

                                  <p className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-3">
                                    Membership
                                  </p>

                                  <h4 className="text-xl font-black uppercase italic text-white pr-12">
                                    {plan.title}
                                  </h4>

                                  <p className="text-2xl font-black text-orange-400 mt-3">
                                    {plan.price}
                                  </p>

                                  <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between">
                                    <span className="text-xs text-slate-400">
                                      Trainee capacity
                                    </span>
                                    <span className="text-xs font-black text-white">
                                      {isUnlimited(plan.trainee_limit)
                                        ? "Unlimited"
                                        : plan.trainee_limit}
                                    </span>
                                  </div>

                                  {blocked && !current && (
                                    <p className="mt-3 text-[10px] text-red-400 font-bold">
                                      Your current trainee count exceeds this
                                      plan's capacity.
                                    </p>
                                  )}

                                  {active && (
                                    <div className="mt-4 flex items-center gap-2 text-orange-400 text-[10px] font-black uppercase tracking-widest">
                                      <CheckCircle2 size={14} />
                                      Selected
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {selectedPlan && (
                          <div className="p-5 rounded-2xl bg-[#0b0b0b] border border-slate-800">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                              <div>
                                <p className="text-[9px] uppercase tracking-widest text-slate-500 font-black">
                                  Selected membership
                                </p>
                                <p className="text-lg font-black text-white mt-1">
                                  {selectedPlan.title}
                                </p>
                                <p className="text-sm font-bold text-orange-400">
                                  {selectedPlan.price}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={goToPayment}
                                disabled={
                                  isCurrentPlan ||
                                  isDowngradeBlocked ||
                                  hasPendingUpgrade
                                }
                                className="px-7 py-4 rounded-xl bg-orange-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                              >
                                {isCurrentPlan
                                  ? "Current plan"
                                  : hasPendingUpgrade
                                    ? "Payment pending"
                                    : isDowngradeBlocked
                                      ? "Capacity exceeded"
                                      : "Next step"}
                                {!isCurrentPlan &&
                                  !isDowngradeBlocked &&
                                  !hasPendingUpgrade && (
                                    <ChevronRight size={15} />
                                  )}
                              </button>
                            </div>

                            {isDowngradeBlocked && (
                              <p className="mt-4 text-xs text-red-400">
                                This plan supports{" "}
                                {selectedPlan.trainee_limit} trainees, but you
                                currently have {traineeCount}. Remove at least{" "}
                                {traineeCount - selectedPlan.trainee_limit}{" "}
                                trainee(s) before selecting this plan.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* STEP 2: PAYMENT */}
                    {upgradeStep === 2 && selectedPlan && (
                      <form
                        onSubmit={handleSubmitPayment}
                        className="space-y-6"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <h4 className="text-lg font-black uppercase italic">
                              Payment details
                            </h4>
                            <p className="text-xs text-slate-500 mt-1">
                              Complete your bank transfer and submit your
                              receipt.
                            </p>
                          </div>
                          <span className="text-[9px] uppercase tracking-widest font-black text-orange-400 bg-orange-500/10 px-3 py-2 rounded-lg">
                            Step 2 of 3
                          </span>
                        </div>

                        <div className="p-5 rounded-2xl border border-orange-500/20 bg-orange-500/5">
                          <p className="text-[9px] uppercase tracking-widest font-black text-slate-500">
                            Your selected membership
                          </p>
                          <div className="flex justify-between items-center gap-4 mt-2">
                            <div>
                              <p className="text-lg font-black text-white">
                                {selectedPlan.title}
                              </p>
                              <p className="text-xs text-slate-400">
                                {isUnlimited(selectedPlan.trainee_limit)
                                  ? "Unlimited trainees"
                                  : `Up to ${selectedPlan.trainee_limit} trainees`}
                              </p>
                            </div>
                            <p className="text-xl font-black text-orange-400">
                              {selectedPlan.price}
                            </p>
                          </div>
                        </div>

                        {/* COUNTRY */}
                        <div>
                          <label className="block text-[10px] uppercase tracking-widest font-black text-slate-500 mb-3">
                            Payment country
                          </label>

                          <div className="grid grid-cols-3 gap-2">
                            {(
                              ["Australia", "Taiwan", "Chile"] as PaymentCountry[]
                            ).map((country) => (
                              <button
                                key={country}
                                type="button"
                                onClick={() => setPaymentCountry(country)}
                                className={`p-3 rounded-xl border text-[10px] font-black uppercase transition-all ${
                                  paymentCountry === country
                                    ? "border-orange-500 bg-orange-500/10 text-orange-400"
                                    : "border-slate-800 bg-[#0b0b0b] text-slate-500"
                                }`}
                              >
                                {country === "Australia"
                                  ? "🇦🇺 Australia"
                                  : country === "Taiwan"
                                    ? "🇹🇼 Taiwan"
                                    : "🇨🇱 Chile"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* BANK DETAILS */}
                        <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5 space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-orange-500/10 p-3 text-orange-500">
                              <Wallet size={20} />
                            </div>
                            <div>
                              <p className="text-[9px] uppercase tracking-widest text-slate-500 font-black">
                                Transfer to
                              </p>
                              <h4 className="font-black text-white">
                                {BANK_DETAILS[paymentCountry].bank}
                              </h4>
                            </div>
                          </div>

                          <div className="space-y-3">
                            {BANK_DETAILS[paymentCountry].fields.map(
                              (field) => (
                                <div
                                  key={field.label}
                                  className="flex justify-between items-center gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[9px] uppercase tracking-widest text-slate-500 font-black">
                                      {field.label}
                                    </p>
                                    <p className="text-sm font-bold break-all text-white">
                                      {field.value}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(field.value)}
                                    className="shrink-0 p-2 rounded-lg bg-white/5 text-slate-400 hover:text-orange-400"
                                    aria-label={`Copy ${field.label}`}
                                  >
                                    <Copy size={14} />
                                  </button>
                                </div>
                              )
                            )}
                          </div>

                          <p className="text-[10px] text-slate-500">
                            Currency: {BANK_DETAILS[paymentCountry].currency}.
                            Transfer the amount shown for your selected
                            membership.
                          </p>
                        </div>

                        {/* TRANSFER REFERENCE */}
                        <div className="space-y-2">
                          <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">
                            Bank transfer reference / transaction code
                          </label>
                          <input
                            value={transferReference}
                            onChange={(event) =>
                              setTransferReference(event.target.value)
                            }
                            required
                            placeholder="Enter the transfer reference"
                            className="w-full bg-[#0b0b0b] border border-slate-800 rounded-xl px-4 py-4 text-sm text-white outline-none focus:border-orange-500"
                          />
                        </div>

                        {/* RECEIPT */}
                        <div className="space-y-2">
                          <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">
                            Transfer receipt image
                          </label>

                          <label className="min-h-36 border-2 border-dashed border-slate-800 hover:border-orange-500/50 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors bg-[#0b0b0b]">
                            {receiptPreview ? (
                              <div className="relative w-full">
                                <img
                                  src={receiptPreview}
                                  alt="Transfer receipt preview"
                                  className="max-h-52 mx-auto rounded-xl object-contain"
                                />
                                <span className="mt-3 flex justify-center items-center gap-2 text-xs text-orange-400 font-bold">
                                  <ImagePlus size={14} />
                                  Change receipt
                                </span>
                              </div>
                            ) : (
                              <>
                                <UploadCloud
                                  size={28}
                                  className="text-orange-500"
                                />
                                <span className="text-sm font-bold">
                                  Upload receipt picture
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  JPG, PNG or WEBP · Maximum 5 MB
                                </span>
                              </>
                            )}

                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleReceiptChange}
                              className="hidden"
                            />
                          </label>

                          {receiptFile && (
                            <div className="flex items-center justify-between text-xs text-slate-400">
                              <span className="truncate">
                                {receiptFile.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setReceiptFile(null);
                                  if (receiptPreview) {
                                    URL.revokeObjectURL(receiptPreview);
                                  }
                                  setReceiptPreview(null);
                                }}
                                className="text-red-400 p-1"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setUpgradeStep(1);
                              setError(null);
                            }}
                            disabled={submitting}
                            className="sm:w-1/3 py-4 rounded-2xl border border-slate-700 text-slate-300 hover:bg-white/5 font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2"
                          >
                            <ChevronLeft size={15} />
                            Back
                          </button>

                          <button
                            type="submit"
                            disabled={submitting}
                            className="sm:flex-1 bg-orange-500 hover:bg-orange-400 text-black py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {submitting ? (
                              <>
                                <Loader2
                                  size={16}
                                  className="animate-spin"
                                />
                                Submitting payment...
                              </>
                            ) : (
                              <>
                                Submit payment
                                <ChevronRight size={15} />
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* STEP 3: WAITING FOR APPROVAL */}
                    {upgradeStep === 3 && (
                      <div className="max-w-xl mx-auto py-6">
                        {/* STATUS HEADER */}
                        <div className="text-center">
                          <div className="w-24 h-24 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-6">
                            <Clock
                              size={42}
                              className="text-amber-400"
                            />
                          </div>

                          <span className="text-[9px] uppercase tracking-widest font-black text-amber-400 bg-amber-500/10 px-4 py-2 rounded-full">
                            Awaiting admin review
                          </span>

                          <h4 className="text-2xl md:text-3xl font-black uppercase italic mt-6">
                            Payment submitted
                          </h4>

                          <p className="text-sm text-slate-400 leading-relaxed mt-3">
                            Your payment information has been submitted
                            successfully. Our administrator will review your
                            transfer and approve your new membership.
                          </p>
                        </div>

                        {/* 24-HOUR COUNTDOWN */}
                        <div className="mt-8 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-center">
                          <div className="flex items-center justify-center gap-2 text-amber-400 mb-3">
                            <Clock size={17} />
                            <span className="text-[10px] uppercase tracking-widest font-black">
                              Time remaining
                            </span>
                          </div>

                          <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums">
                            {String(countdownHours).padStart(2, "0")}:
                            {String(countdownMinutes).padStart(2, "0")}:
                            {String(countdownSeconds).padStart(2, "0")}
                          </div>

                          <p className="text-xs text-slate-500 mt-2">
                            Your request automatically expires after 24 hours.
                          </p>

                          <div className="mt-5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-1000"
                              style={{
                                width: `${countdownProgress}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* REQUESTED PLAN */}
                        <div className="mt-6 p-6 rounded-2xl border border-slate-800 bg-[#0b0b0b]">
                          <p className="text-[9px] uppercase tracking-widest font-black text-slate-500 mb-4">
                            Requested membership
                          </p>

                          <div className="flex justify-between items-center gap-4">
                            <div>
                              <p className="text-xl font-black text-white">
                                {pendingPlan?.title ||
                                  selectedPlan?.title ||
                                  "Subscription"}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                {pendingPlan
                                  ? isUnlimited(pendingPlan.trainee_limit)
                                    ? "Unlimited trainees"
                                    : `Up to ${pendingPlan.trainee_limit} trainees`
                                  : ""}
                              </p>
                            </div>

                            <p className="text-lg font-black text-orange-400">
                              {pendingPlan?.price || selectedPlan?.price}
                            </p>
                          </div>

                          <div className="border-t border-slate-800 mt-5 pt-5 space-y-3">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-500">
                                Payment status
                              </span>
                              <span className="text-amber-400 font-bold uppercase">
                                Pending
                              </span>
                            </div>

                            <div className="flex justify-between text-xs">
                              <span className="text-slate-500">
                                Current membership
                              </span>
                              <span className="text-white font-bold">
                                {currentPlan?.title || "Current plan"}
                              </span>
                            </div>

                            {pendingSubmittedAt && (
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-500">
                                  Submitted
                                </span>
                                <span className="text-slate-300">
                                  {new Date(pendingSubmittedAt).toLocaleString()}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* CURRENT PLAN PROTECTION */}
                        <div className="mt-6 p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 text-left flex items-start gap-3">
                          <ShieldCheck
                            size={20}
                            className="text-emerald-400 shrink-0"
                          />
                          <div>
                            <p className="text-sm font-black text-emerald-400">
                              Your current plan is safe
                            </p>
                            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                              You can continue using your existing membership
                              while the payment is being reviewed. Your plan
                              and trainee capacity will only change after
                              administrator approval.
                            </p>
                          </div>
                        </div>

                        {/* EXPIRY NOTICE */}
                        {timeLeft <= 3600 && timeLeft > 0 && (
                          <div className="mt-5 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex items-start gap-3">
                            <AlertCircle
                              size={18}
                              className="text-amber-400 shrink-0"
                            />
                            <p className="text-xs text-amber-300">
                              Your request is approaching its expiry time.
                              Please contact the administrator if your payment
                              has not yet been reviewed.
                            </p>
                          </div>
                        )}

                        {expiring && (
                          <div className="mt-5 p-4 rounded-xl border border-slate-700 bg-white/5 flex items-center gap-3">
                            <Loader2
                              size={18}
                              className="animate-spin text-orange-400"
                            />
                            <p className="text-xs text-slate-300">
                              Expiring your request...
                            </p>
                          </div>
                        )}

                        {/* CANCEL REQUEST */}
                        {!showCancelConfirmation ? (
                          <button
                            type="button"
                            onClick={() => setShowCancelConfirmation(true)}
                            disabled={
                              cancelling ||
                              expiring ||
                              timeLeft <= 0 ||
                              !pendingSubmissionId
                            }
                            className="w-full mt-6 rounded-xl border border-red-500/30 bg-red-500/5 py-4 text-sm font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            <XCircle size={17} />
                            Cancel request
                          </button>
                        ) : (
                          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/5 p-5">
                            <p className="font-black text-white mb-1">
                              Cancel this subscription request?
                            </p>
                            <p className="text-sm text-slate-400 mb-5">
                              Your payment request will be cancelled. Your
                              current plan will remain active. You can submit
                              another request later.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-3">
                              <button
                                type="button"
                                disabled={cancelling}
                                onClick={() =>
                                  setShowCancelConfirmation(false)
                                }
                                className="flex-1 rounded-lg border border-white/10 py-3 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-white/5 disabled:opacity-50"
                              >
                                Keep request
                              </button>

                              <button
                                type="button"
                                disabled={cancelling}
                                onClick={handleCancelRequest}
                                className="flex-1 rounded-lg bg-red-500 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-red-600 disabled:opacity-50 flex items-center justify-center gap-2"
                              >
                                {cancelling ? (
                                  <>
                                    <Loader2
                                      size={15}
                                      className="animate-spin"
                                    />
                                    Cancelling...
                                  </>
                                ) : (
                                  "Yes, cancel request"
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* NON-TRAINER UPGRADE LINK */}
              {profile?.role !== "trainer" && (
                <div className="bg-gradient-to-r from-orange-500 to-red-600 rounded-3xl p-8 flex flex-col md:flex-row justify-between items-center gap-6 shadow-2xl shadow-orange-500/20">
                  <div>
                    <h3 className="text-2xl font-black text-black uppercase italic tracking-tighter">
                      {t.upgrade?.title}
                    </h3>
                    <p className="text-black/70 text-sm font-bold">
                      {t.upgrade?.desc}
                    </p>
                  </div>
                  <button
                    onClick={() => router.push(`/${lang}/pricing`)}
                    className="bg-black text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg"
                  >
                    {t.upgrade?.button}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function ConfigItem({
  title,
  desc,
  status,
  icon: Icon,
  active,
}: any) {
  return (
    <div className="p-6 bg-white/5 border border-white/5 rounded-3xl flex items-start gap-4">
      <div
        className={`p-3 rounded-2xl ${
          active
            ? "bg-orange-500 text-black"
            : "bg-zinc-800 text-zinc-500"
        }`}
      >
        <Icon size={20} />
      </div>
      <div className="text-left">
        <h4 className="text-sm font-bold mb-1">{title}</h4>
        <p className="text-xs text-slate-500 mb-3">{desc}</p>
        <span
          className={`text-[9px] font-black uppercase tracking-tighter px-2 py-1 rounded-md ${
            active
              ? "bg-emerald-500/20 text-emerald-500"
              : "bg-white/5 text-slate-500"
          }`}
        >
          {status}
        </span>
      </div>
    </div>
  );
}
