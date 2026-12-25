
"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import LocalizedLink from "@/components/LocalizedLink";
import {
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  ImagePlus,
  MapPin,
  Search,
  ShieldCheck,
  UploadCloud,
  User,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import Footer from "@/components/Footer";
import { LOCATIONS_DATA, COUNTRIES, CountryName } from "@/lib/locations";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;
const MIN_PASSWORD_LENGTH = 8;

type PaymentCountry = "Australia" | "Taiwan" | "Chile";

type BankField = {
  label: string;
  value: string;
};

type BankAccountInfo = {
  bank: string;
  currency: string;
  fields: BankField[];
};

const BANK_DETAILS: Record<PaymentCountry, BankAccountInfo> = {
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

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  Australia: "AUD",
  Taiwan: "TWD",
  Chile: "CLP",
};

function buildTrainerBankDetails(
  trainer: any,
  tr: any
): BankAccountInfo | null {
  if (!trainer) return null;

  const fields: BankField[] = [];

  const pushIfPresent = (label: string, val: any) => {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      fields.push({ label, value: String(val).trim() });
    }
  };

  pushIfPresent(
    tr?.bankFields?.accountName || "Account name",
    trainer.bank_full_name
  );
  pushIfPresent(
    tr?.bankFields?.branchCode || "Branch / code",
    trainer.bank_branch_code
  );
  pushIfPresent(
    tr?.bankFields?.accountType || "Account type",
    trainer.bank_account_type
  );
  pushIfPresent(tr?.bankFields?.rut || "RUT", trainer.bank_rut);
  pushIfPresent(
    tr?.bankFields?.accountNumber || "Account number",
    trainer.bank_account_number
  );

  const bankName = String(trainer.bank_name ?? "").trim();
  const bankCountry = String(trainer.bank_country ?? "").trim();

  if (!fields.length && !bankName) return null;

  const trainerName =
    `${trainer.first_name || ""} ${trainer.last_name || ""}`.trim() ||
    tr?.roles?.trainer ||
    "Trainer";

  const currency =
    CURRENCY_BY_COUNTRY[bankCountry] ||
    (bankCountry ? bankCountry : tr?.payment?.localCurrency || "Local currency");

  const fallbackBank = `${trainerName} — ${
    tr?.payment?.bankTransfer || "Bank Transfer"
  }`;

  return {
    bank: bankCountry
      ? `${bankName || fallbackBank} (${bankCountry})`
      : bankName || fallbackBank,
    currency,
    fields,
  };
}

function formatTemplate(template: string, vars: Record<string, string>) {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, value),
    template
  );
}

