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

const SESSION_STORAGE_KEY = "autopulse_demo_session_v1";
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

interface AppContextValue {
  session: SessionContext;
  hydrated: boolean;
  branches: BranchDTO[];
  activeBranch: BranchDTO | null;
  counts: NavCounts;
  theme: "light" | "dark";
  setRole: (role: UserRole) => void;
  setBranchId: (branchId: string) => void;
  toggleTheme: () => void;
  refreshCounts: () => Promise<void>;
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
  const [session, setSession] = useState<SessionContext>(DEFAULT_SESSION);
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

  // Hydrate persisted demo session and theme on client mount without synchronous setState
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY);
        if (rawSession) {
          const parsed = JSON.parse(rawSession) as Partial<SessionContext>;
          const role: UserRole =
            parsed.role === "head_office" ||
            parsed.role === "branch_manager" ||
            parsed.role === "front_desk"
              ? parsed.role
              : "head_office";
          let branchId = typeof parsed.branchId === "string" ? parsed.branchId : "all";
          if (role !== "head_office" && branchId === "all") {
            branchId = "br_ikeja";
          }
          setSession({ role, branchId });
        }
      } catch {
        // ignore storage errors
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

      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Load branches once
  useEffect(() => {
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
  }, []);

  const persistSession = useCallback((next: SessionContext) => {
    setSession(next);
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const setRole = useCallback(
    (role: UserRole) => {
      if (role === "head_office") {
        persistSession({ role, branchId: "all" });
      } else {
        if (role === "front_desk") {
          setCounts(DEFAULT_COUNTS);
        }
        const currentBranch =
          session.branchId && session.branchId !== "all" ? session.branchId : "br_ikeja";
        persistSession({ role, branchId: currentBranch });
      }
    },
    [persistSession, session.branchId]
  );

  const setBranchId = useCallback(
    (branchId: string) => {
      if (session.role !== "head_office" && branchId === "all") {
        return;
      }
      persistSession({ role: session.role, branchId });
    },
    [persistSession, session.role]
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
    if (!hydrated) return;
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
  }, [hydrated, session]);

  const activeBranch = useMemo(() => {
    if (session.branchId === "all") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session.branchId]);

  const value = useMemo<AppContextValue>(
    () => ({
      session,
      hydrated,
      branches,
      activeBranch,
      counts,
      theme,
      setRole,
      setBranchId,
      toggleTheme,
      refreshCounts,
    }),
    [
      session,
      hydrated,
      branches,
      activeBranch,
      counts,
      theme,
      setRole,
      setBranchId,
      toggleTheme,
      refreshCounts,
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
                  "border-emerald-200/90 bg-white/95 text-slate-900 dark:border-emerald-800/70 dark:bg-slate-900/95 dark:text-slate-100",
                item.variant === "error" &&
                  "border-rose-200/90 bg-white/95 text-slate-900 dark:border-rose-800/70 dark:bg-slate-900/95 dark:text-slate-100",
                item.variant === "info" &&
                  "border-slate-200 bg-white/95 text-slate-900 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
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
