"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { reputationService } from "@/lib/data-service";
import type { BranchDTO, NavCounts, SessionContext, UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

const BRANCH_FILTER_KEY = "autopulse_branch_filter_v1";
const THEME_STORAGE_KEY = "autopulse_theme_v1";
const DEFAULT_SESSION: SessionContext = { role: "head_office", branchId: "all" };
const DEFAULT_COUNTS: NavCounts = {
  openAlerts: 0,
  readyToPost: 0,
  privateQueue: 0,
  needsHumanReview: 0,
  waitingForScore: 0,
  totalFeedback: 0,
  activeJobs: 0,
};

const FALLBACK_BRANCHES: BranchDTO[] = [
  {
    id: "br_ikeja",
    slug: "ikeja",
    name: "Ikeja",
    address: "42 Allen Avenue, Ikeja, Lagos",
    phone: "+234 800 288 6101",
    managerName: "Babatunde Ogunleye",
    createdAt: "",
  },
  {
    id: "br_lekki",
    slug: "lekki",
    name: "Lekki",
    address: "18 Admiralty Way, Lekki Phase 1, Lagos",
    phone: "+234 800 288 6102",
    managerName: "Ngozi Eze",
    createdAt: "",
  },
  {
    id: "br_surulere",
    slug: "surulere",
    name: "Surulere",
    address: "76 Adeniran Ogunsanya Street, Surulere, Lagos",
    phone: "+234 800 288 6103",
    managerName: "Segun Lawal",
    createdAt: "",
  },
];

export interface AuthUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
}

interface AppContextValue {
  user: AuthUser | null;
  session: SessionContext;
  hydrated: boolean;
  branches: BranchDTO[];
  activeBranch: BranchDTO | null;
  counts: NavCounts;
  theme: "light" | "dark";
  setBranchId: (branchId: string) => void;
  toggleTheme: () => void;
  refreshCounts: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  variant: "success" | "error" | "info";
}

interface ToastContextValue {
  toast: (opts: Omit<ToastItem, "id" | "variant"> & { variant?: ToastItem["variant"] }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside Providers");
  }
  return ctx;
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside Providers");
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [hydrated, setHydrated] = useState(false);
  const [branches, setBranches] = useState<BranchDTO[]>(FALLBACK_BRANCHES);
  const [counts, setCounts] = useState<NavCounts>(DEFAULT_COUNTS);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  const toast = useCallback(
    (opts: Omit<ToastItem, "id" | "variant"> & { variant?: ToastItem["variant"] }) => {
      const id = toastIdRef.current++;
      const item: ToastItem = {
        id,
        title: opts.title,
        description: opts.description,
        variant: opts.variant ?? "success",
      };
      setToasts((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate real session (cookie), branch filter, and theme on client mount.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const storedFilter = window.localStorage.getItem(BRANCH_FILTER_KEY);
        if (storedFilter) setBranchFilter(storedFilter);
      } catch {
        // ignore
      }

      try {
        const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        const isDark =
          storedTheme === "dark" ||
          (!storedTheme && document.documentElement.classList.contains("dark"));
        setTheme(isDark ? "dark" : "light");
        document.documentElement.classList.toggle("dark", isDark);
      } catch {
        // ignore
      }

      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.user) {
            setUser(data.user);
          }
          setHydrated(true);
        })
        .catch(() => setHydrated(true));
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Load branches once authenticated
  useEffect(() => {
    if (!user) return;
    let active = true;
    reputationService
      .getBranches()
      .then((data) => {
        if (active && data.length > 0) {
          setBranches(data);
        }
      })
      .catch(() => {
        // fallback branches already set
      });
    return () => {
      active = false;
    };
  }, [user]);

  const session = useMemo<SessionContext>(() => {
    if (!user) return DEFAULT_SESSION;
    const role = user.role;
    if (role === "head_office") {
      return { role, branchId: branchFilter };
    }
    return { role, branchId: user.branchId ?? "br_ikeja" };
  }, [user, branchFilter]);

  const setBranchId = useCallback(
    (branchId: string) => {
      if (user && user.role !== "head_office") return; // filter is head-office only
      setBranchFilter(branchId);
      try {
        window.localStorage.setItem(BRANCH_FILTER_KEY, branchId);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const next = await reputationService.getNavCounts(session);
      setCounts(next);
    } catch {
      // keep previous counts on transient failure
    }
  }, [session]);

  useEffect(() => {
    if (!hydrated || !user) return;
    let active = true;
    reputationService
      .getNavCounts(session)
      .then((next) => {
        if (active) setCounts(next);
      })
      .catch(() => {
        // keep previous counts on transient failure
      });
    return () => {
      active = false;
    };
  }, [hydrated, user, session]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data?.error ?? "Login failed." };
      }
      setUser(data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error — please try again." };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }, []);

  const activeBranch = useMemo(() => {
    if (session.branchId === "all") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session.branchId]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      session,
      hydrated,
      branches,
      activeBranch,
      counts,
      theme,
      setBranchId,
      toggleTheme,
      refreshCounts,
      login,
      logout,
    }),
    [
      user,
      session,
      hydrated,
      branches,
      activeBranch,
      counts,
      theme,
      setBranchId,
      toggleTheme,
      refreshCounts,
      login,
      logout,
    ]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      <AppContext.Provider value={value}>
        {children}

        {/* Toast viewport */}
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        >
          {toasts.map((item) => (
            <div
              key={item.id}
              className={cn(
                "pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-lg backdrop-blur-md transition-all",
                item.variant === "success" &&
                  "border-emerald-200/90 bg-white/95 text-slate-900 dark:border-emerald-800/70 dark:bg-zinc-900/95 dark:text-slate-100",
                item.variant === "error" &&
                  "border-rose-200/90 bg-white/95 text-slate-900 dark:border-rose-800/70 dark:bg-zinc-900/95 dark:text-slate-100",
                item.variant === "info" &&
                  "border-slate-200 bg-white/95 text-slate-900 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-slate-100"
              )}
            >
              {item.variant === "success" && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              {item.variant === "error" && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              {item.variant === "info" && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </AppContext.Provider>
    </ToastContext.Provider>
  );
}