export default function RegisterClient({ dict }: { dict: any }) {
  const t = dict?.registerPage;

  const params = useParams<{ lang?: string }>();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const preselectedPlanId = searchParams.get("plan");

  const locale = useMemo(() => {
    if (typeof params?.lang === "string" && params.lang) {
      return params.lang;
    }
    return pathname?.split("/")[1] || "en";
  }, [params?.lang, pathname]);

  const apiEndpoint = `/${locale}/api/admin/create-user`;

  const [role, setRole] = useState<"trainee" | "trainer">("trainee");
  const [gender, setGender] = useState("Male");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCountry, setSelectedCountry] = useState<CountryName | "">("");
  const [selectedRegion, setSelectedRegion] = useState("");

  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [traineePlans, setTraineePlans] = useState<any[]>([]);
  const [traineePlansLoading, setTraineePlansLoading] = useState(false);
  const [traineePlansError, setTraineePlansError] = useState<string | null>(
    null
  );

  const [allTrainers, setAllTrainers] = useState<any[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [trainersLoading, setTrainersLoading] = useState(true);
  const [trainersError, setTrainersError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [trainerError, setTrainerError] = useState(false);

  const [paymentCountry, setPaymentCountry] =
    useState<PaymentCountry>("Taiwan");

  const [transferReference, setTransferReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const [requiresTrainerApproval, setRequiresTrainerApproval] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    phone: "",
    specialty: "",
    bio: "",
    selected_plan: "",
    trainer_id: "",
  });

  const selectedTrainer = useMemo(
    () =>
      allTrainers.find(
        (trainer) => String(trainer.id) === String(form.trainer_id)
      ) || null,
    [allTrainers, form.trainer_id]
  );

  const selectedPlan = useMemo(() => {
    const plans = role === "trainee" ? traineePlans : availablePlans;

    return plans.find(
      (plan) => String(plan.id) === String(form.selected_plan)
    );
  }, [role, availablePlans, traineePlans, form.selected_plan]);

  const traineeHasSelectedTrainer =
    role === "trainee" && Boolean(form.trainer_id);

  const activeBankDetails = useMemo<BankAccountInfo | null>(() => {
    if (role === "trainee") {
      if (!form.trainer_id) return null;
      return buildTrainerBankDetails(selectedTrainer, t);
    }

    return BANK_DETAILS[paymentCountry];
  }, [role, form.trainer_id, selectedTrainer, paymentCountry, t]);

  const effectiveSubmissionCountry = useMemo<string>(() => {
    if (role === "trainee" && selectedTrainer?.bank_country?.trim()) {
      return selectedTrainer.bank_country.trim();
    }

    return paymentCountry;
  }, [role, selectedTrainer, paymentCountry]);

  const filteredTrainers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    if (!term) return allTrainers;

    return allTrainers.filter((trainer) =>
      `${trainer.first_name || ""} ${trainer.last_name || ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [allTrainers, searchTerm]);

  useEffect(() => {
    if (t?.genders?.length && !t.genders.includes(gender)) {
      setGender(t.genders[0]);
    }
  }, [t, gender]);

  // Load admin plans for trainer registration using the secure RPC.
  useEffect(() => {
    let cancelled = false;

    const fetchPlans = async () => {
      setPlansLoading(true);
      setPlansError(null);

      try {
        const { data, error } = await supabase.rpc(
          "get_registration_plans"
        );

        if (error) throw error;

        if (cancelled) return;

        const orderedPlans = data || [];

        setAvailablePlans(orderedPlans);

        if (preselectedPlanId) {
          const matchingPlan = orderedPlans.find(
            (plan: any) =>
              String(plan.id) === String(preselectedPlanId)
          );

          if (matchingPlan) {
            setRole("trainer");
            setForm((current) => ({
              ...current,
              selected_plan: String(matchingPlan.id),
              trainer_id: "",
            }));
          }
        }
      } catch (err: any) {
        console.error("Failed to load admin membership plans:", err);

        if (!cancelled) {
          setAvailablePlans([]);
          setPlansError(
            err?.message || "Unable to load membership plans."
          );
        }
      } finally {
        if (!cancelled) setPlansLoading(false);
      }
    };

    fetchPlans();

    return () => {
      cancelled = true;
    };
  }, [preselectedPlanId]);

  // Load active trainers and their own_plans.
  useEffect(() => {
    let cancelled = false;

    const fetchTrainers = async () => {
      setTrainersLoading(true);
      setTrainersError(null);

      try {
        let trainersData: any[] | null = null;
        let nestedCountAvailable = true;

        const nestedResult = await supabase
          .from("users")
          .select(
            "id, first_name, last_name, specialty, selected_plan, own_plans, bank_country, bank_name, bank_full_name, bank_branch_code, bank_account_type, bank_account_number, bank_rut, trainees:users!trainer_id(count)"
          )
          .eq("role", "trainer")
          .eq("status", "active")
          .order("first_name", { ascending: true });

        if (nestedResult.error) {
          console.warn(
            "Nested trainer count query failed. Trying fallback query:",
            nestedResult.error
          );

          nestedCountAvailable = false;

          const fallbackResult = await supabase
            .from("users")
            .select(
              "id, first_name, last_name, specialty, selected_plan, own_plans, bank_country, bank_name, bank_full_name, bank_branch_code, bank_account_type, bank_account_number, bank_rut"
            )
            .eq("role", "trainer")
            .eq("status", "active")
            .order("first_name", { ascending: true });

          if (fallbackResult.error) throw fallbackResult.error;
          trainersData = fallbackResult.data || [];
        } else {
          trainersData = nestedResult.data || [];
        }

        // Capacity is based on the trainer's own membership plan.
        let capacityPlans: any[] = [];

        try {
          const { data, error: capacityError } = await supabase.rpc(
            "get_registration_plans"
          );

          if (capacityError) throw capacityError;

          capacityPlans = data || [];
        } catch (planError) {
          console.warn("Could not load trainer capacity plans:", planError);
        }

        if (cancelled) return;

        const mappedTrainers = (trainersData || []).map((trainer: any) => {
          const matchingPlan = capacityPlans.find(
            (plan) => String(plan.id) === String(trainer.selected_plan)
          );

          return {
            id: trainer.id,
            first_name: trainer.first_name,
            last_name: trainer.last_name,
            specialty: trainer.specialty,
            own_plans: Array.isArray(trainer.own_plans)
              ? trainer.own_plans
              : [],
            bank_country: trainer.bank_country ?? null,
            bank_name: trainer.bank_name ?? null,
            bank_full_name: trainer.bank_full_name ?? null,
            bank_branch_code: trainer.bank_branch_code ?? null,
            bank_account_type: trainer.bank_account_type ?? null,
            bank_account_number: trainer.bank_account_number ?? null,
            bank_rut: trainer.bank_rut ?? null,
            trainee_limit: matchingPlan?.trainee_limit ?? 3,
            trainee_count: nestedCountAvailable
              ? Number(trainer.trainees?.[0]?.count ?? 0)
              : 0,
            trainee_count_available: nestedCountAvailable,
          };
        });

        setAllTrainers(mappedTrainers);
      } catch (err: any) {
        console.error("Failed to fetch trainers:", err);

        if (!cancelled) {
          setAllTrainers([]);
          setTrainersError(
            err?.message || "Unable to load trainers. Please refresh the page."
          );
        }
      } finally {
        if (!cancelled) setTrainersLoading(false);
      }
    };

    fetchTrainers();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load the selected trainer's plans immediately after trainer selection.
  useEffect(() => {
    let cancelled = false;

    const fetchTraineePlans = async () => {
      if (role !== "trainee" || !selectedTrainer) {
        setTraineePlans([]);
        setTraineePlansError(null);
        setTraineePlansLoading(false);
        return;
      }

      setTraineePlansLoading(true);
      setTraineePlansError(null);
      setTraineePlans([]);

      try {
        const planIds = Array.isArray(selectedTrainer.own_plans)
          ? selectedTrainer.own_plans
          : [];

        if (!planIds.length) {
          setTraineePlans([]);
          return;
        }

        const { data, error: plansError } = await supabase
          .from("plans")
          .select("id, title, price, trainee_limit")
          .in("id", planIds);

        if (plansError) throw plansError;

        if (!cancelled) {
          const orderedPlans = planIds
            .map((id: string) =>
              (data || []).find(
                (plan: any) => String(plan.id) === String(id)
              )
            )
            .filter(Boolean);

          setTraineePlans(orderedPlans);

          // Clear a plan if it does not belong to the selected trainer.
          setForm((current) => {
            const stillAvailable = orderedPlans.some(
              (plan: any) =>
                String(plan.id) === String(current.selected_plan)
            );

            return stillAvailable
              ? current
              : { ...current, selected_plan: "" };
          });
        }
      } catch (err: any) {
        console.error("Failed to load selected trainer plans:", err);

        if (!cancelled) {
          setTraineePlans([]);
          setTraineePlansError(
            err?.message || "Unable to load this trainer's plans."
          );
        }
      } finally {
        if (!cancelled) setTraineePlansLoading(false);
      }
    };

    fetchTraineePlans();

    return () => {
      cancelled = true;
    };
  }, [role, selectedTrainer]);

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleContinueToStepTwo = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!validateStepOne()) return;

    setStep(2);
  };

  const validateStepOne = () => {
    if (role === "trainee" && !form.trainer_id) {
      setTrainerError(true);
      setError(
        t?.errors?.trainerRequired ||
          "Please select a trainer before continuing."
      );
      return false;
    }

    setTrainerError(false);

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError(
        t?.errors?.nameRequired ||
          "Please enter your first and last name."
      );
      return false;
    }

    if (!form.email.trim() || !form.password) {
      setError(
        t?.errors?.emailPasswordRequired ||
          "Please enter your email and password."
      );
      return false;
    }

    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setError(
        t?.errors?.passwordMin ||
          "Your password must contain at least 8 characters."
      );
      return false;
    }

    if (!selectedCountry || !selectedRegion) {
      setError(
        t?.errors?.locationRequired ||
          "Please select your country and region."
      );
      return false;
    }

    if (role === "trainer") {
      if (plansLoading) {
        setError("Please wait while membership plans load.");
        return false;
      }

      if (!form.selected_plan) {
        setError(
          t?.errors?.planRequired || "Please select a membership plan."
        );
        return false;
      }

      if (!selectedPlan) {
        setError("The selected membership plan is unavailable.");
        return false;
      }
    }

    if (role === "trainee" && form.trainer_id) {
      const selected = allTrainers.find(
        (trainer) => String(trainer.id) === String(form.trainer_id)
      );

      if (!selected) {
        setTrainerError(true);
        setError(
          t?.errors?.trainerRequired || "Please select a valid trainer."
        );
        return false;
      }

      if (
        selected.trainee_count_available &&
        selected.trainee_count >= selected.trainee_limit
      ) {
        setError(
          t?.status?.maxCapacity || "This trainer has reached capacity."
        );
        return false;
      }

      if (traineePlansLoading) {
        setError("Please wait while this trainer's plans load.");
        return false;
      }

      if (!form.selected_plan) {
        setError(
          t?.errors?.planRequired || "Please select a membership plan."
        );
        return false;
      }

      if (!selectedPlan) {
        setError(
          "The selected plan is unavailable. Please select a valid plan."
        );
        return false;
      }
    }

    return true;
  };

  const handleReceiptChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;

    setError(null);

    if (!file) {
      setReceiptFile(null);
      setReceiptPreview(null);
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError(
        t?.errors?.imageRequired || "Please upload an image file."
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE) {
      setError(
        t?.errors?.imageTooLarge ||
          "The receipt image must be 5 MB or smaller."
      );
      event.target.value = "";
      return;
    }

    if (receiptPreview) URL.revokeObjectURL(receiptPreview);

    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const handleSubmitPayment = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!validateStepOne()) {
      setStep(1);
      return;
    }

    if (!selectedPlan) {
      setError(
        t?.errors?.planRequired ||
          "The selected membership plan is unavailable. Please select it again."
      );
      setStep(1);
      return;
    }

    if (role === "trainee" && !activeBankDetails) {
      setError(t?.payment?.dataUnavailable || "Data unavailable");
      return;
    }

    if (!transferReference.trim()) {
      setError(
        t?.errors?.referenceRequired ||
          "Please enter your bank transfer reference/code."
      );
      return;
    }

    if (!receiptFile) {
      setError(
        t?.errors?.receiptRequired ||
          "Please upload a picture of your transfer receipt."
      );
      return;
    }

    setLoading(true);

    try {
      const body = new FormData();

      body.append("mode", "with_approval");
      body.append("role", role);
      body.append("gender", gender);
      body.append("first_name", form.first_name.trim());
      body.append("last_name", form.last_name.trim());
      body.append("email", form.email.trim());
      body.append("password", form.password);
      body.append("phone", form.phone.trim());
      body.append("address", `${selectedRegion}, ${selectedCountry}`);

      body.append(
        "specialty",
        role === "trainer" ? form.specialty.trim() : ""
      );

      body.append("bio", role === "trainer" ? form.bio.trim() : "");

      // Send the selected plan for both roles.
      body.append("selected_plan", form.selected_plan);

      body.append(
        "trainer_id",
        role === "trainee" ? form.trainer_id : ""
      );

      body.append("country", effectiveSubmissionCountry);
      body.append("transfer_reference", transferReference.trim());
      body.append("receipt", receiptFile);

      const res = await fetch(apiEndpoint, {
        method: "POST",
        body,
      });

      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          payload?.error ||
            t?.errors?.submitFailed ||
            "Unable to complete registration and payment."
        );
      }

      setRequiresTrainerApproval(role === "trainee");
      setSubmitted(true);
      setStep(3);
    } catch (err: any) {
      setError(
        err?.message ||
          t?.errors?.submitFailed ||
          "Unable to submit your payment information."
      );
    } finally {
      setLoading(false);
    }
  };

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setError(
        t?.errors?.copyFailed ||
          "Could not copy automatically. Please select and copy the bank detail."
      );
    }
  };

  if (!t) return null;

  const stepLabel = formatTemplate(
    t.steps?.label || "Registration · Step {step} of 3",
    { step: String(step) }
  );

  const trainerName = selectedTrainer
    ? `${selectedTrainer.first_name} ${selectedTrainer.last_name}`.trim()
    : "";

  return (
    <main className="min-h-screen flex flex-col bg-[#0b0b0b] text-white font-sans">
      <section className="flex-1 flex items-center justify-center px-5 py-24 md:py-32">
        <div className="w-full max-w-6xl grid md:grid-cols-[1.1fr_0.9fr] gap-12 items-start">
          <div className="bg-[#111] p-6 md:p-10 rounded-[2.5rem] shadow-2xl border border-white/5">
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-5">
                {[1, 2, 3].map((number) => (
                  <div key={number} className="flex items-center gap-2 flex-1">
                    <div
                      className={`h-1.5 flex-1 rounded-full ${
                        step >= number ? "bg-orange-500" : "bg-slate-800"
                      }`}
                    />
                  </div>
                ))}
              </div>

              <p className="text-orange-500 text-[10px] font-black tracking-[0.25em] uppercase mb-3">
                {stepLabel}
              </p>

              {step === 1 && (
                <>
                  <h2
                    className="text-4xl font-black italic uppercase tracking-tighter leading-none mb-2"
                    dangerouslySetInnerHTML={{ __html: t.title }}
                  />
                  <p className="text-slate-500 text-sm font-medium">
                    {t.hasAccount}{" "}
                    <LocalizedLink
                      href="/login"
                      className="text-orange-500 hover:underline font-bold"
                    >
                      {t.signIn}
                    </LocalizedLink>
                  </p>
                </>
              )}

              {step === 2 && (
                <>
                  <h2
                    className="text-4xl font-black italic uppercase tracking-tighter leading-none mb-2"
                    dangerouslySetInnerHTML={{
                      __html:
                        t.payment?.title ||
                        'Payment <span class="text-orange-500">details</span>',
                    }}
                  />
                  <p className="text-slate-500 text-sm">
                    {role === "trainee" && selectedTrainer
                      ? formatTemplate(
                          t.payment?.traineeSubtitle ||
                            "Transfer the payment to {trainer} and submit the receipt for trainer approval.",
                          { trainer: trainerName }
                        )
                      : t.payment?.trainerSubtitle ||
                        "Transfer the membership payment and submit the receipt for manual verification."}
                  </p>
                </>
              )}

              {step === 3 && (
                <>
                  <h2
                    className="text-4xl font-black italic uppercase tracking-tighter leading-none mb-2"
                    dangerouslySetInnerHTML={{
                      __html:
                        t.success?.title ||
                        'Submission <span class="text-orange-500">received</span>',
                    }}
                  />
                  <p className="text-slate-500 text-sm">
                    {requiresTrainerApproval
                      ? t.success?.trainerApprovalSubtitle ||
                        "Your account is pending trainer verification of your transfer."
                      : t.success?.defaultSubtitle ||
                        "Your registration is complete."}
                  </p>
                </>
              )}
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-xs font-bold">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {step === 1 && (
              <form onSubmit={handleContinueToStepTwo} className="space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <RoleButton
                    active={role === "trainee"}
                    onClick={() => {
                      setRole("trainee");
                      setTrainerError(false);
                      setError(null);
                      setForm((current) => ({
                        ...current,
                        selected_plan: "",
                      }));
                    }}
                    icon={<User size={16} />}
                    label={t.roles.trainee}
                  />

                  <RoleButton
                    active={role === "trainer"}
                    onClick={() => {
                      setRole("trainer");
                      setTrainerError(false);
                      setError(null);
                      setShowResults(false);
                      setTraineePlans([]);
                      setTraineePlansError(null);
                      setForm((current) => ({
                        ...current,
                        trainer_id: "",
                        selected_plan: "",
                      }));
                    }}
                    icon={<Zap size={16} />}
                    label={t.roles.trainer}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <input
                    name="first_name"
                    placeholder={t.placeholders.firstName}
                    required
                    value={form.first_name}
                    onChange={handleChange}
                    className="input-field"
                  />
                  <input
                    name="last_name"
                    placeholder={t.placeholders.lastName}
                    required
                    value={form.last_name}
                    onChange={handleChange}
                    className="input-field"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-slate-600 tracking-widest ml-1 flex items-center gap-1">
                    <MapPin size={10} />
                    {t.labels?.location || "Location"}
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={selectedCountry}
                      onChange={(event) => {
                        setSelectedCountry(event.target.value as CountryName);
                        setSelectedRegion("");
                      }}
                      required
                      className="input-field appearance-none"
                    >
                      <option value="">
                        {t.placeholders?.country || "Country"}
                      </option>
                      {COUNTRIES.map((country) => (
                        <option key={country} value={country}>
                          {t.countries?.[country] || country}
                        </option>
                      ))}
                    </select>

                    <select
                      value={selectedRegion}
                      onChange={(event) => setSelectedRegion(event.target.value)}
                      required
                      disabled={!selectedCountry}
                      className={`input-field appearance-none ${
                        !selectedCountry ? "opacity-30" : ""
                      }`}
                    >
                      <option value="">
                        {selectedCountry
                          ? selectedCountry === "Australia"
                            ? t.placeholders?.state || "State"
                            : t.placeholders?.region || "Region"
                          : t.placeholders?.selectCountryFirst ||
                            "Select Country First"}
                      </option>
                      {selectedCountry &&
                        LOCATIONS_DATA[selectedCountry].map((region) => (
                          <option key={region} value={region}>
                            {t.regions?.[region] || region}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-slate-600 tracking-widest ml-1">
                    {t.labels.gender}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {t.genders.map((value: string) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setGender(value)}
                        className={`py-2.5 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest ${
                          gender === value
                            ? "border-orange-500 bg-orange-500/10 text-orange-500"
                            : "border-slate-800 bg-[#161616] text-slate-500"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="tel"
                  name="phone"
                  placeholder={t.placeholders?.phone || "Phone number"}
                  value={form.phone}
                  onChange={handleChange}
                  className="input-field w-full"
                />

                <input
                  type="email"
                  name="email"
                  placeholder={t.placeholders.email}
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  className="input-field w-full"
                />

                <input
                  type="password"
                  name="password"
                  placeholder={t.placeholders.password}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  className="input-field w-full"
                />

                {role === "trainee" && (
                  <div className="space-y-4 relative">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest ml-1 flex items-center gap-2">
                        <Users size={12} />
                        {t.labels.findTrainer}
                        <span className="text-red-400">*</span>
                      </label>

                      <div className="relative">
                        <Search
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600"
                          size={14}
                        />
                        <input
                          type="text"
                          placeholder={
                            t.placeholders.searchTrainer ||
                            "Search and select a trainer"
                          }
                          value={searchTerm}
                          onFocus={() => setShowResults(true)}
                          onChange={(event) => {
                            const value = event.target.value;
                            setSearchTerm(value);
                            setShowResults(true);
                            setTrainerError(false);
                            setError(null);
                            setTraineePlans([]);
                            setTraineePlansError(null);

                            setForm((current) => ({
                              ...current,
                              trainer_id: "",
                              selected_plan: "",
                            }));
                          }}
                          aria-invalid={trainerError}
                          aria-describedby={
                            trainerError ? "trainer-field-error" : undefined
                          }
                          className={`input-field w-full pl-11 ${
                            trainerError
                              ? "!border-red-500 !bg-red-500/5"
                              : ""
                          }`}
                        />

                        {searchTerm && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchTerm("");
                              setForm((current) => ({
                                ...current,
                                trainer_id: "",
                                selected_plan: "",
                              }));
                              setTraineePlans([]);
                              setTraineePlansError(null);
                              setTrainerError(false);
                              setShowResults(true);
                            }}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                            aria-label="Clear trainer search"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {trainerError && (
                        <p
                          id="trainer-field-error"
                          role="alert"
                          className="flex items-center gap-2 text-xs font-bold text-red-400 mt-2"
                        >
                          <AlertCircle size={14} />
                          {t.errors?.trainerRequired ||
                            "Please select a trainer from the list."}
                        </p>
                      )}

                      {showResults && (
                        <div className="absolute z-50 w-full mt-2 bg-[#161616] border border-white/10 rounded-2xl shadow-2xl max-h-60 overflow-y-auto divide-y divide-white/5">
                          {trainersLoading ? (
                            <div className="p-5 text-xs text-slate-400 text-center">
                              Loading trainers...
                            </div>
                          ) : trainersError ? (
                            <div className="p-5 text-xs text-red-400 text-center">
                              {trainersError}
                            </div>
                          ) : filteredTrainers.length ? (
                            filteredTrainers.map((trainer) => {
                              const isFull =
                                trainer.trainee_count_available &&
                                trainer.trainee_count >= trainer.trainee_limit;

                              return (
                                <button
                                  key={trainer.id}
                                  type="button"
                                  disabled={Boolean(isFull)}
                                  onClick={() => {
                                    setSearchTerm(
                                      `${trainer.first_name} ${trainer.last_name}`.trim()
                                    );

                                    setForm((current) => ({
                                      ...current,
                                      trainer_id: trainer.id,
                                      selected_plan: "",
                                    }));

                                    setTraineePlans([]);
                                    setTraineePlansError(null);
                                    setTrainerError(false);
                                    setError(null);
                                    setShowResults(false);
                                  }}
                                  className={`w-full px-5 py-4 text-left transition-colors group flex justify-between items-center ${
                                    isFull
                                      ? "opacity-40 cursor-not-allowed"
                                      : "hover:bg-orange-500/10"
                                  }`}
                                >
                                  <div>
                                    <p
                                      className={`text-sm font-bold ${
                                        isFull
                                          ? "text-slate-500"
                                          : "text-white group-hover:text-orange-500"
                                      }`}
                                    >
                                      {trainer.first_name} {trainer.last_name}
                                    </p>
                                    <p className="text-[9px] uppercase text-slate-500 font-black tracking-tighter">
                                      {isFull
                                        ? t.status.maxCapacity
                                        : trainer.specialty ||
                                          t.status?.defaultSpecialty ||
                                          "Elite Coach"}
                                    </p>
                                  </div>

                                  <span className="text-[10px] font-black text-slate-400">
                                    {trainer.trainee_count_available
                                      ? `${trainer.trainee_count} / ${trainer.trainee_limit}`
                                      : "Available"}
                                  </span>
                                </button>
                              );
                            })
                          ) : (
                            <div className="p-5 text-[10px] text-slate-500 uppercase font-black text-center">
                              {t.status.noCoach || "No trainers available"}
                            </div>
                          )}
                        </div>
                      )}

                      {form.trainer_id && selectedTrainer && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle
                              size={15}
                              className="text-emerald-400 shrink-0"
                            />
                            <span className="text-xs font-bold text-emerald-400 truncate">
                              {trainerName}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setForm((current) => ({
                                ...current,
                                trainer_id: "",
                                selected_plan: "",
                              }));
                              setTraineePlans([]);
                              setTraineePlansError(null);
                              setSearchTerm("");
                              setTrainerError(false);
                              setShowResults(true);
                            }}
                            className="text-slate-500 hover:text-red-400"
                            aria-label="Remove selected trainer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Trainee membership selection: Step 1 */}
                    {selectedTrainer && (
                      <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-5 space-y-3">
                        <label className="text-[10px] uppercase font-black text-orange-500 tracking-widest flex items-center gap-2">
                          <ShieldCheck size={13} />
                          {t.labels?.membership || "Membership plan"}
                          <span className="text-red-400">*</span>
                        </label>

                        {traineePlansLoading ? (
                          <p className="text-sm text-slate-400">
                            Loading {trainerName}'s plans...
                          </p>
                        ) : traineePlansError ? (
                          <p className="text-sm text-red-400">
                            {traineePlansError}
                          </p>
                        ) : traineePlans.length > 0 ? (
                          <>
                            <select
                              name="selected_plan"
                              required
                              value={form.selected_plan}
                              onChange={handleChange}
                              className="input-field w-full border-orange-500/30 text-white font-bold appearance-none"
                            >
                              <option value="">
                                {t.placeholders?.selectPlan || "Select a plan"}
                              </option>
                              {traineePlans.map((plan) => (
                                <option key={plan.id} value={plan.id}>
                                  {plan.title} — {plan.price}
                                </option>
                              ))}
                            </select>

                            {selectedPlan && (
                              <div className="border-t border-orange-500/20 pt-3">
                                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-black">
                                  {t.labels?.selectedMembership ||
                                    "Selected membership"}
                                </p>
                                <div className="flex justify-between items-center gap-3 mt-1">
                                  <p className="font-black text-white">
                                    {selectedPlan.title}
                                  </p>
                                  <p className="text-xl font-black text-orange-400">
                                    {selectedPlan.price}
                                  </p>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-amber-400">
                            This trainer has no membership plans available.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {role === "trainer" && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-black text-orange-500 tracking-widest ml-1 flex items-center gap-2">
                        <ShieldCheck size={12} />
                        {t.labels.membership}
                        <span className="text-red-400">*</span>
                      </label>

                      {plansLoading ? (
                        <p className="text-sm text-slate-400">
                          Loading membership plans...
                        </p>
                      ) : plansError ? (
                        <p className="text-sm text-red-400">{plansError}</p>
                      ) : availablePlans.length > 0 ? (
                        <select
                          name="selected_plan"
                          required
                          value={form.selected_plan}
                          onChange={handleChange}
                          className="input-field w-full border-orange-500/20 text-orange-500 font-bold appearance-none bg-[#161616]"
                        >
                          <option value="">
                            {t.placeholders.selectPlan}
                          </option>
                          {availablePlans.map((plan) => (
                            <option key={plan.id} value={plan.id}>
                              {plan.title} ({plan.price})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-sm text-amber-400">
                          No membership plans are currently available.
                        </p>
                      )}
                    </div>

                    <input
                      name="specialty"
                      placeholder={t.placeholders.specialty}
                      value={form.specialty}
                      onChange={handleChange}
                      className="input-field w-full"
                    />

                    <textarea
                      name="bio"
                      placeholder={
                        t.placeholders?.bio ||
                        "Short professional bio (optional)"
                      }
                      value={form.bio}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          bio: event.target.value,
                        }))
                      }
                      rows={3}
                      className="input-field w-full resize-y"
                    />

                    {selectedPlan && (
                      <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-4">
                        <p className="text-[10px] uppercase tracking-widest text-slate-500 font-black">
                          {t.labels?.selectedMembership ||
                            "Selected membership"}
                        </p>
                        <p className="text-lg font-black text-orange-400">
                          {selectedPlan.title} · {selectedPlan.price}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    loading ||
                    (trainersLoading && role === "trainee") ||
                    (role === "trainee" && traineePlansLoading) ||
                    (role === "trainer" && plansLoading)
                  }
                  className="w-full bg-orange-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-orange-500 disabled:opacity-50 transition-all flex items-center justify-center gap-2 group"
                >
                  {loading
                    ? t.buttons?.creating || "Creating account..."
                    : t.buttons?.continueToPayment || "Continue to payment"}
                  {!loading && (
                    <ChevronRight
                      size={14}
                      className="group-hover:translate-x-1 transition-transform"
                    />
                  )}
                </button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={handleSubmitPayment} className="space-y-5">
                {/* Selected membership and price for both roles */}
                {selectedPlan && (
                  <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-5">
                    <p className="text-[10px] uppercase tracking-widest text-slate-500 font-black">
                      {t.labels?.selectedMembership || "Selected membership"}
                    </p>

                    {role === "trainee" && (
                      <p className="text-xs text-slate-500 mt-1">
                        {trainerName}
                      </p>
                    )}

                    <div className="flex justify-between items-center gap-3 mt-2">
                      <p className="font-black text-white">
                        {selectedPlan.title}
                      </p>
                      <p className="text-xl font-black text-orange-400">
                        {selectedPlan.price}
                      </p>
                    </div>
                  </div>
                )}

                {role === "trainer" && (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      ["Australia", "Taiwan", "Chile"] as PaymentCountry[]
                    ).map((country) => (
                      <button
                        key={country}
                        type="button"
                        onClick={() => setPaymentCountry(country)}
                        className={`rounded-xl border p-3 text-[10px] font-black uppercase tracking-wide transition-all ${
                          paymentCountry === country
                            ? "border-orange-500 bg-orange-500/10 text-orange-400"
                            : "border-slate-800 bg-[#161616] text-slate-500"
                        }`}
                      >
                        {t.countries?.[country] || country}
                      </button>
                    ))}
                  </div>
                )}

                {activeBankDetails ? (
                  <div className="rounded-2xl border border-white/10 bg-[#161616] p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-orange-500/10 p-3 text-orange-500">
                        <Wallet size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-widest text-slate-500 font-black">
                          {t.payment?.transferTo || "Transfer to"}
                        </p>
                        <h3 className="font-black text-white">
                          {activeBankDetails.bank}
                        </h3>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {activeBankDetails.fields.map((field) => (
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
                            aria-label={field.label}
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <p className="text-[10px] text-slate-500">
                      {formatTemplate(
                        t.payment?.currencyNote ||
                          "Currency: {currency}. Make sure the transferred amount matches your selected membership price, where applicable.",
                        { currency: activeBankDetails.currency }
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 text-xs text-amber-300 font-bold space-y-1">
                    <div>
                      {t.payment?.dataUnavailable || "Data unavailable"}
                    </div>
                    {traineeHasSelectedTrainer && (
                      <p className="text-[10px] text-amber-200/70 font-medium">
                        {formatTemplate(
                          t.payment?.trainerBankMissing ||
                            "Trainer {trainer} has no bank details returned.",
                          { trainer: trainerName }
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest ml-1">
                    {t.payment?.referenceLabel ||
                      "Bank transfer reference / transaction code"}
                  </label>
                  <input
                    value={transferReference}
                    onChange={(event) =>
                      setTransferReference(event.target.value)
                    }
                    required
                    placeholder={
                      t.payment?.referencePlaceholder ||
                      "Enter the transfer reference"
                    }
                    className="input-field w-full"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest ml-1">
                    {t.payment?.receiptLabel || "Transfer receipt image"}
                  </label>

                  <label className="min-h-36 border-2 border-dashed border-slate-800 hover:border-orange-500/50 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors bg-[#161616]">
                    {receiptPreview ? (
                      <div className="relative w-full">
                        <img
                          src={receiptPreview}
                          alt={t.payment?.receiptPreviewAlt || "Receipt"}
                          className="max-h-52 mx-auto rounded-xl object-contain"
                        />
                        <span className="mt-3 flex justify-center items-center gap-2 text-xs text-orange-400 font-bold">
                          <ImagePlus size={14} />
                          {t.payment?.changeReceipt || "Change receipt"}
                        </span>
                      </div>
                    ) : (
                      <>
                        <UploadCloud size={28} className="text-orange-500" />
                        <span className="text-sm font-bold">
                          {t.payment?.uploadReceipt ||
                            "Upload receipt picture"}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {t.payment?.receiptHint ||
                            "JPG, PNG or WEBP · Maximum 5 MB"}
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
                      <span className="truncate">{receiptFile.name}</span>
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

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep(1);
                    }}
                    disabled={loading}
                    className="px-5 py-4 rounded-2xl border border-slate-800 text-slate-400 hover:text-white flex items-center gap-2 text-[10px] font-black uppercase"
                  >
                    <ChevronLeft size={14} />
                    {t.buttons?.back || "Back"}
                  </button>

                  <button
                    type="submit"
                    disabled={
                      loading ||
                      !selectedPlan ||
                      (role === "trainee" && !activeBankDetails)
                    }
                    className="flex-1 bg-orange-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-orange-500 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    {loading
                      ? t.buttons?.submitting || "Submitting..."
                      : t.buttons?.submitForApproval ||
                        "Submit for approval"}
                    {!loading && <ChevronRight size={14} />}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && submitted && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center">
                  <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
                    <CheckCircle size={34} className="text-emerald-400" />
                  </div>

                  <h3 className="text-xl font-black uppercase italic text-white">
                    {t.success?.heading || "Successfully submitted"}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {requiresTrainerApproval
                      ? formatTemplate(
                          t.success?.trainerPendingBody ||
                            "Your account has been created and is waiting for {trainer} to verify your transfer in their dashboard.",
                          { trainer: trainerName }
                        )
                      : t.success?.activeBody ||
                        "Your account is active and ready to use."}
                  </p>
                </div>

                {requiresTrainerApproval && (
                  <div className="rounded-2xl bg-[#161616] border border-white/5 p-5 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        {t.success?.statusLabel || "Account status"}
                      </span>
                      <span className="text-amber-400 font-black uppercase text-xs">
                        {t.success?.pendingTrainerApproval ||
                          "Pending trainer approval"}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        {t.success?.countryLabel || "Payment country"}
                      </span>
                      <span className="font-bold">
                        {t.countries?.[effectiveSubmissionCountry] ||
                          effectiveSubmissionCountry}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm gap-4">
                      <span className="text-slate-500">
                        {t.success?.referenceLabel || "Reference"}
                      </span>
                      <span className="font-bold text-right break-all">
                        {transferReference}
                      </span>
                    </div>
                  </div>
                )}

                <LocalizedLink
                  href="/login"
                  className="w-full bg-orange-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-orange-500 transition-all flex items-center justify-center gap-2"
                >
                  {t.buttons?.goToLogin || "Go to login"}
                  <ChevronRight size={14} />
                </LocalizedLink>
              </div>
            )}
          </div>

          <div className="hidden md:flex flex-col space-y-10 pt-8">
            <div>
              <h3
                className="text-7xl font-black italic uppercase leading-[0.85] tracking-tighter mb-4"
                dangerouslySetInnerHTML={{ __html: t.marketing.hero }}
              />
              <p className="text-slate-400 text-xl font-medium max-w-md">
                {t.marketing.sub}
              </p>
            </div>

            <div className="grid gap-4">
              {t.marketing.benefits.map(
                (benefit: any, index: number) => (
                  <BenefitItem
                    key={index}
                    title={benefit.title}
                    desc={benefit.desc}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </section>

      <style jsx>{`
        .input-field {
          background: #161616;
          border: 1px solid #262626;
          border-radius: 16px;
          padding: 14px 18px;
          font-size: 14px;
          font-weight: 600;
          color: white;
          outline: none;
          transition: all 0.3s;
          width: 100%;
        }

        .input-field:focus {
          border-color: #ff6b1a;
          box-shadow: 0 0 0 4px rgba(255, 107, 26, 0.1);
        }

        .input-field:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .input-field[aria-invalid="true"] {
          border-color: #ef4444;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.12);
        }
      `}</style>

      <Footer dict={dict} />
    </main>
  );
}

function RoleButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all font-black text-[11px] uppercase tracking-widest ${
        active
          ? "border-orange-600 bg-orange-600/10 text-orange-600 shadow-inner"
          : "border-slate-800 bg-[#161616] text-slate-500 hover:border-slate-700"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function BenefitItem({
  title,
  desc,
}: {
  title: string;
  desc: string;
}) {
  return (
    <div className="flex gap-4 group">
      <div className="bg-orange-600/10 p-3 rounded-2xl h-fit group-hover:bg-orange-600/20 transition-colors">
        <CheckCircle className="text-orange-600" size={20} />
      </div>
      <div>
        <h4 className="font-black uppercase italic text-sm tracking-tight text-white">
          {title}
        </h4>
        <p className="text-slate-500 text-xs font-bold leading-tight">
          {desc}
        </p>
      </div>
    </div>
  );
}
