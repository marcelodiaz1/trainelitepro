
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { motion, AnimatePresence } from "framer-motion";
import {
  MoreVertical,
  Trash2,
  Edit2,
  Search,
  Mail,
  Users,
  Lock,
  LockOpen,
  Eye,
  Loader2,
  Zap,
  Send,
} from "lucide-react";

import Pagination from "@/components/dashboard/Pagination";
import SortableHeader from "@/components/dashboard/SortableHeader";
import LocalizedLink from "@/components/LocalizedLink";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function TraineesTableClient({
  dict,
  lang,
}: {
  dict: any;
  lang: string;
}) {
  const t = dict.trainees;

  const [trainees, setTrainees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [isAtLimit, setIsAtLimit] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [sortColumn, setSortColumn] = useState<string>("first_name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Invitation state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteError, setInviteError] = useState(false);

  useEffect(() => {
    const fetchTrainees = async () => {
      try {
        setLoading(true);

        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser) return;

        const { data: profile } = await supabase
          .from("users")
          .select("role, selected_plan")
          .eq("id", authUser.id)
          .single();

        const currentRole = profile?.role || null;
        setUserRole(currentRole);

        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
          .from("users")
          .select("*", { count: "exact" })
          .eq("role", "trainee");

        if (currentRole === "trainer") {
          query = query.eq("trainer_id", authUser.id);
        }

        const { data, count, error } = await query
          .order(sortColumn, { ascending: sortOrder === "asc" })
          .range(from, to);

        if (error) throw error;

        if (currentRole === "trainer" && profile?.selected_plan) {
          const { data: planData } = await supabase
            .from("plans")
            .select("trainee_limit")
            .eq("id", profile.selected_plan)
            .single();

          if (planData) {
            setIsAtLimit((count || 0) >= planData.trainee_limit);
          }
        }

        setTrainees(data || []);
        setTotal(count || 0);
      } catch (err) {
        console.error("Error fetching trainees:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTrainees();
  }, [page, sortColumn, sortOrder, pageSize]);

  // Prepare trainee invitation email
  const sendInvitation = () => {
    const email = inviteEmail.trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInviteError(true);
      setInviteMessage("Please enter a valid email address.");
      return;
    }

    const registrationLink = `${window.location.origin}/${lang}/register`;

    const subject = "You're invited to join TrainElitePro";

    const body = `Hello,

You've been invited by a trainer to join TrainElitePro!

To create your trainee account, please visit the registration page below:

${registrationLink}

Complete the registration form and follow the instructions to activate your account.

We look forward to having you on TrainElitePro!

Best regards,
TrainElitePro Team`;

    const mailtoLink = `mailto:${encodeURIComponent(
      email
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setInviteError(false);
    setInviteMessage(
      "Your invitation email is ready. Please send it from your email application."
    );

    window.location.href = mailtoLink;
    setInviteEmail("");
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "blocked" : "active";

    const { error } = await supabase
      .from("users")
      .update({ status: newStatus })
      .eq("id", id);

    if (!error) {
      setTrainees((prev) =>
        prev.map((tr) =>
          tr.id === id ? { ...tr, status: newStatus } : tr
        )
      );
    } else {
      console.error("Error updating trainee status:", error);
    }

    setDropdownOpen(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t.actions.confirmDelete)) return;

    const { error } = await supabase
      .from("users")
      .delete()
      .eq("id", id);

    if (!error) {
      setTrainees((prev) => prev.filter((tr) => tr.id !== id));
      setTotal((prev) => prev - 1);
    } else {
      console.error("Error deleting trainee:", error);
    }

    setDropdownOpen(null);
  };

  return (
    <div className="p-4 md:p-8 w-full text-white">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2 uppercase italic flex items-center gap-3">
              <Users className="text-orange-500" />
              {t.title}
            </h1>

            <p className="text-slate-500 text-sm">
              {t.subtitle}
            </p>
          </div>

          {/* Search and Invitation */}
          <div className="flex flex-col gap-3 w-full md:w-auto">

            <div className="flex flex-col sm:flex-row gap-3">

              {/* Search */}
              <div className="relative flex-1 md:w-56">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-700"
                  size={16}
                />

                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-[#111] border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-xs focus:border-orange-500 outline-none transition-all placeholder:text-slate-700 text-white"
                />
              </div>

              {/* Email input */}
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => {
                  setInviteEmail(e.target.value);
                  setInviteMessage("");
                  setInviteError(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    sendInvitation();
                  }
                }}
                placeholder="Trainee email address"
                className="bg-[#111] border border-slate-800 rounded-lg py-2.5 px-4 text-xs text-white placeholder:text-slate-600 outline-none focus:border-orange-500 w-full sm:w-56"
              />

              {/* Invitation button */}
              <button
                type="button"
                onClick={sendInvitation}
                className="bg-orange-600 hover:bg-orange-500 text-white px-5 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-orange-600/20 whitespace-nowrap"
              >
                <Send size={15} />
                Send Invitation
              </button>
            </div>

            {/* Invitation feedback */}
            {inviteMessage && (
              <p
                className={`text-xs ${
                  inviteError ? "text-red-400" : "text-emerald-400"
                }`}
              >
                {inviteMessage}
              </p>
            )}

            {isAtLimit && userRole === "trainer" && (
              <LocalizedLink href={`/${lang}/pricing`}>
                <div className="flex items-center justify-end gap-2 text-xs text-orange-400 hover:text-orange-300 transition-colors">
                  <Lock size={14} />
                  {t.limitReached}
                  <Zap size={14} />
                  Upgrade your plan
                </div>
              </LocalizedLink>
            )}
          </div>
        </div>

        {/* Loading */}
        {loading ? (
          <div className="flex flex-col items-center justify-center h-96 text-slate-500">
            <Loader2 className="h-10 w-10 text-orange-500 animate-spin mb-4" />
            <p className="animate-pulse font-medium tracking-widest text-[10px]">
              {t.syncing}
            </p>
          </div>
        ) : trainees.length === 0 ? (
          <div className="bg-[#111] border border-slate-800 border-dashed rounded-2xl p-20 text-center text-slate-500">
            <Users className="mx-auto mb-4 opacity-20" size={48} />
            <p className="font-medium">{t.noRecords}</p>
          </div>
        ) : (
          <>
            {/* Trainees table */}
            <div className="bg-[#111] border border-slate-800 rounded-2xl shadow-2xl overflow-visible backdrop-blur-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#161616]/50 border-b border-slate-800 text-white">
                    <SortableHeader
                      onClick={() => {
                        setSortColumn("first_name");
                        setSortOrder((prev) =>
                          sortColumn === "first_name" && prev === "asc"
                            ? "desc"
                            : "asc"
                        );
                      }}
                      label={t.table.name}
                      active={sortColumn === "first_name"}
                    />

                    <SortableHeader
                      onClick={() => {
                        setSortColumn("email");
                        setSortOrder((prev) =>
                          sortColumn === "email" && prev === "asc"
                            ? "desc"
                            : "asc"
                        );
                      }}
                      label={t.table.email}
                      active={sortColumn === "email"}
                    />

                    <SortableHeader
                      onClick={() => {
                        setSortColumn("status");
                        setSortOrder((prev) =>
                          sortColumn === "status" && prev === "asc"
                            ? "desc"
                            : "asc"
                        );
                      }}
                      label={t.table.status}
                      active={sortColumn === "status"}
                      center
                    />

                    <th className="px-6 py-4 text-[10px] uppercase tracking-[0.2em] text-slate-600 text-right">
                      {t.table.actions}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-800/50">
                  {trainees.map((trainee) => (
                    <tr
                      key={trainee.id}
                      className="hover:bg-white/[0.02] transition-colors group"
                    >
                      <td className="px-6 py-4 font-semibold text-white group-hover:text-orange-400 transition-colors">
                        {trainee.first_name} {trainee.last_name}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-400 text-sm">
                          <Mail size={14} className="opacity-40" />
                          {trainee.email}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                            trainee.status === "active"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                              : "bg-red-500/10 text-red-400 border-red-500/20"
                          }`}
                        >
                          {trainee.status}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right relative">
                        <button
                          onClick={() =>
                            setDropdownOpen(
                              dropdownOpen === trainee.id
                                ? null
                                : trainee.id
                            )
                          }
                          className="p-2 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-white transition-all"
                        >
                          <MoreVertical size={18} />
                        </button>

                        <AnimatePresence>
                          {dropdownOpen === trainee.id && (
                            <>
                              <div
                                className="fixed inset-0 z-10"
                                onClick={() => setDropdownOpen(null)}
                              />

                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="absolute right-6 mt-2 w-48 bg-[#1a1a1a] border border-slate-700 rounded-xl shadow-2xl z-20 overflow-hidden"
                              >
                                <LocalizedLink
                                  href={`/${lang}/dashboard/trainees/${trainee.id}`}
                                >
                                  <button className="flex items-center gap-3 w-full px-4 py-3 text-[11px] font-bold uppercase tracking-tight hover:bg-slate-800 transition-colors text-slate-300">
                                    <Eye size={14} className="text-blue-500" />
                                    {t.actions.view}
                                  </button>
                                </LocalizedLink>

                                {userRole === "admin" && (
                                  <>
                                    <LocalizedLink
                                      href={`/${lang}/dashboard/trainees/${trainee.id}/edit`}
                                    >
                                      <button className="flex items-center gap-3 w-full px-4 py-3 text-[11px] font-bold uppercase tracking-tight hover:bg-slate-800 transition-colors text-slate-300 border-t border-slate-800/50">
                                        <Edit2 size={14} className="text-slate-400" />
                                        {t.actions.edit}
                                      </button>
                                    </LocalizedLink>

                                    <button
                                      onClick={() =>
                                        toggleStatus(
                                          trainee.id,
                                          trainee.status
                                        )
                                      }
                                      className="flex items-center gap-3 w-full px-4 py-3 text-xs font-bold hover:bg-slate-800 transition-colors text-slate-300 border-t border-slate-800"
                                    >
                                      {trainee.status === "active" ? (
                                        <>
                                          <Lock size={14} className="text-orange-400" />
                                          {t.actions.restrict}
                                        </>
                                      ) : (
                                        <>
                                          <LockOpen size={14} className="text-emerald-400" />
                                          {t.actions.enable}
                                        </>
                                      )}
                                    </button>

                                    <button
                                      onClick={() => handleDelete(trainee.id)}
                                      className="flex items-center gap-3 w-full px-4 py-3 text-xs font-bold hover:bg-red-500/10 text-red-400 border-t border-slate-800 transition-colors"
                                    >
                                      <Trash2 size={14} />
                                      {t.actions.delete}
                                    </button>
                                  </>
                                )}
                              </motion.div>
                            </>
                          )}
                        </AnimatePresence>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={page}
              totalItems={total}
              pageSize={pageSize}
              onPageChange={setPage}
              label={t.title.toUpperCase()}
            />
          </>
        )}
      </div>
    </div>
  );
}
