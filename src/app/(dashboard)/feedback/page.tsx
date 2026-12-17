"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Clock,
  Filter,
  Mail,
  MessageSquareText,
  Phone,
  Repeat2,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import {
  ChannelBadge,
  ConfidenceBadge,
  DemoCaseBadge,
  PlateBadge,
  ReasonBadge,
  RouteBadge,
  SentimentBadge,
  SeverityBadge,
  StatusBadge,
  TriggerBadge,
} from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import {
  ALL_REASONS,
  REASON_LABELS,
  ROUTE_LABELS,
  type FeedbackRoute,
  type FeedbackWithDetails,
} from "@/lib/types";
import {
  cn,
  formatDateTime,
  formatShortDate,
  getRouteHref,
} from "@/lib/utils";

const ALL_ROUTES: FeedbackRoute[] = [
  "manager_alert",
  "private_queue",
  "ready_to_post",
  "needs_human_review",
  "waiting_for_score",
];

function AllFeedbackContent() {
  const searchParams = useSearchParams();
  const { session, branches, setBranchId } = useApp();
  const { toast } = useToast();

  const isHeadOffice = session.role === "head_office";

  const [items, setItems] = useState<FeedbackWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<FeedbackWithDetails | null>(null);

  const [search, setSearch] = useState("");
  const [routeFilter, setRouteFilter] = useState(searchParams.get("route") ?? "all");
  const [reasonFilter, setReasonFilter] = useState(searchParams.get("reason") ?? "all");
  const [daysFilter, setDaysFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [demoOnly, setDemoOnly] = useState(searchParams.get("demo") === "true");
  const [sortBy, setSortBy] = useState("submittedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const loadFeedback = useCallback(async () => {
    if (session.role === "front_desk") return;
    setLoading(true);
    try {
      const data = await reputationService.getFeedbackList(session, {
        branchId: isHeadOffice ? session.branchId : undefined,
        search: search || undefined,
        route: routeFilter !== "all" ? routeFilter : undefined,
        reason: reasonFilter !== "all" ? reasonFilter : undefined,
        days: daysFilter !== "all" && daysFilter !== "custom" ? daysFilter : undefined,
        dateFrom: daysFilter === "custom" ? dateFrom || undefined : undefined,
        dateTo: daysFilter === "custom" ? dateTo || undefined : undefined,
        demoOnly,
        sortBy,
        sortDir,
      });
      setItems(data);
    } catch (err) {
      toast({
        variant: "error",
        title: "Failed to load feedback",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [
    dateFrom,
    dateTo,
    daysFilter,
    demoOnly,
    isHeadOffice,
    reasonFilter,
    routeFilter,
    search,
    session,
    sortBy,
    sortDir,
    toast,
  ]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadFeedback();
    }, 180);
    return () => window.clearTimeout(t);
  }, [loadFeedback]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "customerName" || col === "branchName" ? "asc" : "desc");
    }
  };

  const renderSortIcon = (col: string) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-slate-900 dark:text-white" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-slate-900 dark:text-white" />
    );
  };

  const hasActiveFilters =
    Boolean(search) ||
    routeFilter !== "all" ||
    reasonFilter !== "all" ||
    daysFilter !== "all" ||
    demoOnly ||
    (isHeadOffice && session.branchId !== "all");

  const clearFilters = () => {
    setSearch("");
    setRouteFilter("all");
    setReasonFilter("all");
    setDaysFilter("all");
    setDateFrom("");
    setDateTo("");
    setDemoOnly(false);
    if (isHeadOffice) setBranchId("all");
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plate number, customer, phone, service, or message..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setDemoOnly((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition",
              demoOnly
                ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Demo Cases
          </button>

          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Filter className="h-3.5 w-3.5" />
            Filters
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Dropdown filters */}
        <div
          className={cn(
            "mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 md:grid md:grid-cols-4 dark:border-slate-800",
            showFiltersMobile ? "grid" : "hidden"
          )}
        >
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Date Range
            </label>
            <select
              value={daysFilter}
              onChange={(e) => setDaysFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All time</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range…</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Branch
            </label>
            <select
              value={session.branchId}
              disabled={!isHeadOffice}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800"
            >
              {isHeadOffice && <option value="all">All Branches</option>}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Route
            </label>
            <select
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All Routes</option>
              {ALL_ROUTES.map((r) => (
                <option key={r} value={r}>
                  {ROUTE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Complaint Reason
            </label>
            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All Reasons</option>
              {ALL_REASONS.map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {daysFilter === "custom" && (
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        )}
      </div>

      {/* Results count & mobile sort */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-white">{items.length}</strong>{" "}
          {items.length === 1 ? "reply" : "replies"}
        </span>
        <div className="flex items-center gap-1.5 md:hidden">
          <span>Sort:</span>
          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(":");
              setSortBy(col);
              setSortDir(dir === "asc" ? "asc" : "desc");
            }}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="submittedAt:desc">Newest first</option>
            <option value="submittedAt:asc">Oldest first</option>
            <option value="sentimentScore:asc">Lowest sentiment</option>
            <option value="sentimentScore:desc">Highest sentiment</option>
            <option value="severity:desc">Highest severity</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading && items.length === 0 ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-16 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No feedback matches your filters"
          description="Try widening your date range, switching branch, or clearing your search query."
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Clear all filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs md:block dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("customerName")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Customer {renderSortIcon("customerName")}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("branchName")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Branch {renderSortIcon("branchName")}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("submittedAt")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Date {renderSortIcon("submittedAt")}
                      </button>
                    </th>
                    <th className="min-w-[240px] px-3 py-3">Message</th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("sentimentScore")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Sentiment {renderSortIcon("sentimentScore")}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("severity")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Sev. {renderSortIcon("severity")}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("reason")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Reason {renderSortIcon("reason")}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("route")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Route {renderSortIcon("route")}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Status {renderSortIcon("status")}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {items.map((item) => {
                    const isOpenAlert =
                      item.route === "manager_alert" && item.alertStatus === "open";
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelected(item)}
                        className={cn(
                          "cursor-pointer transition",
                          isOpenAlert
                            ? "bg-rose-50/35 hover:bg-rose-50/75 dark:bg-rose-950/15 dark:hover:bg-rose-950/30"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/35"
                        )}
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.customerName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {item.customerPhone}
                          </div>
                          {item.isDemoCase && item.demoLabel && (
                            <div className="mt-1">
                              <DemoCaseBadge label={item.demoLabel.split(":")[0]} />
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-top text-xs font-medium text-slate-700 dark:text-slate-300">
                          {item.branchName}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-top text-xs text-slate-500 dark:text-slate-400">
                          {formatShortDate(item.submittedAt)}
                        </td>
                        <td className="max-w-[300px] px-3 py-3.5 align-top">
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {item.message}
                          </p>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                            <PlateBadge plateNumber={item.plateNumber} size="xs" />
                            <span className="truncate">{item.serviceDone}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <SentimentBadge
                            score={item.sentimentScore}
                            waiting={item.route === "waiting_for_score"}
                          />
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <SeverityBadge severity={item.severity} />
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <ReasonBadge reason={item.reason} />
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <RouteBadge route={item.route} />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <StatusBadge status={item.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {items.map((item) => {
              const isOpenAlert = item.route === "manager_alert" && item.alertStatus === "open";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className={cn(
                    "block w-full rounded-2xl border p-4 text-left shadow-2xs transition",
                    isOpenAlert
                      ? "border-rose-200 border-l-4 border-l-rose-600 bg-rose-50/35 dark:border-rose-900 dark:border-l-rose-500 dark:bg-rose-950/20"
                      : "border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.customerName}
                        </span>
                        <PlateBadge plateNumber={item.plateNumber} size="xs" />
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.branchName} · {formatShortDate(item.submittedAt)}
                      </div>
                    </div>
                    <SentimentBadge
                      score={item.sentimentScore}
                      waiting={item.route === "waiting_for_score"}
                    />
                  </div>
                  {item.isDemoCase && item.demoLabel && (
                    <div className="mt-2">
                      <DemoCaseBadge label={item.demoLabel} />
                    </div>
                  )}
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    “{item.message}”
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <RouteBadge route={item.route} />
                    <StatusBadge status={item.status} />
                    {item.severity !== null && <SeverityBadge severity={item.severity} />}
                    {item.reason && <ReasonBadge reason={item.reason} />}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Slide-over detail drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {selected.customerName}
                  </h2>
                  {selected.isDemoCase && selected.demoLabel && (
                    <DemoCaseBadge label={selected.demoLabel} />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {selected.branchName} Branch · Submitted {formatDateTime(selected.submittedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                aria-label="Close detail"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <RouteBadge route={selected.route} />
                <StatusBadge status={selected.status} />
                <ChannelBadge channel={selected.channel} />
                <ConfidenceBadge confidence={selected.confidence} />
              </div>

              {selected.alertTriggers.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/70 dark:bg-rose-950/30">
                  <div className="mb-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                    Alert triggered by
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.alertTriggers.map((t) => (
                      <TriggerBadge key={t} trigger={t} />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer Message
                </div>
                <blockquote className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-[14px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100">
                  “{selected.message}”
                </blockquote>
              </div>

              {selected.route === "waiting_for_score" ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    <strong>Waiting for score.</strong> This form reply was stored without keyword
                    routing. It will be scored automatically once the n8n workflow runs.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Sentiment</div>
                    <div className="mt-1">
                      <SentimentBadge score={selected.sentimentScore} />
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Severity</div>
                    <div className="mt-1">
                      <SeverityBadge severity={selected.severity} />
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Reason</div>
                    <div className="mt-1">
                      <ReasonBadge reason={selected.reason} />
                    </div>
                  </div>
                </div>
              )}

              {selected.aiNotes && (
                <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    AI scoring note:{" "}
                  </span>
                  {selected.aiNotes}
                </div>
              )}

              {selected.priorNegativeCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <Repeat2 className="h-4 w-4 shrink-0 text-rose-600" />
                  This phone number has {selected.priorNegativeCount} earlier negative{" "}
                  {selected.priorNegativeCount === 1 ? "reply" : "replies"} on record.
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-200">
                  <PlateBadge plateNumber={selected.plateNumber} />
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Wrench className="h-3.5 w-3.5 text-slate-400" />
                    {selected.serviceDone}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>{selected.customerPhone}</span>
                </div>
                {selected.customerEmail && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span>{selected.customerEmail}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Job completed {formatDateTime(selected.jobCompletedAt)}</span>
                </div>
              </div>
            </div>

            {selected.route !== "waiting_for_score" && (
              <div className="border-t border-slate-100 px-6 py-4 dark:border-slate-800">
                <Link
                  href={getRouteHref(selected.route)}
                  onClick={() => setSelected(null)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Open in {ROUTE_LABELS[selected.route]}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AllFeedbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800" />
        </div>
      }
    >
      <AllFeedbackContent />
    </Suspense>
  );
}
