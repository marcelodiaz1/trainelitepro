
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

import {
  CheckCircle,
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
type Language = "en" | "es" | "zh-TW";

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

const translations = {
  en: {
    title: "Payment Approvals",
    description: "Review and manage account payment submissions.",
    recipient: "Recipient",
    refresh: "Refresh",
    pending: "Pending",
    approved: "Approved",
    payer: "Payer",
    country: "Country",
    transferReference: "Transfer Reference",
    submitted: "Submitted",
    receipt: "Receipt",
    status: "Status",
    action: "Action",
    viewReceipt: "View receipt",
    noReceipt: "No receipt",
    noPayments: "No {status} payments",
    emptyDescription: "Payment submissions will appear here.",
    loading: "Loading payments...",
    approve: "Approve",
    approving: "Approving...",
    confirmApproval: "Approve the payment submitted by {email}?",
    success: "Payment approved successfully.",
    missingUser: "Missing user ID or account role.",
    loadError: "Unable to load payment submissions.",
    approveError: "Unable to approve this payment.",
    unknownEmail: "Unknown email",
    unknownUser: "Unknown user",
    showing: "Showing",
    of: "of",
    payments: "payments",
    page: "Page",
    previousPage: "Previous page",
    nextPage: "Next page",
    admin: "Administrator",
    trainer: "Trainer",
    pendingStatus: "Pending",
    approvedStatus: "Approved",
    unavailable: "Unavailable",
  },

  es: {
    title: "Aprobación de pagos",
    description: "Revisa y administra los pagos enviados a la cuenta.",
    recipient: "Destinatario",
    refresh: "Actualizar",
    pending: "Pendientes",
    approved: "Aprobados",
    payer: "Pagador",
    country: "País",
    transferReference: "Referencia de transferencia",
    submitted: "Fecha de envío",
    receipt: "Comprobante",
    status: "Estado",
    action: "Acción",
    viewReceipt: "Ver comprobante",
    noReceipt: "Sin comprobante",
    noPayments: "No hay pagos {status}",
    emptyDescription: "Los pagos enviados aparecerán aquí.",
    loading: "Cargando pagos...",
    approve: "Aprobar",
    approving: "Aprobando...",
    confirmApproval: "¿Aprobar el pago enviado por {email}?",
    success: "Pago aprobado correctamente.",
    missingUser: "Falta el ID del usuario o el rol de la cuenta.",
    loadError: "No se pudieron cargar los pagos.",
    approveError: "No se pudo aprobar este pago.",
    unknownEmail: "Correo desconocido",
    unknownUser: "Usuario desconocido",
    showing: "Mostrando",
    of: "de",
    payments: "pagos",
    page: "Página",
    previousPage: "Página anterior",
    nextPage: "Página siguiente",
    admin: "Administrador",
    trainer: "Entrenador",
    pendingStatus: "Pendiente",
    approvedStatus: "Aprobado",
    unavailable: "No disponible",
  },

  "zh-TW": {
    title: "付款審核",
    description: "審核及管理提交的帳戶付款資料。",
    recipient: "收款人",
    refresh: "重新整理",
    pending: "待審核",
    approved: "已核准",
    payer: "付款人",
    country: "國家",
    transferReference: "轉帳編號",
    submitted: "提交時間",
    receipt: "付款憑證",
    status: "狀態",
    action: "操作",
    viewReceipt: "查看付款憑證",
    noReceipt: "沒有付款憑證",
    noPayments: "目前沒有{status}付款",
    emptyDescription: "提交的付款資料將顯示於此。",
    loading: "正在載入付款資料...",
    approve: "核准",
    approving: "正在核准...",
    confirmApproval: "確定要核准 {email} 提交的付款嗎？",
    success: "付款已成功核准。",
    missingUser: "缺少使用者 ID 或帳戶角色。",
    loadError: "無法載入付款資料。",
    approveError: "無法核准此筆付款。",
    unknownEmail: "未知電子郵件",
    unknownUser: "未知使用者",
    showing: "顯示",
    of: "/",
    payments: "筆付款",
    page: "頁",
    previousPage: "上一頁",
    nextPage: "下一頁",
    admin: "管理員",
    trainer: "教練",
    pendingStatus: "待審核",
    approvedStatus: "已核准",
    unavailable: "無法使用",
  },
};

export default function PaymentApprovals({
  userId,
  role,
}: PaymentApprovalsProps) {
  const pathname = usePathname();

  // Read the active locale from the localized route. 

const routeLocale = pathname.split("/").filter(Boolean)[0]?.toLowerCase();

const language: Language =
  routeLocale === "es"
    ? "es"
    : routeLocale === "zh" || routeLocale === "zh-tw"
      ? "zh-TW"
      : "en";
  const t = translations[language];

  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState<PaymentTab>("pending");
  const [pendingPage, setPendingPage] = useState(1);
  const [approvedPage, setApprovedPage] = useState(1);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    if (!userId || !role) {
      setError(t.missingUser);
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
            payer_email: profile?.email || t.unknownEmail,
            payer_name: profile
              ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
              : t.unknownUser,
            receipt_url: receiptUrl,
          };
        })
      );

      setPayments(enrichedPayments);
    } catch (err: any) {
      console.error("PAYMENT APPROVAL FETCH ERROR:", err);

      setError(
        err?.message || t.loadError
      );

      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [userId, role, t]);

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
      t.confirmApproval.replace(
        "{email}",
        payment.payer_email || t.unknownEmail
      )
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

      setSuccess(t.success);

      await fetchPayments();
    } catch (err: any) {
      console.error("PAYMENT APPROVAL ERROR:", err);

      setError(
        err?.message || t.approveError
      );
    } finally {
      setApprovingId(null);
    }
  }

  const formatDate = (date: string) => {
    if (!date) return "—";

    const locale =
      language === "zh-TW"
        ? "zh-TW"
        : language === "es"
          ? "es-ES"
          : "en-US";

    return new Date(date).toLocaleString(locale);
  };

  const translatedStatus = (status: string) => {
    if (status === "approved") return t.approvedStatus;
    if (status === "pending") return t.pendingStatus;
    return status;
  };

  const translatedRole =
    role === "admin" ? t.admin : t.trainer;

  const emptyMessage =
    language === "zh-TW"
      ? t.noPayments.replace(
          "{status}",
          activeTab === "pending" ? t.pending : t.approved
        )
      : t.noPayments.replace(
          "{status}",
          activeTab === "pending"
            ? t.pending.toLowerCase()
            : t.approved.toLowerCase()
        );

  return (
    <section className="mt-10 bg-[#111] border border-white/10 rounded-3xl overflow-hidden text-white">

      {/* HEADER */}
      <div className="p-6 md:p-8 border-b border-white/10 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <CreditCard className="text-[#ff6b1a]" size={24} />

            <h2 className="text-xl md:text-2xl font-black uppercase italic">
              {t.title}
            </h2>
          </div>

          <p className="text-gray-500 text-xs">
            {t.description}
          </p>

          <p className="text-gray-600 text-[10px] mt-2 break-all">
            {t.recipient}: {userId} · {translatedRole}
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
          {t.refresh}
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
          {t.pending} ({pendingPayments.length})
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
          {t.approved} ({approvedPayments.length})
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
              {t.loading}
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
              {emptyMessage}
            </h3>

            <p className="text-gray-600 text-xs mt-2">
              {t.emptyDescription}
            </p>
          </div>
        ) : (
          <>
            {/* TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-gray-500">
                    <th className="py-4 px-3">{t.payer}</th>
                    <th className="py-4 px-3">{t.country}</th>
                    <th className="py-4 px-3">{t.transferReference}</th>
                    <th className="py-4 px-3">{t.submitted}</th>
                    <th className="py-4 px-3">{t.receipt}</th>
                    <th className="py-4 px-3">{t.status}</th>

                    {activeTab === "pending" && (
                      <th className="py-4 px-3">{t.action}</th>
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
                            {t.viewReceipt}
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-gray-600 text-xs">
                            {t.noReceipt}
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

                          {translatedStatus(payment.status)}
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
                              ? t.approving
                              : t.approve}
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
              {t.showing}{" "}
              {(currentPage - 1) * PAGE_SIZE + 1}
              {"–"}
              {Math.min(
                currentPage * PAGE_SIZE,
                currentPayments.length
              )}
              {" "}
              {t.of}{" "}
              {currentPayments.length} {t.payments}
            </div>
          </>
        )}

        {/* PAGINATION */}
        <div className="mt-6 pt-6 border-t border-white/10 flex flex-wrap justify-between items-center gap-4">
          <p className="text-xs text-gray-500 font-bold uppercase">
            {t.page} {currentPage} / {totalPages}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changePage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label={t.previousPage}
              title={t.previousPage}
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
              aria-label={t.nextPage}
              title={t.nextPage}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
