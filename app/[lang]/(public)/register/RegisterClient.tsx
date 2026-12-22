
"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  useParams,
  usePathname,
  useSearchParams,
} from "next/navigation";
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

const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;

function buildTrainerBankDetails(
  trainer: any,
  tr: any
): BankAccountInfo | null {
  if (!trainer) return null;

  const fields: BankField[] = [];

  const pushIfPresent = (label: string, val: any) => {
    if (
      val !== undefined &&
      val !== null &&
      String(val).trim() !== ""
    ) {
      fields.push({
        label,
        value: String(val).trim(),
      });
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

  pushIfPresent(
    tr?.bankFields?.rut || "RUT",
    trainer.bank_rut
  );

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
    (bankCountry
      ? bankCountry
      : tr?.payment?.localCurrency || "Local currency");

  const fallbackBank = `${trainerName} — ${
    tr?.payment?.bankTransfer || "Bank Transfer"
  }`;

  const title = bankName || fallbackBank;

  return {
    bank: bankCountry
      ? `${title} (${bankCountry})`
      : title,
    currency,
    fields,
  };
}

function formatTemplate(
  template: string,
  vars: Record<string, string>
) {
  return Object.entries(vars).reduce(
    (acc, [key, value]) =>
      acc.replaceAll(`{${key}}`, value),
    template
  );
}

export default function RegisterClient({
  dict,
}: {
  dict: any;
}) {
  const t = dict?.registerPage;

  const params = useParams<{ lang?: string }>();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read the selected plan ID from the pricing page URL.
  // Example: /register?plan=PLAN_UUID
  const preselectedPlanId = searchParams.get("plan");

  const locale = useMemo(() => {
    if (typeof params?.lang === "string" && params.lang) {
      return params.lang;
    }

    const segment = pathname?.split("/")[1];

    return segment || "en";
  }, [params?.lang, pathname]);

  const apiEndpoint = `/${locale}/api/admin/create-user`;

  const [role, setRole] = useState<"trainee" | "trainer">(
    "trainee"
  );

  const [gender, setGender] = useState("Male");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCountry, setSelectedCountry] = useState<
    CountryName | ""
  >("");

  const [selectedRegion, setSelectedRegion] = useState("");
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [allTrainers, setAllTrainers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showResults, setShowResults] = useState(false);

  const [paymentCountry, setPaymentCountry] =
    useState<PaymentCountry>("Taiwan");

  const [transferReference, setTransferReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(
    null
  );

  const [requiresTrainerApproval, setRequiresTrainerApproval] =
    useState(false);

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

  useEffect(() => {
    if (t?.genders?.length && !t.genders.includes(gender)) {
      setGender(t.genders[0]);
    }
  }, [t, gender]);

  // Load plans and trainers.
  // If a plan ID is supplied in the URL, select it automatically.
  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("own_plans")
          .eq("id", ADMIN_UID)
          .maybeSingle();

        if (userError) {
          throw userError;
        }

        let plansData: any[] = [];

        if (userData?.own_plans?.length) {
          const { data: filteredPlans, error: plansError } =
            await supabase
              .from("plans")
              .select("id, title, trainee_limit, price")
              .in("id", userData.own_plans);

          if (plansError) {
            throw plansError;
          }

          if (filteredPlans) {
            plansData = filteredPlans;

            if (!cancelled) {
              setAvailablePlans(filteredPlans);

              // Automatically select the plan passed from pricing.
              const matchingPlan = preselectedPlanId
                ? filteredPlans.find(
                    (plan: any) =>
                      String(plan.id) ===
                      String(preselectedPlanId)
                  )
                : null;

              if (matchingPlan) {
                setRole("trainer");

                setForm((current) => ({
                  ...current,
                  selected_plan: matchingPlan.id,
                }));
              }
            }
          }
        }

        const {
          data: trainersData,
          error: trainersError,
        } = await supabase
          .from("users")
          .select(
            "id, first_name, last_name, specialty, selected_plan, bank_country, bank_name, bank_full_name, bank_branch_code, bank_account_type, bank_account_number, bank_rut, trainees:users!trainer_id(count)"
          )
          .eq("role", "trainer")
          .eq("status", "active");

        if (trainersError) {
          console.error(
            "Failed to fetch trainers:",
            trainersError
          );
        } else if (trainersData && !cancelled) {
          setAllTrainers(
            trainersData.map((trainer: any) => ({
              id: trainer.id,
              first_name: trainer.first_name,
              last_name: trainer.last_name,
              specialty: trainer.specialty,

              bank_country: trainer.bank_country ?? null,
              bank_name: trainer.bank_name ?? null,
              bank_full_name: trainer.bank_full_name ?? null,
              bank_branch_code:
                trainer.bank_branch_code ?? null,
              bank_account_type:
                trainer.bank_account_type ?? null,
              bank_account_number:
                trainer.bank_account_number ?? null,
              bank_rut: trainer.bank_rut ?? null,

              trainee_limit:
                plansData.find(
                  (plan) =>
                    plan.id === trainer.selected_plan
                )?.trainee_limit || 3,

              trainee_count:
                trainer.trainees?.[0]?.count || 0,
            }))
          );
        }
      } catch (err) {
        console.error("Failed to load registration data:", err);
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [preselectedPlanId]);

  useEffect(() => {
    return () => {
      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }
    };
  }, [receiptPreview]);

  const selectedPlan = useMemo(
    () =>
      availablePlans.find(
        (plan) => plan.id === form.selected_plan
      ),
    [availablePlans, form.selected_plan]
  );

  const selectedTrainer = useMemo(
    () =>
      allTrainers.find(
        (trainer) => trainer.id === form.trainer_id
      ) || null,
    [allTrainers, form.trainer_id]
  );

  const traineeHasSelectedTrainer =
    role === "trainee" && Boolean(form.trainer_id);

  const activeBankDetails = useMemo<BankAccountInfo | null>(() => {
    if (role === "trainee") {
      if (!form.trainer_id) return null;

      return buildTrainerBankDetails(selectedTrainer, t);
    }

    return BANK_DETAILS[paymentCountry];
  }, [
    role,
    form.trainer_id,
    selectedTrainer,
    paymentCountry,
    t,
  ]);

  const effectiveSubmissionCountry = useMemo<string>(() => {
    if (
      role === "trainee" &&
      selectedTrainer?.bank_country?.trim()
    ) {
      return selectedTrainer.bank_country.trim();
    }

    return paymentCountry;
  }, [role, selectedTrainer, paymentCountry]);

  const filteredTrainers = allTrainers.filter((trainer) =>
    `${trainer.first_name} ${trainer.last_name}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  const handleChange = (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const validateStepOne = () => {
    if (
      !form.first_name.trim() ||
      !form.last_name.trim()
    ) {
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

    if (form.password.length < 6) {
      setError(
        t?.errors?.passwordMin ||
          "Your password must contain at least 6 characters."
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

    if (role === "trainer" && !form.selected_plan) {
      setError(
        t?.errors?.planRequired ||
          "Please select a membership plan."
      );

      return false;
    }

    if (role === "trainee" && form.trainer_id) {
      const selected = allTrainers.find(
        (trainer) => trainer.id === form.trainer_id
      );

      if (
        selected &&
        selected.trainee_count >= selected.trainee_limit
      ) {
        setError(
          t?.status?.maxCapacity ||
            "This trainer has reached capacity."
        );

        return false;
      }
    }

    return true;
  };

  const handleContinueToStepTwo = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!validateStepOne()) return;

    if (role === "trainee" && !form.trainer_id) {
      void createAccountWithoutTrainer();
      return;
    }

    setStep(2);
  };

  const createAccountWithoutTrainer = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(apiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: "standalone_trainee",
          email: form.email.trim(),
          password: form.password,

          userData: {
            role: "trainee",
            gender,
            first_name: form.first_name.trim(),
            last_name: form.last_name.trim(),
            phone: form.phone.trim() || null,
            address: `${selectedRegion}, ${selectedCountry}`,
            trainer_id: null,
          },
        }),
      });

      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          payload?.error ||
            t?.errors?.submitFailed ||
            "Unable to complete registration."
        );
      }

      setRequiresTrainerApproval(false);
      setSubmitted(true);
      setStep(3);
    } catch (err: any) {
      setError(
        err?.message ||
          t?.errors?.submitFailed ||
          "Unable to complete registration."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReceiptChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] || null;

    setError(null);

    if (!file) {
      setReceiptFile(null);
      setReceiptPreview(null);
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError(
        t?.errors?.imageRequired ||
          "Please upload an image file."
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

    if (role === "trainee" && !activeBankDetails) {
      setError(
        t?.payment?.dataUnavailable || "Data unavailable"
      );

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
      body.append(
        "address",
        `${selectedRegion}, ${selectedCountry}`
      );

      body.append(
        "specialty",
        role === "trainer" ? form.specialty.trim() : ""
      );

      body.append(
        "bio",
        role === "trainer" ? form.bio.trim() : ""
      );

      body.append(
        "selected_plan",
        role === "trainer" ? form.selected_plan : ""
      );

      body.append(
        "trainer_id",
        role === "trainee" ? form.trainer_id : ""
      );

      body.append("country", effectiveSubmissionCountry);
      body.append(
        "transfer_reference",
        transferReference.trim()
      );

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

      setRequiresTrainerApproval(
        role === "trainee" && Boolean(form.trainer_id)
      );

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
    {
      step: String(step),
    }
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
                  <div
                    key={number}
                    className="flex items-center gap-2 flex-1"
                  >
                    <div
                      className={`h-1.5 flex-1 rounded-full ${
                        step >= number
                          ? "bg-orange-500"
                          : "bg-slate-800"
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
                    dangerouslySetInnerHTML={{
                      __html: t.title,
                    }}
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
                          {
                            trainer: trainerName,
                          }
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
                <AlertCircle
                  size={16}
                  className="shrink-0 mt-0.5"
                />
                <span>{error}</span>
              </div>
            )}

            {step === 1 && (
              <form
                onSubmit={handleContinueToStepTwo}
                className="space-y-5"
              >
                <div className="grid grid-cols-2 gap-3">
                  <RoleButton
                    active={role === "trainee"}
                    onClick={() => setRole("trainee")}
                    icon={<User size={16} />}
                    label={t.roles.trainee}
                  />

                  <RoleButton
                    active={role === "trainer"}
                    onClick={() => setRole("trainer")}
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
                        setSelectedCountry(
                          event.target.value as CountryName
                        );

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
                      onChange={(event) =>
                        setSelectedRegion(event.target.value)
                      }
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
                        LOCATIONS_DATA[selectedCountry].map(
                          (region) => (
                            <option
                              key={region}
                              value={region}
                            >
                              {t.regions?.[region] || region}
                            </option>
                          )
                        )}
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
                  placeholder={
                    t.placeholders?.phone || "Phone number"
                  }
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
                  minLength={6}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  className="input-field w-full"
                />

                {role === "trainee" && (
                  <div className="space-y-1 relative">
                    <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest ml-1 flex items-center gap-2">
                      <Users size={12} />
                      {t.labels.findTrainer}
                    </label>

                    <div className="relative">
                      <Search
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600"
                        size={14}
                      />

                      <input
                        type="text"
                        placeholder={t.placeholders.searchTrainer}
                        value={searchTerm}
                        onFocus={() => setShowResults(true)}
                        onChange={(event) => {
                          setSearchTerm(event.target.value);
                          setShowResults(true);

                          if (!event.target.value) {
                            setForm((current) => ({
                              ...current,
                              trainer_id: "",
                            }));
                          }
                        }}
                        className="input-field w-full pl-11"
                      />
                    </div>

                    {showResults && searchTerm.length > 0 && (
                      <div className="absolute z-50 w-full mt-2 bg-[#161616] border border-white/10 rounded-2xl shadow-2xl max-h-60 overflow-y-auto divide-y divide-white/5">
                        {filteredTrainers.length ? (
                          filteredTrainers.map((trainer) => {
                            const isFull =
                              trainer.trainee_count >=
                              trainer.trainee_limit;

                            return (
                              <button
                                key={trainer.id}
                                type="button"
                                disabled={isFull}
                                onClick={() => {
                                  setSearchTerm(
                                    `${trainer.first_name} ${trainer.last_name}`
                                  );

                                  setForm((current) => ({
                                    ...current,
                                    trainer_id: trainer.id,
                                  }));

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
                                    {trainer.first_name}{" "}
                                    {trainer.last_name}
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
                                  {trainer.trainee_count} /{" "}
                                  {trainer.trainee_limit}
                                </span>
                              </button>
                            );
                          })
                        ) : (
                          <div className="p-5 text-[10px] text-slate-600 uppercase font-black text-center">
                            {t.status.noCoach}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {role === "trainer" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-black text-orange-500 tracking-widest ml-1 flex items-center gap-2">
                        <ShieldCheck size={12} />
                        {t.labels.membership}
                      </label>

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
                          <option
                            key={plan.id}
                            value={plan.id}
                          >
                            {plan.title} ({plan.price})
                          </option>
                        ))}
                      </select>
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
                          {selectedPlan.title} ·{" "}
                          {selectedPlan.price}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-orange-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-orange-500 disabled:opacity-50 transition-all flex items-center justify-center gap-2 group"
                >
                  {loading
                    ? t.buttons?.creating || "Creating account..."
                    : role === "trainee" && !form.trainer_id
                      ? t.buttons?.createAccount || "Create account"
                      : t.buttons?.continueToPayment ||
                        "Continue to payment"}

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
              <form
                onSubmit={handleSubmitPayment}
                className="space-y-5"
              >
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
                        {
                          currency: activeBankDetails.currency,
                        }
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 text-xs text-amber-300 font-bold space-y-1">
                    <div>
                      {t.payment?.dataUnavailable ||
                        "Data unavailable"}
                    </div>

                    {traineeHasSelectedTrainer && (
                      <p className="text-[10px] text-amber-200/70 font-medium">
                        {formatTemplate(
                          t.payment?.trainerBankMissing ||
                            "Trainer {trainer} has no bank details returned.",
                          {
                            trainer: trainerName,
                          }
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
                    {t.payment?.receiptLabel ||
                      "Transfer receipt image"}
                  </label>

                  <label className="min-h-36 border-2 border-dashed border-slate-800 hover:border-orange-500/50 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors bg-[#161616]">
                    {receiptPreview ? (
                      <div className="relative w-full">
                        <img
                          src={receiptPreview}
                          alt={
                            t.payment?.receiptPreviewAlt ||
                            "Receipt"
                          }
                          className="max-h-52 mx-auto rounded-xl object-contain"
                        />

                        <span className="mt-3 flex justify-center items-center gap-2 text-xs text-orange-400 font-bold">
                          <ImagePlus size={14} />
                          {t.payment?.changeReceipt ||
                            "Change receipt"}
                        </span>
                      </div>
                    ) : (
                      <>
                        <UploadCloud
                          size={28}
                          className="text-orange-500"
                        />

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
                      <span className="truncate">
                        {receiptFile.name}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setReceiptFile(null);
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
                    <CheckCircle
                      size={34}
                      className="text-emerald-400"
                    />
                  </div>

                  <h3 className="text-xl font-black uppercase italic text-white">
                    {t.success?.heading ||
                      "Successfully submitted"}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {requiresTrainerApproval
                      ? formatTemplate(
                          t.success?.trainerPendingBody ||
                            "Your account has been created and is waiting for {trainer} to verify your transfer in their dashboard.",
                          {
                            trainer: trainerName,
                          }
                        )
                      : t.success?.activeBody ||
                        "Your account is active and ready to use."}
                  </p>
                </div>

                {requiresTrainerApproval && (
                  <div className="rounded-2xl bg-[#161616] border border-white/5 p-5 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        {t.success?.statusLabel ||
                          "Account status"}
                      </span>

                      <span className="text-amber-400 font-black uppercase text-xs">
                        {t.success?.pendingTrainerApproval ||
                          "Pending trainer approval"}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        {t.success?.countryLabel ||
                          "Payment country"}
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
                dangerouslySetInnerHTML={{
                  __html: t.marketing.hero,
                }}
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
