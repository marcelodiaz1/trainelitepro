"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import LocalizedLink from "@/components/LocalizedLink";
import {
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  UserPlus,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Award,
  Loader2,
} from "lucide-react";
import { LOCATIONS_DATA, COUNTRIES, CountryName } from "@/lib/locations";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function NewTraineeClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const t = dict?.registerPage || dict?.onboard || {};
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [checkingLimit, setCheckingLimit] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const [currentTrainerId, setCurrentTrainerId] = useState<string | null>(null);
  const [trainerName, setTrainerName] = useState("");

  const [gender, setGender] = useState("Male");
  const [selectedCountry, setSelectedCountry] = useState<CountryName | "">("");
  const [selectedRegion, setSelectedRegion] = useState("");

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    specialty: "",
    bio: "",
    dob: "",
  });

  useEffect(() => {
    let cancelled = false;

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
          .select("id, role, status, selected_plan, first_name, last_name")
          .eq("id", user.id)
          .single();

        if (profileError) throw profileError;

        if (profile?.role !== "trainer" || profile?.status !== "active") {
          router.push(`/${lang}/dashboard`);
          return;
        }

        const { count, error: countError } = await supabase
          .from("users")
          .select("*", { count: "exact", head: true })
          .eq("role", "trainee")
          .eq("trainer_id", user.id);

        if (countError) throw countError;

        if (profile.selected_plan) {
          const { data: plan, error: planError } = await supabase
            .from("plans")
            .select("trainee_limit")
            .eq("id", profile.selected_plan)
            .single();

          if (planError) throw planError;

          if (plan && (count || 0) >= plan.trainee_limit) {
            router.push(`/${lang}/pricing?reason=limit_reached`);
            return;
          }
        }

        if (!cancelled) {
          setCurrentTrainerId(user.id);
          setTrainerName(
            `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
          );
          setCheckingLimit(false);
        }
      } catch (err) {
        console.error("Trainer access validation error:", err);

        if (!cancelled) {
          setError("Unable to verify your trainer account. Please try again.");
          setCheckingLimit(false);
        }
      }
    };

    validateAccess();

    return () => {
      cancelled = true;
    };
  }, [router, lang]);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!currentTrainerId) {
      setError("Your trainer session could not be verified. Please log in again.");
      return;
    }

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError("Please enter the trainee's first and last name.");
      return;
    }

    if (!form.email.trim()) {
      setError("Please enter the trainee's email address.");
      return;
    }

    if (!selectedCountry || !selectedRegion) {
      setError("Please select the trainee's country and region.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: "trainer_created_trainee",
          lang,
          email: form.email.trim(),
          userData: {
            role: "trainee",
            first_name: form.first_name.trim(),
            last_name: form.last_name.trim(),
            email: form.email.trim(),
            gender,
            phone: form.phone.trim() || null,
            address: `${selectedRegion}, ${selectedCountry}`,
            specialty: form.specialty.trim() || null,
            bio: form.bio.trim() || null,
            dob: form.dob || null,
            trainer_id: currentTrainerId,
            status: "pending",
          },
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to create the trainee account."
        );
      }

      setSubmitted(true);
    } catch (err: any) {
      console.error("Create trainee error:", err);
      setError(err?.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const inputClasses =
    "w-full bg-[#161616] border border-[#262626] rounded-2xl py-3.5 px-4 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-600 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10";

  const labelClasses =
    "text-[10px] uppercase font-black text-slate-500 tracking-widest ml-1 mb-2 block";

  if (checkingLimit) {
    return (
      <div className="min-h-screen bg-[#0b0b0b] flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="h-10 w-10 text-orange-500 animate-spin mb-4" />
        <p className="animate-pulse font-black tracking-widest text-[10px] uppercase">
          {t.verifying || "Verifying trainer account..."}
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#0b0b0b] text-white font-sans">
      <div className="max-w-3xl mx-auto px-5 py-12 md:py-20">

        <LocalizedLink
          href={`/${lang}/dashboard/trainees`}
          className="flex items-center gap-2 text-slate-500 hover:text-white transition-colors mb-8 text-xs font-bold uppercase tracking-widest"
        >
          <ChevronLeft size={16} />
          {t.cancel || "Back to trainees"}
        </LocalizedLink>

        {!submitted ? (
          <>
            <div className="mb-10">
              <p className="text-orange-500 text-[10px] font-black tracking-[0.25em] uppercase mb-3">
                Trainee management
              </p>

              <h1 className="text-4xl font-black italic uppercase tracking-tighter leading-none mb-3">
                New <span className="text-orange-500">Trainee</span>
              </h1>

              <p className="text-slate-500 text-sm">
                Add a trainee to your coaching account. They will receive an
                email with instructions to activate their account and complete
                their payment.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-7 bg-[#111] border border-white/5 rounded-[2rem] p-6 md:p-9 shadow-2xl"
            >
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3 text-sm font-bold">
                  <AlertCircle size={18} />
                  {error}
                </div>
              )}

              <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-4">
                <p className="text-[9px] uppercase tracking-widest text-slate-500 font-black mb-1">
                  Assigned trainer
                </p>
                <p className="text-sm font-black text-orange-400">
                  {trainerName || "Your trainer account"}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  This trainee will automatically be assigned to your account.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClasses}>First name</label>
                  <div className="relative">
                    <User size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                    <input
                      name="first_name"
                      required
                      value={form.first_name}
                      onChange={handleChange}
                      placeholder="First name"
                      className={inputClasses}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClasses}>Last name</label>
                  <div className="relative">
                    <User size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                    <input
                      name="last_name"
                      required
                      value={form.last_name}
                      onChange={handleChange}
                      placeholder="Last name"
                      className={inputClasses}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClasses}>
                  <MapPin size={11} className="inline mr-1" />
                  Location
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    required
                    value={selectedCountry}
                    onChange={(event) => {
                      setSelectedCountry(event.target.value as CountryName);
                      setSelectedRegion("");
                    }}
                    className={inputClasses}
                  >
                    <option value="">Select country</option>
                    {COUNTRIES.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>

                  <select
                    required
                    disabled={!selectedCountry}
                    value={selectedRegion}
                    onChange={(event) => setSelectedRegion(event.target.value)}
                    className={inputClasses}
                  >
                    <option value="">
                      {selectedCountry ? "Select region" : "Select country first"}
                    </option>
                    {selectedCountry &&
                      LOCATIONS_DATA[selectedCountry].map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClasses}>Gender</label>
                <div className="grid grid-cols-2 gap-2">
                  {["Male", "Female"].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setGender(value)}
                      className={`py-3 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all ${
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

              <div>
                <label className={labelClasses}>Date of birth</label>
                <div className="relative">
                  <Calendar size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    type="date"
                    name="dob"
                    value={form.dob}
                    onChange={handleChange}
                    className={`${inputClasses} [color-scheme:dark]`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClasses}>Phone number</label>
                <div className="relative">
                  <Phone size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Phone number"
                    className={inputClasses}
                  />
                </div>
              </div>

              <div>
                <label className={labelClasses}>Email address</label>
                <div className="relative">
                  <Mail size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="email@example.com"
                    className={inputClasses}
                  />
                </div>
              </div>

              <div>
                <label className={labelClasses}>Specialty / training focus</label>
                <div className="relative">
                  <Award size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    name="specialty"
                    value={form.specialty}
                    onChange={handleChange}
                    placeholder="e.g. Strength, Weight loss, Fitness"
                    className={inputClasses}
                  />
                </div>
              </div>

              <div>
                <label className={labelClasses}>Additional information</label>
                <textarea
                  name="bio"
                  rows={3}
                  value={form.bio}
                  onChange={handleChange}
                  placeholder="Optional notes about the trainee"
                  className={`${inputClasses} resize-y`}
                />
              </div>

              <div className="pt-5 border-t border-white/5 flex flex-col sm:flex-row gap-4 items-center justify-between">
                <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest">
                  Invitation and payment instructions will be sent by email.
                </p>

                <button
                  type="submit"
                  disabled={loading || !currentTrainerId}
                  className="w-full sm:w-auto bg-orange-600 hover:bg-orange-500 disabled:bg-slate-800 text-white px-8 py-4 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
                >
                  {loading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <UserPlus size={16} />
                  )}
                  {loading ? "Creating trainee..." : "Create trainee"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="bg-[#111] border border-emerald-500/20 rounded-[2rem] p-8 md:p-12 text-center shadow-2xl">
            <div className="mx-auto mb-5 w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle size={34} className="text-emerald-400" />
            </div>

            <h1 className="text-3xl font-black italic uppercase">
              Trainee <span className="text-orange-500">created</span>
            </h1>

            <p className="text-slate-400 text-sm leading-relaxed mt-4">
              The trainee profile has been created. An invitation email with
              account activation and payment instructions has been sent to:
            </p>

            <p className="text-orange-400 font-bold mt-3 break-all">
              {form.email}
            </p>

            <button
              type="button"
              onClick={() => router.push(`/${lang}/dashboard/trainees`)}
              className="mt-8 w-full bg-orange-600 hover:bg-orange-500 py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-all"
            >
              Back to trainees
            </button>
          </div>
        )}
      </div>
    </main>
  );
}