"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquareText,
  Moon,
  Sun,
  UserCog,
  X,
} from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { useApp } from "./providers";
import { RoutingRulesModal } from "./routing-rules-modal";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: "alert" | "positive" | "amber" | "violet" | "neutral";
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Overview",
    subtitle: "Reputation & Feedback Intelligence Engine",
  },
  "/feedback": {
    title: "All Feedback",
    subtitle: "Search, filter, and inspect every customer reply",
  },
  "/ready-to-post": {
    title: "Ready to Post",
    subtitle: "Positive feedback approved for Google & social sharing",
  },
  "/private-queue": {
    title: "Private Queue",
    subtitle: "First-time mild complaints paired with editable AI drafts",
  },
  "/alerts": {
    title: "Manager Alerts",
    subtitle: "High severity, botched jobs, and repeat customer complaints",
  },
  "/review": {
    title: "Needs Human Review",
    subtitle: "Low-confidence replies waiting for a staff routing decision",
  },
  "/jobs/complete": {
    title: "Jobs Desk",
    subtitle: "Record arriving vehicles and mark active jobs complete when ready",
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    session,
    hydrated,
    branches,
    activeBranch,
    counts,
    theme,
    setRole,
    setBranchId,
    toggleTheme,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const isFrontDesk = session.role === "front_desk";
  const isHeadOffice = session.role === "head_office";
  const isBlockedForFrontDesk = isFrontDesk && pathname !== "/jobs/complete";

  useEffect(() => {
    if (hydrated && isBlockedForFrontDesk) {
      router.replace("/jobs/complete");
    }
  }, [hydrated, isBlockedForFrontDesk, router]);



  const navGroups = useMemo<NavGroup[]>(() => {
    if (isFrontDesk) {
      return [
        {
          title: "Front Desk",
          items: [
            {
              label: "Jobs Desk",
              href: "/jobs/complete",
              icon: ClipboardCheck,
              badge: counts.activeJobs > 0 ? counts.activeJobs : undefined,
              badgeTone: "neutral",
            },
          ],
        },
      ];
    }

    return [
      {
        title: "Insights",
        items: [
          {
            label: "Overview",
            href: "/",
            icon: LayoutDashboard,
          },
          {
            label: "All Feedback",
            href: "/feedback",
            icon: MessageSquareText,
            badge: counts.waitingForScore > 0 ? counts.waitingForScore : undefined,
            badgeTone: "neutral",
          },
        ],
      },
      {
        title: "Action Queues",
        items: [
          {
            label: "Manager Alerts",
            href: "/alerts",
            icon: AlertTriangle,
            badge: counts.openAlerts,
            badgeTone: "alert",
          },
          {
            label: "Private Queue",
            href: "/private-queue",
            icon: Inbox,
            badge: counts.privateQueue,
            badgeTone: "amber",
          },
          {
            label: "Ready to Post",
            href: "/ready-to-post",
            icon: CheckCircle2,
            badge: counts.readyToPost,
            badgeTone: "positive",
          },
          {
            label: "Needs Review",
            href: "/review",
            icon: HelpCircle,
            badge: counts.needsHumanReview,
            badgeTone: "violet",
          },
        ],
      },
      {
        title: "Operations",
        items: [
          {
            label: "Jobs Desk",
            href: "/jobs/complete",
            icon: ClipboardCheck,
            badge: counts.activeJobs > 0 ? counts.activeJobs : undefined,
            badgeTone: "neutral",
          },
        ],
      },
    ];
  }, [counts, isFrontDesk]);

  const meta = PAGE_TITLES[pathname] ?? PAGE_TITLES["/"];
  const branchLabel = isHeadOffice
    ? activeBranch
      ? `${activeBranch.name} Branch`
      : "All Lagos Branches"
    : activeBranch
    ? `${activeBranch.name} Branch`
    : "Ikeja Branch";

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    if (nextRole === "front_desk" && pathname !== "/jobs/complete") {
      router.push("/jobs/complete");
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-5 dark:border-slate-800">
        <Link href={isFrontDesk ? "/jobs/complete" : "/"} className="min-w-0">
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden dark:hover:bg-slate-800 dark:hover:text-slate-300"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.title}>
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.title}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                const isAlertItem = item.href === "/alerts";
                const hasOpenAlert = isAlertItem && (item.badge ?? 0) > 0;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors",
                        active
                          ? isAlertItem
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200"
                            : "bg-slate-900 text-white shadow-xs dark:bg-blue-600 dark:text-white"
                          : hasOpenAlert
                          ? "text-rose-700 hover:bg-rose-50/80 dark:text-rose-300 dark:hover:bg-rose-950/40"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active
                              ? isAlertItem
                                ? "text-rose-600 dark:text-rose-300"
                                : "text-white"
                              : hasOpenAlert
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span
                          className={cn(
                            "inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                            item.badgeTone === "alert" &&
                              "bg-rose-600 text-white shadow-xs dark:bg-rose-500",
                            item.badgeTone === "amber" &&
                              (active
                                ? "bg-white/20 text-white"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"),
                            item.badgeTone === "positive" &&
                              (active
                                ? "bg-white/20 text-white"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"),
                            item.badgeTone === "violet" &&
                              (active
                                ? "bg-white/20 text-white"
                                : "bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300"),
                            item.badgeTone === "neutral" &&
                              (active
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300")
                          )}
                          title={
                            item.href === "/feedback"
                              ? `${item.badge} waiting for AI score`
                              : `${item.badge} pending`
                          }
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Mobile-only Routing Rules trigger inside drawer */}
      {!isFrontDesk && (
        <div className="px-3 pb-2 sm:hidden">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setRulesOpen(true);
            }}
            className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <BookOpen className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            View Scoring &amp; Routing Rules
          </button>
        </div>
      )}

      {/* Demo Role & Branch Switcher */}
      <div className="shrink-0 border-t border-slate-200/80 p-3.5 dark:border-slate-800">
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-3 dark:border-slate-700/80 dark:bg-slate-800/60">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <UserCog className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              Demo Role Switcher
            </span>
            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              DEMO
            </span>
          </div>

          <div className="space-y-2">
            <div>
              <label
                htmlFor="demo-role-select"
                className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                Role
              </label>
              <select
                id="demo-role-select"
                value={session.role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:ring-blue-950"
              >
                <option value="head_office">Head Office</option>
                <option value="branch_manager">Branch Manager</option>
                <option value="front_desk">Front Desk</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {ROLE_DESCRIPTIONS[session.role]}
              </p>
            </div>

            <div>
              <label
                htmlFor="demo-branch-select"
                className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {isHeadOffice ? "Branch Filter" : "Assigned Branch"}
              </label>
              <select
                id="demo-branch-select"
                value={session.branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:ring-blue-950"
              >
                {isHeadOffice && <option value="all">All Branches (Lagos)</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-slate-400 dark:text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3" />
            Sample DB • n8n-ready
          </span>
          <span>Lagos, NG</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      {/* Desktop fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-slate-200/80 lg:block dark:border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[285px] max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-h-screen flex-col lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[16px] font-semibold tracking-tight text-slate-900 sm:text-[17px] dark:text-white">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Mobile quick role/branch button -> opens drawer to switch */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Switch role or branch"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-500" />
              <span className="max-w-[110px] truncate">
                {isHeadOffice && !activeBranch ? "All" : activeBranch?.name ?? "Ikeja"}
              </span>
            </button>

            {/* Desktop Head Office quick branch switcher */}
            {isHeadOffice ? (
              <div className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 lg:flex dark:border-slate-700 dark:bg-slate-800/80">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <select
                  aria-label="Filter by branch"
                  value={session.branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="bg-transparent pr-1 text-xs font-medium text-slate-800 outline-none dark:text-slate-100"
                >
                  <option value="all" className="dark:bg-slate-900">
                    All Branches
                  </option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="dark:bg-slate-900">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="hidden items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 lg:inline-flex dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                <MapPin className="h-3.5 w-3.5 text-slate-500" />
                {ROLE_LABELS[session.role]} · {branchLabel}
              </span>
            )}

            {/* Mobile alert indicator pill (non-front-desk) */}
            {!isFrontDesk && counts.openAlerts > 0 && pathname !== "/alerts" && (
              <Link
                href="/alerts"
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 sm:hidden"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {counts.openAlerts}
              </Link>
            )}

            {/* Routing Rules reference (hidden from Front Desk; inside drawer on xs phones) */}
            {!isFrontDesk && (
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="hidden h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                title="View scoring and routing rules"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Routing Rules</span>
              </button>
            )}

            {/* Dark mode toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {!hydrated || isBlockedForFrontDesk ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800 dark:border-slate-700 dark:border-t-blue-500" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      <RoutingRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
