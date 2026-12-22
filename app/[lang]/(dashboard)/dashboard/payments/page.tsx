
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  CreditCard,
  DollarSign,
  RefreshCw,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Search,
  Receipt,
  AlertCircle,
  Filter,
} from "lucide-react";

const PAGE_SIZE = 10;
const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Payment = {
  id: string;
  user_id: string;
  recipient_user_id: string;
  recipient_role: string;
  country: string | null;
  transfer_reference: string | null;
  receipt_path: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

type UserProfile = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

type PaymentRow = Payment & {
  payer?: UserProfile;
  recipient?: UserProfile;
};

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // --------------------------------------------------
  // FETCH PAYMENTS
  // --------------------------------------------------

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error("You must be logged in to view payments.");
      }

      // Verify current account role.
      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("id, role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      const isAdmin = user.id === ADMIN_UID || profile?.role === "admin";
      const isTrainer = profile?.role === "trainer";

      if (!isAdmin && !isTrainer) {
        throw new Error(
          "Only administrators and trainers can access this payments page."
        );
      }

      // Admins see all records.
      // Trainers see only records addressed to their own account.
      let query = supabase
        .from("account_payment_submissions")
        .select(`
          id,
          user_id,
          recipient_user_id,
          recipient_role,
          country,
          transfer_reference,
          receipt_path,
          status,
          created_at,
          reviewed_at,
          reviewed_by
        `)
        .order("created_at", { ascending: false });

      if (!isAdmin) {
        query = query
          .eq("recipient_user_id", user.id)
          .eq("recipient_role", "trainer");
      }

      const { data: paymentData, error: paymentError } = await query;

      if (paymentError) throw paymentError;

      const records = (paymentData || []) as Payment[];

      // Retrieve related payer and recipient profiles.
      const userIds = Array.from(
        new Set(
          records
            .flatMap((payment) => [
              payment.user_id,
              payment.recipient_user_id,
            ])
            .filter(Boolean)
        )
      );

      let profiles: UserProfile[] = [];

      if (userIds.length > 0) {
        const { data: profileData, error: usersError } = await supabase
          .from("users")
          .select("id, first_name, last_name, email")
          .in("id", userIds);

        if (usersError) {
          console.error("PAYMENT USER PROFILES ERROR:", usersError);
        } else {
          profiles = (profileData || []) as UserProfile[];
        }
      }

      const profileMap = new Map(
        profiles.map((item) => [item.id, item])
      );

      const enrichedPayments: PaymentRow[] = records.map((payment) => ({
        ...payment,
        payer: profileMap.get(payment.user_id),
        recipient: profileMap.get(payment.recipient_user_id),
      }));

      setPayments(enrichedPayments);
      setCurrentPage(1);
    } catch (err: any) {
      console.error("PAYMENTS FETCH ERROR:", {
        message: err?.message,
        code: err?.code,
        details: err?.details,
        hint: err?.hint,
        error: err,
      });

      setError(err?.message || "Unable to load payment records.");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  // --------------------------------------------------
  // FILTER PAYMENTS
  // --------------------------------------------------

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return payments.filter((payment) => {
      const matchesSearch =
        !query ||
        payment.payer?.first_name?.toLowerCase().includes(query) ||
        payment.payer?.last_name?.toLowerCase().includes(query) ||
        payment.payer?.email?.toLowerCase().includes(query) ||
        payment.recipient?.first_name?.toLowerCase().includes(query) ||
        payment.recipient?.last_name?.toLowerCase().includes(query) ||
        payment.transfer_reference?.toLowerCase().includes(query) ||
        payment.id.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        payment.status?.toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [payments, search, statusFilter]);

  // --------------------------------------------------
  // PAGINATION
  // --------------------------------------------------

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPayments.length / PAGE_SIZE)
  );

  const paginatedPayments = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;

    return filteredPayments.slice(start, start + PAGE_SIZE);
  }, [filteredPayments, currentPage]);

  const startItem =
    filteredPayments.length === 0
      ? 0
      : (currentPage - 1) * PAGE_SIZE + 1;

  const endItem = Math.min(
    currentPage * PAGE_SIZE,
    filteredPayments.length
  );

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const getPayerName = (payment: PaymentRow) => {
    const name = [
      payment.payer?.first_name,
      payment.payer?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    return name || payment.payer?.email || "Unknown customer";
  };

  const getRecipientName = (payment: PaymentRow) => {
    const name = [
      payment.recipient?.first_name,
      payment.recipient?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    return name || payment.recipient?.email || "—";
  };

  const getStatusStyle = (status: string) => {
    switch (status?.toLowerCase()) {
      case "approved":
      case "confirmed":
      case "active":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";

      case "pending":
      case "pending_approval":
        return "bg-orange-500/10 text-orange-400 border-orange-500/20";

      case "rejected":
      case "failed":
      case "cancelled":
        return "bg-red-500/10 text-red-400 border-red-500/20";

      default:
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
    }
  };

  const formatStatus = (status: string) => {
    return (status || "unknown").replace(/_/g, " ").toUpperCase();
  };

  const formatDate = (date: string | null) => {
    if (!date) return "—";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const pageNumbers = Array.from(
    { length: Math.min(totalPages, 5) },
    (_, index) => {
      const start = Math.max(
        1,
        Math.min(currentPage - 2, totalPages - 4)
      );

      return start + index;
    }
  ).filter((page) => page <= totalPages);

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <main className="min-h-screen bg-[#0b0b0b] text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">

        {/* HEADER */}

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold italic uppercase flex items-center gap-3 tracking-tighter">
              <CreditCard className="text-orange-500" />
              Payments
            </h1>

            <p className="text-slate-500 text-sm mt-2">
              Payment submissions and account payment history.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchPayments}
            disabled={loading}
            className="p-3 bg-[#111] border border-slate-800 rounded-xl hover:bg-slate-800 transition disabled:opacity-50"
            title="Refresh payments"
          >
            <RefreshCw
              size={20}
              className={loading ? "animate-spin text-orange-500" : ""}
            />
          </button>
        </div>

        {/* SUMMARY */}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <SummaryCard
            title="Total Payments"
            value={loading ? "—" : payments.length}
            icon={Receipt}
            color="text-orange-500"
          />

          <SummaryCard
            title="Pending"
            value={
              loading
                ? "—"
                : payments.filter(
                    (p) =>
                      p.status?.toLowerCase() === "pending" ||
                      p.status?.toLowerCase() === "pending_approval"
                  ).length
            }
            icon={Calendar}
            color="text-orange-400"
          />

          <SummaryCard
            title="Approved"
            value={
              loading
                ? "—"
                : payments.filter(
                    (p) =>
                      p.status?.toLowerCase() === "approved" ||
                      p.status?.toLowerCase() === "confirmed" ||
                      p.status?.toLowerCase() === "active"
                  ).length
            }
            icon={DollarSign}
            color="text-emerald-400"
          />
        </div>

        {/* TABLE CONTAINER */}

        <div className="bg-[#111] border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">

          {/* TABLE HEADER */}

          <div className="p-5 md:p-6 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-3">
              <DollarSign className="text-emerald-400" />

              <div>
                <h2 className="font-bold text-lg uppercase tracking-tight">
                  Payment History
                </h2>

                <p className="text-[11px] text-slate-500 mt-1">
                  Account payment submissions
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">

              {/* SEARCH */}

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search customer or reference..."
                  className="w-full sm:w-64 bg-[#0b0b0b] border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-xs outline-none focus:border-orange-500"
                />
              </div>

              {/* STATUS FILTER */}

              <div className="relative">
                <Filter
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full sm:w-40 bg-[#0b0b0b] border border-slate-800 rounded-xl py-3 pl-9 pr-3 text-xs outline-none focus:border-orange-500 appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="confirmed">Confirmed</option>
                </select>
              </div>
            </div>
          </div>

          {/* ERROR */}

          {error && !loading && (
            <div className="p-5 bg-red-500/5 border-b border-red-500/20 flex gap-3 items-start">
              <AlertCircle className="text-red-500 shrink-0" size={20} />

              <div>
                <p className="text-sm font-bold text-red-400">
                  Unable to load payments
                </p>

                <p className="text-xs text-slate-400 mt-1">
                  {error}
                </p>
              </div>
            </div>
          )}

          {/* TABLE */}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse">
              <thead>
                <tr className="text-[10px] uppercase font-black text-slate-500 tracking-widest border-b border-slate-800/50">
                  <th className="px-6 py-5">Status</th>
                  <th className="px-6 py-5">Customer</th>
                  <th className="px-6 py-5">Recipient</th>
                  <th className="px-6 py-5">Payment Reference</th>
                  <th className="px-6 py-5">Date</th>
                  <th className="px-6 py-5">Country</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800/30">
                {loading ? (
                  Array.from({ length: PAGE_SIZE }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-6 py-7">
                        <div className="h-5 bg-white/5 rounded-lg" />
                      </td>
                    </tr>
                  ))
                ) : paginatedPayments.length > 0 ? (
                  paginatedPayments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      {/* STATUS */}

                      <td className="px-6 py-5">
                        <span
                          className={`text-[9px] font-black px-3 py-1.5 rounded-md uppercase border whitespace-nowrap ${getStatusStyle(payment.status)}`}
                        >
                          {formatStatus(payment.status)}
                        </span>
                      </td>

                      {/* CUSTOMER */}

                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-200">
                            {getPayerName(payment)}
                          </span>

                          <span className="text-[11px] text-slate-500">
                            {payment.payer?.email || "No email"}
                          </span>
                        </div>
                      </td>

                      {/* RECIPIENT */}

                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="text-sm text-slate-300 font-bold">
                            {getRecipientName(payment)}
                          </span>

                          <span className="text-[10px] text-slate-500 uppercase">
                            {payment.recipient_role || "—"}
                          </span>
                        </div>
                      </td>

                      {/* REFERENCE */}

                      <td className="px-6 py-5">
                        <span
                          className="text-xs font-mono text-slate-400"
                          title={payment.transfer_reference || payment.id}
                        >
                          {payment.transfer_reference || "—"}
                        </span>
                      </td>

                      {/* DATE */}

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-slate-400 text-xs whitespace-nowrap">
                          <Calendar size={14} className="text-slate-600" />
                          {formatDate(payment.created_at)}
                        </div>
                      </td>

                      {/* COUNTRY */}

                      <td className="px-6 py-5">
                        <span className="text-xs text-slate-400">
                          {payment.country || "—"}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <Receipt
                        size={38}
                        className="mx-auto text-slate-700 mb-4"
                      />

                      <p className="text-slate-400 font-bold">
                        {error
                          ? "Payments could not be loaded"
                          : "No payments found"}
                      </p>

                      <p className="text-slate-600 text-xs mt-2">
                        {error
                          ? "Check the error above and your Supabase permissions."
                          : "Try changing your search or status filter."}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}

          <div className="p-5 md:p-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-5">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="text-white font-bold">
                {loading ? "—" : startItem}
              </span>{" "}
              to{" "}
              <span className="text-white font-bold">
                {loading ? "—" : endItem}
              </span>{" "}
              of{" "}
              <span className="text-white font-bold">
                {loading ? "—" : filteredPayments.length}
              </span>{" "}
              payments
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={loading || currentPage === 1}
                className="p-2.5 rounded-xl border border-slate-800 text-slate-400 hover:bg-white/5 disabled:opacity-30 transition"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>

              {pageNumbers.map((page) => (
                <button
                  type="button"
                  key={page}
                  onClick={() => goToPage(page)}
                  disabled={loading}
                  className={`min-w-10 h-10 rounded-xl text-xs font-black transition ${
                    currentPage === page
                      ? "bg-orange-500 text-white"
                      : "border border-slate-800 text-slate-400 hover:bg-white/5"
                  }`}
                >
                  {page}
                </button>
              ))}

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={loading || currentPage === totalPages}
                className="p-2.5 rounded-xl border border-slate-800 text-slate-400 hover:bg-white/5 disabled:opacity-30 transition"
                aria-label="Next page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

// --------------------------------------------------
// SUMMARY CARD
// --------------------------------------------------

function SummaryCard({
  title,
  value,
  icon: Icon,
  color,
}: any) {
  return (
    <div className="bg-[#111] border border-slate-800 rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
            {title}
          </p>

          <h3 className="text-3xl font-black mt-2">
            {value}
          </h3>
        </div>

        <div className="p-3 rounded-xl bg-white/5">
          <Icon className={color} size={24} />
        </div>
      </div>
    </div>
  );
}
