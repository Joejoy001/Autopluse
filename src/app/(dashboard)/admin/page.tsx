"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { useApp, useToast } from "@/components/providers";
import type { BranchDTO, UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
  branchName: string | null;
  disabled: boolean;
  createdAt: string;
}

const ROLE_LABEL: Record<UserRole, string> = {
  head_office: "Head Office",
  branch_manager: "Branch Manager",
  front_desk: "Front Desk",
};

async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error ?? "Request failed.");
  }
  return data as T;
}

export default function AdminPage() {
  const { user, branches, session, refreshCounts } = useApp();
  const { toast } = useToast();
  const [tab, setTab] = useState<"accounts" | "branches">("accounts");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // New-account form
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "front_desk" as UserRole,
    branchId: "br_ikeja",
  });

  // Branch editing
  const [branchDrafts, setBranchDrafts] = useState<Record<string, Partial<BranchDTO>>>({});
  const [savingBranch, setSavingBranch] = useState<string | null>(null);

  const isHeadOffice = session.role === "head_office";
  const isBranchManager = session.role === "branch_manager";

  const allowedRoles = useMemo<UserRole[]>(
    () => (isHeadOffice ? ["branch_manager", "front_desk"] : ["front_desk"]),
    [isHeadOffice]
  );

  const loadUsers = useCallback(async () => {
    try {
      const data = await api<AdminUser[]>("/api/users", "GET");
      setUsers(data);
    } catch (err) {
      toast({ title: "Could not load accounts", description: (err as Error).message, variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
      };
      if (form.role !== "head_office") {
        payload.branchId = isBranchManager ? user?.branchId : form.branchId;
      }
      await api("/api/users", "POST", payload);
      toast({ title: "Account created", description: `${form.name} · ${ROLE_LABEL[form.role]}` });
      setShowForm(false);
      setForm({ name: "", email: "", password: "", role: "front_desk", branchId: "br_ikeja" });
      await loadUsers();
    } catch (err) {
      toast({ title: "Could not create account", description: (err as Error).message, variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const toggleDisabled = async (u: AdminUser) => {
    try {
      await api(`/api/users/${u.id}`, "PATCH", { disabled: !u.disabled });
      toast({
        title: u.disabled ? "Account enabled" : "Account disabled",
        description: u.email,
      });
      await loadUsers();
    } catch (err) {
      toast({ title: "Update failed", description: (err as Error).message, variant: "error" });
    }
  };

  const resetPassword = async (u: AdminUser) => {
    const password = window.prompt(`New password for ${u.name} (min 8 characters):`);
    if (!password) return;
    try {
      await api(`/api/users/${u.id}`, "PATCH", { password });
      toast({ title: "Password reset", description: u.email });
    } catch (err) {
      toast({ title: "Reset failed", description: (err as Error).message, variant: "error" });
    }
  };

  const saveBranch = async (b: BranchDTO) => {
    setSavingBranch(b.id);
    try {
      const patch = branchDrafts[b.id] ?? {};
      const updated = await api<BranchDTO>(`/api/branches/${b.id}`, "PATCH", patch);
      setBranchDrafts((prev) => {
        const next = { ...prev };
        delete next[b.id];
        return next;
      });
      toast({ title: "Branch updated", description: updated.name });
      await refreshCounts();
    } catch (err) {
      toast({ title: "Could not save branch", description: (err as Error).message, variant: "error" });
    } finally {
      setSavingBranch(null);
    }
  };

  const visibleBranches = isBranchManager
    ? branches.filter((b) => b.id === user?.branchId)
    : branches;

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("accounts")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium transition",
            tab === "accounts"
              ? "bg-slate-900 text-white dark:bg-blue-600"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-300 dark:hover:bg-slate-800"
          )}
        >
          <Users className="h-4 w-4" />
          Accounts
        </button>
        <button
          type="button"
          onClick={() => setTab("branches")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium transition",
            tab === "branches"
              ? "bg-slate-900 text-white dark:bg-blue-600"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-300 dark:hover:bg-slate-800"
          )}
        >
          <Building2 className="h-4 w-4" />
          Branches
        </button>
      </div>

      {tab === "accounts" && (
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">Staff accounts</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isHeadOffice
                  ? "Head Office can create Branch Manager and Front Desk accounts."
                  : "Branch Managers can create Front Desk accounts for their branch."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              New account
            </button>
          </div>

          {showForm && (
            <form onSubmit={createUser} className="border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-800/40">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  placeholder="Full name"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100"
                />
                <input
                  type="email"
                  placeholder="Email address"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100"
                />
                <input
                  type="password"
                  placeholder="Password (min 8 characters)"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100"
                />
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100"
                >
                  {allowedRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                {isHeadOffice && (
                  <select
                    value={form.branchId}
                    onChange={(e) => setForm((f) => ({ ...f, branchId: e.target.value }))}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} Branch
                      </option>
                    ))}
                  </select>
                )}
                {isBranchManager && (
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-400">
                    <ShieldCheck className="h-4 w-4" />
                    Branch: {branches.find((b) => b.id === user?.branchId)?.name ?? "your branch"}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create account
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400 dark:border-zinc-800 dark:text-slate-500">
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Branch</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Loading accounts…
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      No accounts found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b border-slate-100 last:border-0 dark:border-zinc-800/70"
                    >
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {u.name}
                        {u.id === user?.userId && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-zinc-800 dark:text-slate-400">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-zinc-800 dark:text-slate-300">
                          {u.role === "head_office" && <ShieldCheck className="h-3 w-3" />}
                          {ROLE_LABEL[u.role]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                        {u.branchName ?? "—"}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            u.disabled
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          )}
                        >
                          {u.disabled ? "Disabled" : "Active"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => resetPassword(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Reset password"
                          >
                            <KeyRound className="h-3 w-3" />
                            Reset
                          </button>
                          {u.id !== user?.userId && (
                            <button
                              type="button"
                              onClick={() => toggleDisabled(u)}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium",
                                u.disabled
                                  ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300"
                                  : "border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                              )}
                              title={u.disabled ? "Enable account" : "Disable account"}
                            >
                              {u.disabled ? <UserCheck className="h-3 w-3" /> : <UserX className="h-3 w-3" />}
                              {u.disabled ? "Enable" : "Disable"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "branches" && (
        <div className="grid gap-4 lg:grid-cols-3">
          {visibleBranches.map((b) => {
            const draft = branchDrafts[b.id] ?? {};
            const dirty = Object.keys(draft).length > 0;
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-zinc-800">
                    <Building2 className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                      {draft.name ?? b.name} Branch
                    </h3>
                    <p className="text-[11px] text-slate-400">{b.slug}</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      ["name", "Branch name"],
                      ["address", "Address"],
                      ["phone", "Phone"],
                      ["managerName", "Manager"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {label}
                      </label>
                      <input
                        value={(draft[key] as string) ?? b[key]}
                        onChange={(e) =>
                          setBranchDrafts((prev) => ({
                            ...prev,
                            [b.id]: { ...prev[b.id], [key]: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-slate-100"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!dirty || savingBranch === b.id}
                  onClick={() => saveBranch(b)}
                  className={cn(
                    "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold transition",
                    dirty
                      ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                      : "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-zinc-800 dark:text-slate-500"
                  )}
                >
                  {savingBranch === b.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  {dirty ? "Save changes" : "Saved"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
