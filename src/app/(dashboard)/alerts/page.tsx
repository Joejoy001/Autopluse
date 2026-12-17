"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  History,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  ChannelBadge,
  DemoCaseBadge,
  PlateBadge,
  ReasonBadge,
  SentimentBadge,
  SeverityBadge,
  TriggerBadge,
} from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import { ROLE_LABELS, type AlertWithDetails } from "@/lib/types";
import { cn, copyToClipboard, formatDateTime, formatShortDate } from "@/lib/utils";

function ManagerAlertsContent() {
  const searchParams = useSearchParams();
  const focusId = searchParams.get("focus");
  const { session, activeBranch, refreshCounts } = useApp();
  const { toast } = useToast();

  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [alerts, setAlerts] = useState<AlertWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteErrors, setNoteErrors] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (session.role === "front_desk") return;
    let active = true;
    reputationService
      .getAlerts(session, "all")
      .then((data) => {
        if (!active) return;
        setAlerts(data);
        const nextDrafts: Record<string, string> = {};
        for (const a of data) {
          nextDrafts[a.id] = a.draftReply ?? "";
        }
        setDrafts(nextDrafts);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          variant: "error",
          title: "Could not load Manager Alerts",
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session, toast]);

  const openAlerts = alerts.filter((a) => a.status === "open");
  const resolvedAlerts = alerts.filter((a) => a.status === "resolved");
  const visible = tab === "open" ? openAlerts : resolvedAlerts;

  const handleCopyDraft = async (alert: AlertWithDetails) => {
    const text = (drafts[alert.id] ?? alert.draftReply ?? "").trim();
    if (!text) {
      toast({ variant: "error", title: "No draft reply to copy" });
      return;
    }
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(alert.id);
      toast({
        title: "Draft reply copied",
        description: `Send directly to ${alert.customerName} — this app never auto-sends.`,
      });
      window.setTimeout(() => setCopiedId((prev) => (prev === alert.id ? null : prev)), 2200);
    }
  };

  const handleResolve = async (alert: AlertWithDetails) => {
    const note = (notes[alert.id] ?? "").trim();
    if (note.length < 3) {
      setNoteErrors((prev) => ({
        ...prev,
        [alert.id]: "Add a short note describing what action was taken before resolving.",
      }));
      return;
    }
    setNoteErrors((prev) => {
      const copy = { ...prev };
      delete copy[alert.id];
      return copy;
    });

    setBusyId(alert.id);
    try {
      const resolvedBy = activeBranch?.managerName
        ? `${activeBranch.managerName} (${ROLE_LABELS[session.role]})`
        : ROLE_LABELS[session.role];

      const updated = await reputationService.resolveAlert(session, alert.id, {
        resolutionNote: note,
        resolvedBy,
        draftReply: drafts[alert.id] ?? alert.draftReply ?? undefined,
      });
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setNotes((prev) => ({ ...prev, [alert.id]: "" }));
      await refreshCounts();
      toast({
        title: "Alert marked as acted on",
        description: `Logged resolution note for ${alert.customerName}.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not resolve alert",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReopen = async (alert: AlertWithDetails) => {
    setBusyId(alert.id);
    try {
      const updated = await reputationService.reopenAlert(session, alert.id);
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      await refreshCounts();
      toast({ title: "Alert reopened", variant: "info" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not reopen alert",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Attention banner when open alerts exist */}
      {openAlerts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-600 px-5 py-3.5 text-white shadow-sm shadow-rose-600/15 dark:border-rose-500/70">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold">
                {openAlerts.length} open manager {openAlerts.length === 1 ? "alert" : "alerts"}{" "}
                requiring attention
              </div>
              <p className="text-xs text-rose-100">
                Raised for severity 4–5, botched job (even mildly worded), or repeat negative
                phone numbers.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            Manual send only
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("open")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "open"
                ? "bg-rose-600 text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Open
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "open"
                  ? "bg-white/25 text-white"
                  : openAlerts.length > 0
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {openAlerts.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("resolved")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "resolved"
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Resolved
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "resolved"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {resolvedAlerts.length}
            </span>
          </button>
        </div>
      </div>

      {loading && alerts.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-72 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          tone={tab === "open" ? "positive" : "neutral"}
          title={
            tab === "open"
              ? "Zero open manager alerts"
              : "No resolved alerts recorded yet"
          }
          description={
            tab === "open"
              ? "Every high-severity, botched-job, and repeat-customer escalation in this view has been acted on."
              : "Once a manager records a resolution note and clicks Mark as acted on, the alert moves here."
          }
        />
      ) : (
        <div className="space-y-5">
          {visible.map((alert) => {
            const isOpen = alert.status === "open";
            const isFocused = focusId === alert.id;
            return (
              <article
                key={alert.id}
                className={cn(
                  "overflow-hidden rounded-2xl border bg-white shadow-sm transition dark:bg-slate-900",
                  isOpen
                    ? "border-rose-300/90 border-l-4 border-l-rose-600 dark:border-rose-800 dark:border-l-rose-500"
                    : "border-slate-200/90 dark:border-slate-800",
                  isFocused && "ring-2 ring-rose-400/60"
                )}
              >
                {/* Alert header strip */}
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5",
                    isOpen
                      ? "border-rose-200/80 bg-rose-50/75 dark:border-rose-900/60 dark:bg-rose-950/35"
                      : "border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      {isOpen ? "Raised because:" : "Was raised for:"}
                    </span>
                    {alert.triggers.map((t) => (
                      <TriggerBadge key={t} trigger={t} />
                    ))}
                    {alert.isDemoCase && alert.demoLabel && (
                      <DemoCaseBadge label={alert.demoLabel} />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <SentimentBadge score={alert.sentimentScore} />
                    <SeverityBadge severity={alert.severity} />
                    {!isOpen && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Resolved
                      </span>
                    )}
                  </div>
                </div>

                {/* Alert body */}
                <div className="grid divide-y divide-slate-100 lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-slate-800">
                  {/* Left: Complaint + repeat history */}
                  <div className="space-y-4 p-5 sm:p-6 lg:col-span-6">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {alert.customerName}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                          <MapPin className="h-3 w-3" />
                          {alert.branchName}
                        </span>
                        <span>·</span>
                        <span>{formatDateTime(alert.submittedAt)}</span>
                        <span>·</span>
                        <ChannelBadge channel={alert.channel} />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <PlateBadge plateNumber={alert.plateNumber} size="xs" />
                        <ReasonBadge reason={alert.reason} />
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Wrench className="h-3 w-3" />
                          {alert.serviceDone}
                        </span>
                      </div>
                    </div>

                    <blockquote className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-[14px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100">
                      “{alert.message}”
                    </blockquote>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {alert.customerPhone}
                      </span>
                      {alert.customerEmail && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {alert.customerEmail}
                        </span>
                      )}
                    </div>

                    {/* Prior complaint history for repeat customers */}
                    {alert.priorComplaints.length > 0 && (
                      <div className="rounded-xl border border-rose-200/90 bg-rose-50/50 p-3.5 dark:border-rose-900/70 dark:bg-rose-950/25">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                          <History className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                          Previous negative feedback from {alert.customerPhone}
                        </div>
                        <div className="space-y-2">
                          {alert.priorComplaints.map((prev) => (
                            <div
                              key={prev.id}
                              className="rounded-lg border border-rose-200/70 bg-white/90 p-3 text-xs dark:border-rose-900/50 dark:bg-slate-900/80"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>
                                  {formatShortDate(prev.submittedAt)} · {prev.branchName} ·{" "}
                                  {prev.serviceDone}
                                </span>
                                <div className="flex items-center gap-1">
                                  <SentimentBadge score={prev.sentimentScore} />
                                  <SeverityBadge severity={prev.severity} />
                                </div>
                              </div>
                              <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                                “{prev.message}”
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Draft reply + resolution action */}
                  <div className="flex flex-col justify-between gap-4 bg-slate-50/50 p-5 sm:p-6 lg:col-span-6 dark:bg-slate-950/30">
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`alert-draft-${alert.id}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                          AI Draft Reply
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleCopyDraft(alert)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {copiedId === alert.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy reply
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        id={`alert-draft-${alert.id}`}
                        rows={5}
                        readOnly={!isOpen}
                        value={drafts[alert.id] ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [alert.id]: e.target.value }))
                        }
                        placeholder="No draft reply attached — write your personal manager outreach here..."
                        className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-[13px] leading-relaxed text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 read-only:bg-slate-50 read-only:text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:read-only:bg-slate-900/60"
                      />
                    </div>

                    {isOpen ? (
                      <div className="space-y-2.5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                        <label
                          htmlFor={`alert-note-${alert.id}`}
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Manager Action Note <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          id={`alert-note-${alert.id}`}
                          rows={2}
                          value={notes[alert.id] ?? ""}
                          onChange={(e) => {
                            setNotes((prev) => ({ ...prev, [alert.id]: e.target.value }));
                            if (noteErrors[alert.id]) {
                              setNoteErrors((prev) => {
                                const c = { ...prev };
                                delete c[alert.id];
                                return c;
                              });
                            }
                          }}
                          placeholder="e.g. Called customer, apologized, booked free warranty re-check for tomorrow at 9 AM."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-rose-500 dark:focus:ring-rose-950"
                        />
                        {noteErrors[alert.id] && (
                          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                            {noteErrors[alert.id]}
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => void handleResolve(alert)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {busyId === alert.id ? "Saving resolution..." : "Mark as acted on"}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                            Resolution Note
                          </span>
                          {alert.resolvedAt && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatDateTime(alert.resolvedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                          {alert.resolutionNote || "Marked as acted on."}
                        </p>
                        <div className="flex items-center justify-between gap-2 border-t border-emerald-200/60 pt-2.5 text-[11px] text-slate-500 dark:border-emerald-900/50 dark:text-slate-400">
                          <span>Handled by {alert.resolvedBy ?? "Manager"}</span>
                          <button
                            type="button"
                            disabled={busyId === alert.id}
                            onClick={() => void handleReopen(alert)}
                            className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reopen
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ManagerAlertsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-rose-600" />
        </div>
      }
    >
      <ManagerAlertsContent />
    </Suspense>
  );
}
