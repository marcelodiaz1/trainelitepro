
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  CreditCard,
  AlertCircle,
  Clock,
  FileText,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const PAGE_SIZE = 12;

type UserRole = "admin" | "trainer";
type PaymentTab = "pending" | "approved";

interface PaymentRow {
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
  payer_email?: string;
  payer_name?: string;
  receipt_url?: string | null;
}

interface PaymentApprovalsProps {
  userId: string;
  role: UserRole;
}

export default function PaymentApprovals({
  userId,
  role,
}: PaymentApprovalsProps) {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState<PaymentTab>("pending");
  const [pendingPage, setPendingPage] = useState(1);
  const [approvedPage, setApprovedPage] = useState(1);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Diagnostic: confirm that Dashboard passes the correct props.
  console.log("PAYMENT APPROVALS PROPS:", {
    userId,
    role,
  });

  const fetchPayments = useCallback(async () => {
    if (!userId || !role) {
      setError("Missing user ID or account role.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: submissions,
        error: paymentError,
      } = await supabase
        .from("account_payment_submissions")
        .select("*")
        .eq("recipient_user_id", userId)
        .eq("recipient_role", role)
        .order("created_at", { ascending: false });

      // Diagnostic: inspect the database response.
      console.log("PAYMENT SUBMISSIONS RESULT:", {
        submissions,
        paymentError,
      });

      if (paymentError) {
        throw paymentError;
      }

      if (!submissions || submissions.length === 0) {
        setPayments([]);
        return;
      }

      const payerIds = [
        ...new Set(
          submissions
            .map((payment) => payment.user_id)
            .filter(Boolean)
        ),
      ];

      // Fetch payer profiles.
      const {
        data: profiles,
        error: profileError,
      } = await supabase
        .from("users")
        .select("id, email, first_name, last_name")
        .in("id", payerIds);

      if (profileError) {
        console.error("PAYER PROFILE QUERY ERROR:", profileError);
      }

      const profileMap = new Map(
        (profiles || []).map((profile) => [
          profile.id,
          profile,
        ])
      );

      // Generate signed URLs for uploaded receipts.
      const enrichedPayments: PaymentRow[] = await Promise.all(
        submissions.map(async (payment: any) => {
          const profile = profileMap.get(payment.user_id);

          let receiptUrl: string | null = null;

          if (payment.receipt_path) {
            const {
              data: signedUrlData,
              error: receiptError,
            } = await supabase.storage
              .from("receipts")
              .createSignedUrl(payment.receipt_path, 3600);

            if (receiptError) {
              console.error(
                "RECEIPT URL ERROR:",
                payment.receipt_path,
                receiptError
              );
            }

            receiptUrl = signedUrlData?.signedUrl || null;
          }

          return {
            ...payment,
            payer_email: profile?.email || "Unknown email",
            payer_name: profile
              ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
              : "Unknown user",
            receipt_url: receiptUrl,
          };
        })
      );

      setPayments(enrichedPayments);
    } catch (err: any) {
      console.error("PAYMENT APPROVAL FETCH ERROR:", err);

      setError(
        err?.message || "Unable to load payment submissions."
      );

      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [userId, role]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const pendingPayments = useMemo(
    () => payments.filter((payment) => payment.status === "pending"),
    [payments]
  );

  const approvedPayments = useMemo(
    () => payments.filter((payment) => payment.status === "approved"),
    [payments]
  );

  // Diagnostic: inspect component state.
  console.log("PAYMENT COMPONENT STATE:", {
    loading,
    activeTab,
    totalPayments: payments.length,
    pendingCount: pendingPayments.length,
    approvedCount: approvedPayments.length,
    error,
  });

  const currentPayments =
    activeTab === "pending"
      ? pendingPayments
      : approvedPayments;

  const currentPage =
    activeTab === "pending"
      ? pendingPage
      : approvedPage;

  const totalPages = Math.max(
    1,
    Math.ceil(currentPayments.length / PAGE_SIZE)
  );

  const paginatedPayments = currentPayments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function changeTab(tab: PaymentTab) {
    setActiveTab(tab);
    setError("");
    setSuccess("");
  }

  function changePage(page: number) {
    const safePage = Math.max(1, Math.min(page, totalPages));

    if (activeTab === "pending") {
      setPendingPage(safePage);
    } else {
      setApprovedPage(safePage);
    }
  }

  async function handleApprove(payment: PaymentRow) {
    const confirmed = window.confirm(
      `Approve the payment submitted by ${payment.payer_email}?`
    );

    if (!confirmed) return;

    setApprovingId(payment.id);
    setError("");
    setSuccess("");

    try {
      const { error: approvalError } = await supabase.rpc(
        "approve_account_payment",
        {
          p_submission_id: payment.id,
        }
      );

      if (approvalError) {
        throw approvalError;
      }

      setSuccess("Payment approved successfully.");

      await fetchPayments();
    } catch (err: any) {
      console.error("PAYMENT APPROVAL ERROR:", err);

      setError(
        err?.message || "Unable to approve this payment."
      );
    } finally {
      setApprovingId(null);
    }
  }

  const formatDate = (date: string) => {
    if (!date) return "—";

    return new Date(date).toLocaleString();
  };

  return (
    <section className="mt-10 bg-[#111] border border-white/10 rounded-3xl overflow-hidden text-white">

      {/* HEADER */}
      <div className="p-6 md:p-8 border-b border-white/10 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <CreditCard className="text-[#ff6b1a]" size={24} />

            <h2 className="text-xl md:text-2xl font-black uppercase italic">
              Payment Approvals
            </h2>
          </div>

          <p className="text-gray-500 text-xs">
            Review and manage account payment submissions.
          </p>

          <p className="text-gray-600 text-[10px] mt-2 break-all">
            Recipient: {userId} · Role: {role}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPayments}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold uppercase transition-colors disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* TABS */}
      <div className="px-6 md:px-8 pt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => changeTab("pending")}
          className={`px-5 py-3 rounded-xl text-xs font-black uppercase transition-all ${
            activeTab === "pending"
              ? "bg-[#ff6b1a] text-black"
              : "bg-white/5 text-gray-400 hover:bg-white/10"
          }`}
        >
          Pending ({pendingPayments.length})
        </button>

        <button
          type="button"
          onClick={() => changeTab("approved")}
          className={`px-5 py-3 rounded-xl text-xs font-black uppercase transition-all ${
            activeTab === "approved"
              ? "bg-[#ff6b1a] text-black"
              : "bg-white/5 text-gray-400 hover:bg-white/10"
          }`}
        >
          Approved ({approvedPayments.length})
        </button>
      </div>

      {/* SUCCESS */}
      {success && (
        <div className="mx-6 md:mx-8 mt-6 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 flex items-center gap-3 text-sm">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* ERROR */}
      {error && (
        <div className="mx-6 md:mx-8 mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3 text-sm break-words">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* CONTENT */}
      <div className="p-6 md:p-8">

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center">
            <div className="w-9 h-9 border-2 border-[#ff6b1a] border-t-transparent rounded-full animate-spin mb-4" />

            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest">
              Loading payments...
            </p>
          </div>
        ) : currentPayments.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-white/10 rounded-2xl">
            {activeTab === "pending" ? (
              <Clock
                size={32}
                className="mx-auto mb-4 text-gray-600"
              />
            ) : (
              <CheckCircle
                size={32}
                className="mx-auto mb-4 text-gray-600"
              />
            )}

            <h3 className="text-sm font-black uppercase text-gray-400">
              No {activeTab} payments
            </h3>

            <p className="text-gray-600 text-xs mt-2">
              Payment submissions will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-gray-500">
                    <th className="py-4 px-3">Payer</th>
                    <th className="py-4 px-3">Country</th>
                    <th className="py-4 px-3">Transfer Reference</th>
                    <th className="py-4 px-3">Submitted</th>
                    <th className="py-4 px-3">Receipt</th>
                    <th className="py-4 px-3">Status</th>
                    {activeTab === "pending" && (
                      <th className="py-4 px-3">Action</th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {paginatedPayments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-white/5 hover:bg-white/[0.02]"
                    >
                      <td className="py-5 px-3">
                        <p className="font-bold text-sm">
                          {payment.payer_name}
                        </p>

                        <p className="text-gray-500 text-xs mt-1">
                          {payment.payer_email}
                        </p>
                      </td>

                      <td className="py-5 px-3 text-sm text-gray-400">
                        {payment.country || "—"}
                      </td>

                      <td className="py-5 px-3">
                        <span className="text-xs font-mono text-[#ff6b1a]">
                          {payment.transfer_reference || "—"}
                        </span>
                      </td>

                      <td className="py-5 px-3 text-xs text-gray-400">
                        {formatDate(payment.created_at)}
                      </td>

                      <td className="py-5 px-3">
                        {payment.receipt_url ? (
                          <a
                            href={payment.receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-[#ff6b1a] hover:text-white text-xs font-bold"
                          >
                            <FileText size={15} />
                            View receipt
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-gray-600 text-xs">
                            No receipt
                          </span>
                        )}
                      </td>

                      <td className="py-5 px-3">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-black uppercase ${
                            payment.status === "approved"
                              ? "bg-green-500/10 text-green-400"
                              : "bg-yellow-500/10 text-yellow-400"
                          }`}
                        >
                          {payment.status === "approved" ? (
                            <CheckCircle size={12} />
                          ) : (
                            <Clock size={12} />
                          )}

                          {payment.status}
                        </span>
                      </td>

                      {activeTab === "pending" && (
                        <td className="py-5 px-3">
                          <button
                            type="button"
                            onClick={() => handleApprove(payment)}
                            disabled={approvingId === payment.id}
                            className="inline-flex items-center gap-2 px-4 py-3 bg-[#ff6b1a] hover:bg-orange-400 text-black rounded-lg text-[10px] font-black uppercase disabled:opacity-50"
                          >
                            {approvingId === payment.id ? (
                              <RefreshCw
                                size={13}
                                className="animate-spin"
                              />
                            ) : (
                              <CheckCircle size={13} />
                            )}

                            {approvingId === payment.id
                              ? "Approving"
                              : "Approve"}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* RECORD COUNT */}
            <div className="mt-6 text-xs text-gray-500">
              Showing{" "}
              {(currentPage - 1) * PAGE_SIZE + 1}
              {"–"}
              {Math.min(
                currentPage * PAGE_SIZE,
                currentPayments.length
              )}
              {" of "}
              {currentPayments.length} payments
            </div>
          </>
        )}

        {/* PAGINATION */}
        <div className="mt-6 pt-6 border-t border-white/10 flex flex-wrap justify-between items-center gap-4">
          <p className="text-xs text-gray-500 font-bold uppercase">
            Page {currentPage} of {totalPages}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changePage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="px-3 text-xs text-gray-400">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => changePage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
