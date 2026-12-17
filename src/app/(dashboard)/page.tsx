"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  Inbox,
  MessageSquareText,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  DemoCaseBadge,
  RouteBadge,
  SentimentBadge,
  SeverityBadge,
  TriggerBadge,
} from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import {
  BranchComparisonChart,
  ComplaintReasonsChart,
  SentimentOverTimeChart,
} from "@/components/overview-charts";
import { useApp } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import type { OverviewData } from "@/lib/types";
import { cn, formatRelativeTime, formatSentiment, getSentimentTone } from "@/lib/utils";

const RANGE_OPTIONS = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
];

export default function OverviewPage() {
  const { session, activeBranch, theme } = useApp();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isHeadOffice = session.role === "head_office";
  const dark = theme === "dark";

  const loadOverview = useCallback(async () => {
    if (session.role === "front_desk") return;
    setLoading(true);
    setError(null);
    try {
      const res = await reputationService.getOverview(session, days);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load overview.");
    } finally {
      setLoading(false);
    }
  }, [days, session]);

  useEffect(() => {
    if (session.role === "front_desk") return;
    let active = true;
    reputationService
      .getOverview(session, days)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to load overview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days, session]);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 rounded-2xl border border-slate-200 bg-white lg:col-span-2 dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-80 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load overview"
        description={error}
        action={
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Try again
          </button>
        }
      />
    );
  }

  if (!data) return null;

  const { kpis } = data;
  const scopeLabel = activeBranch ? `${activeBranch.name} branch` : "all Lagos branches";
  const hasOpenAlerts = kpis.openAlerts > 0;

  return (
    <div className="space-y-6">
      {/* Scope & time range bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Showing activity for{" "}
            <span className="font-semibold text-slate-900 dark:text-white">{scopeLabel}</span> over
            the last <span className="font-semibold text-slate-900 dark:text-white">{days} days</span>.
          </p>
        </div>

        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => setDays(opt.days)}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                days === opt.days
                  ? "bg-slate-900 text-white shadow-2xs dark:bg-blue-600"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Feedback */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Feedback
            </span>
            <MessageSquareText className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpis.totalFeedback}
            </span>
            {kpis.totalFeedbackDeltaPct !== null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                  kpis.totalFeedbackDeltaPct >= 0
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                {kpis.totalFeedbackDeltaPct >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {kpis.totalFeedbackDeltaPct >= 0 ? "+" : ""}
                {kpis.totalFeedbackDeltaPct}%
              </span>
            ) : (
              <span className="text-xs text-slate-400">vs prev {days}d</span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {kpis.routeCounts.waiting_for_score > 0
              ? `${kpis.routeCounts.waiting_for_score} waiting for AI score`
              : `Replies across form & email`}
          </p>
        </div>

        {/* Average Sentiment */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Average Sentiment
            </span>
            <span className="font-mono text-[11px] text-slate-400">-100 to +100</span>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span
              className={cn(
                "text-3xl font-bold tracking-tight tabular-nums",
                kpis.averageSentiment === null
                  ? "text-slate-400"
                  : getSentimentTone(kpis.averageSentiment)
              )}
            >
              {kpis.averageSentiment === null ? "—" : formatSentiment(kpis.averageSentiment)}
            </span>
            {kpis.averageSentimentDelta !== null && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                  kpis.averageSentimentDelta >= 0
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                )}
              >
                {kpis.averageSentimentDelta >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {kpis.averageSentimentDelta >= 0 ? "+" : ""}
                {kpis.averageSentimentDelta} pts
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Compared to prior {days}-day window
          </p>
        </div>

        {/* Ready to Post */}
        <Link
          href="/ready-to-post"
          className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-emerald-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ready to Post
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpis.routeCounts.ready_to_post}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {kpis.pendingCounts.ready_to_post} unposted
            </span>
          </div>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Open queue
            <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </p>
        </Link>

        {/* Open Manager Alerts — intentionally stands out! */}
        <Link
          href="/alerts"
          className={cn(
            "group rounded-2xl border p-5 shadow-2xs transition",
            hasOpenAlerts
              ? "border-rose-300 bg-rose-600 text-white shadow-sm shadow-rose-600/15 hover:bg-rose-700 dark:border-rose-500/80 dark:bg-rose-600 dark:hover:bg-rose-500"
              : "border-emerald-200 bg-white text-slate-900 hover:border-emerald-300 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-white"
          )}
        >
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "text-xs font-semibold uppercase tracking-wider",
                hasOpenAlerts ? "text-rose-100" : "text-slate-500 dark:text-slate-400"
              )}
            >
              Open Manager Alerts
            </span>
            <AlertTriangle
              className={cn("h-4 w-4", hasOpenAlerts ? "text-white" : "text-emerald-500")}
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums">
              {kpis.openAlerts}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                hasOpenAlerts
                  ? "bg-white/20 text-white"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              )}
            >
              {hasOpenAlerts
                ? `${kpis.openAlertsDelta >= 0 ? "+" : ""}${kpis.openAlertsDelta} vs prev`
                : "All clear"}
            </span>
          </div>
          <p
            className={cn(
              "mt-2 inline-flex items-center gap-1 text-xs font-medium",
              hasOpenAlerts ? "text-rose-50" : "text-emerald-700 dark:text-emerald-400"
            )}
          >
            {hasOpenAlerts ? "Needs manager action" : "View resolved history"}
            <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </p>
        </Link>
      </div>

      {/* Items in each route strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/ready-to-post"
          className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Ready to Post</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {kpis.routeCounts.ready_to_post}
              </span>
              <span className="text-[11px] text-slate-400">in {days}d</span>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/private-queue"
          className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Private Queue</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {kpis.routeCounts.private_queue}
              </span>
              <span className="text-[11px] text-amber-700 dark:text-amber-400">
                {kpis.pendingCounts.private_queue} pending
              </span>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <Inbox className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/alerts"
          className="flex items-center justify-between rounded-xl border border-rose-200/80 bg-rose-50/40 px-4 py-3 transition hover:border-rose-300 dark:border-rose-900/60 dark:bg-rose-950/20 dark:hover:border-rose-800"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-rose-700 dark:text-rose-300">Manager Alerts</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tabular-nums text-rose-800 dark:text-rose-200">
                {kpis.routeCounts.manager_alert}
              </span>
              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {kpis.openAlerts} open
              </span>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/review"
          className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Needs Human Review
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {kpis.routeCounts.needs_human_review}
              </span>
              <span className="text-[11px] text-violet-700 dark:text-violet-400">
                {kpis.pendingCounts.needs_human_review} waiting
              </span>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <HelpCircle className="h-4 w-4" />
          </span>
        </Link>
      </div>

      {/* Charts row: Sentiment over time + Complaint reasons */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Sentiment Over Time
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily average score (-100 negative to +100 positive)
              </p>
            </div>
          </div>
          <SentimentOverTimeChart data={data.sentimentOverTime} dark={dark} />
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Complaint Reasons
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Botched jobs highlighted in crimson (auto-escalated)
              </p>
            </div>
          </div>
          <ComplaintReasonsChart data={data.complaintReasons} dark={dark} />
        </section>
      </div>

      {/* Branch comparison chart — HEAD OFFICE ONLY */}
      {isHeadOffice && data.branchComparison.length > 0 && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Branch Comparison
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Head Office view · Average sentiment & open alert volume across Lagos branches
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Head Office Only
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <BranchComparisonChart data={data.branchComparison} dark={dark} />
            </div>
            <div className="flex flex-col justify-center space-y-2.5 lg:col-span-2">
              {data.branchComparison.map((b) => (
                <div
                  key={b.branchId}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-4 py-3",
                    session.branchId === b.branchId
                      ? "border-slate-400 bg-slate-50 dark:border-blue-500/60 dark:bg-slate-800/80"
                      : "border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30"
                  )}
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {b.branchName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {b.totalFeedback} replies · {b.readyToPost} ready to post
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {b.openAlerts > 0 && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700 tabular-nums dark:bg-rose-950 dark:text-rose-300">
                        {b.openAlerts} alert{b.openAlerts === 1 ? "" : "s"}
                      </span>
                    )}
                    <SentimentBadge score={b.totalFeedback > 0 ? b.avgSentiment : null} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bottom row: Open Manager Alerts Spotlight + 3 Demo Cases */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent Open Alerts */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Open Manager Alerts
              </h2>
            </div>
            <Link
              href="/alerts"
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-300"
            >
              View all alerts
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.recentOpenAlerts.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No open alerts right now"
              description="All escalated complaints have been acted on. Calm skies across the workshop."
              tone="positive"
              className="py-9"
            />
          ) : (
            <div className="space-y-3">
              {data.recentOpenAlerts.map((alert) => (
                <Link
                  key={alert.id}
                  href={`/alerts?focus=${alert.id}`}
                  className="block rounded-xl border border-rose-200/90 border-l-4 border-l-rose-600 bg-rose-50/30 p-3.5 transition hover:bg-rose-50/70 dark:border-rose-900/60 dark:border-l-rose-500 dark:bg-rose-950/20 dark:hover:bg-rose-950/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {alert.customerName}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {alert.branchName} · {formatRelativeTime(alert.submittedAt)}
                      </span>
                      {alert.isDemoCase && alert.demoLabel && (
                        <DemoCaseBadge label={alert.demoLabel} />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <SentimentBadge score={alert.sentimentScore} />
                      <SeverityBadge severity={alert.severity} />
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    “{alert.message}”
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {alert.triggers.map((t) => (
                      <TriggerBadge key={t} trigger={t} />
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Highlighted Demo Cases */}
        <section className="rounded-2xl border border-indigo-200/70 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-indigo-900/50 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Featured Demo Cases
                </h2>
              </div>
            </div>
            <Link
              href="/feedback?demo=true"
              className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
            >
              Filter table
            </Link>
          </div>

          {data.demoCases.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch to All Branches to inspect all three demo cases side by side.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.demoCases.map((dc) => (
                <Link
                  key={dc.id}
                  href={dc.href}
                  className="block rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      {dc.label}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {dc.customerName}{" "}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      · {dc.branchName}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{dc.summary}</p>
                  <div className="mt-2">
                    <RouteBadge route={dc.route} />
                  </div>
                </Link>
              ))}
            </div>
          )}

          {!isHeadOffice && (
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              Showing demo cases for your branch. Use the sidebar switcher for Ikeja, Lekki, and
              Surulere.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
