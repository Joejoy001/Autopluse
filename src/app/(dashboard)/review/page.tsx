"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Inbox,
  MapPin,
  Wrench,
} from "lucide-react";
import {
  ChannelBadge,
  ConfidenceBadge,
  PlateBadge,
  SentimentBadge,
} from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import {
  ALL_REASONS,
  REASON_LABELS,
  ROUTE_LABELS,
  TRIGGER_LABELS,
  type AlertTrigger,
  type ComplaintReason,
  type FeedbackWithDetails,
} from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

const ALL_TRIGGERS: AlertTrigger[] = ["high_severity", "botched_job", "repeat_complaint"];

export default function NeedsHumanReviewPage() {
  const { session, refreshCounts } = useApp();
  const { toast } = useToast();

  const [tab, setTab] = useState<"low_confidence" | "waiting">("low_confidence");
  const [reviewItems, setReviewItems] = useState<FeedbackWithDetails[]>([]);
  const [waitingItems, setWaitingItems] = useState<FeedbackWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedReason, setSelectedReason] = useState<Record<string, ComplaintReason | "">>({});
  const [escalatingId, setEscalatingId] = useState<string | null>(null);
  const [selectedTriggers, setSelectedTriggers] = useState<Record<string, AlertTrigger[]>>({});

  useEffect(() => {
    if (session.role === "front_desk") return;
    let active = true;
    Promise.all([
      reputationService.getFeedbackList(session, {
        route: "needs_human_review",
        sortBy: "submittedAt",
        sortDir: "desc",
      }),
      reputationService.getFeedbackList(session, {
        route: "waiting_for_score",
        sortBy: "submittedAt",
        sortDir: "desc",
      }),
    ])
      .then(([lowConf, waiting]) => {
        if (!active) return;
        setReviewItems(lowConf);
        setWaitingItems(waiting);
        const nextReasons: Record<string, ComplaintReason | ""> = {};
        for (const item of [...lowConf, ...waiting]) {
          nextReasons[item.id] = item.reason ?? "";
        }
        setSelectedReason(nextReasons);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          variant: "error",
          title: "Could not load review queue",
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

  const toggleTrigger = (id: string, trigger: AlertTrigger) => {
    setSelectedTriggers((prev) => {
      const current = prev[id] ?? ["high_severity"];
      const exists = current.includes(trigger);
      const next = exists ? current.filter((t) => t !== trigger) : [...current, trigger];
      return { ...prev, [id]: next.length > 0 ? next : [trigger] };
    });
  };

  const handleAssignRoute = async (
    item: FeedbackWithDetails,
    route: "ready_to_post" | "private_queue" | "manager_alert"
  ) => {
    setBusyId(item.id);
    try {
      const reasonVal = selectedReason[item.id];
      const triggers =
        route === "manager_alert"
          ? selectedTriggers[item.id] ?? ["high_severity"]
          : undefined;

      await reputationService.routeReviewedFeedback(session, item.id, {
        route,
        reason: route === "ready_to_post" ? null : reasonVal || null,
        alertTriggers: triggers,
      });

      setReviewItems((prev) => prev.filter((i) => i.id !== item.id));
      setWaitingItems((prev) => prev.filter((i) => i.id !== item.id));
      setEscalatingId(null);
      await refreshCounts();

      toast({
        title: `Moved to ${ROUTE_LABELS[route]}`,
        description: `${item.customerName}'s reply has been routed.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not route reply",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  const visible = tab === "low_confidence" ? reviewItems : waitingItems;

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("low_confidence")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "low_confidence"
                ? "bg-slate-900 text-white dark:bg-violet-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Low Confidence
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "low_confidence"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {reviewItems.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("waiting")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "waiting"
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Waiting for score
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "waiting"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {waitingItems.length}
            </span>
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tab === "low_confidence"
            ? "Choose the right route when the AI isn't sure (e.g. mixed Pidgin, brief replies, or sarcasm)."
            : "Fresh public form replies awaiting external AI scoring in n8n."}
        </p>
      </div>

      {loading && visible.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-52 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={tab === "low_confidence" ? CheckCircle2 : Clock}
          tone={tab === "low_confidence" ? "positive" : "neutral"}
          title={
            tab === "low_confidence"
              ? "Nothing waiting for human review"
              : "No unscored replies in queue"
          }
          description={
            tab === "low_confidence"
              ? "The AI scored all recent replies confidently, or your team has already routed every ambiguous one."
              : "When a customer submits a new public feedback form, it appears here as 'Waiting for score' until n8n processes it."
          }
        />
      ) : (
        <div className="space-y-4">
          {visible.map((item) => {
            const isEscalating = escalatingId === item.id;
            const currentTriggers = selectedTriggers[item.id] ?? ["high_severity"];
            const canPost = item.sentimentScore === null || item.sentimentScore >= -10;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {item.customerName}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {item.branchName}
                      </span>
                      <span>·</span>
                      <span>{formatDateTime(item.submittedAt)}</span>
                      <span>·</span>
                      <ChannelBadge channel={item.channel} />
                      <span>·</span>
                      <PlateBadge plateNumber={item.plateNumber} size="xs" />
                      <span className="inline-flex items-center gap-1">
                        <Wrench className="h-3 w-3" />
                        {item.serviceDone}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {tab === "low_confidence" ? (
                      <>
                        <ConfidenceBadge confidence={item.confidence} />
                        <SentimentBadge score={item.sentimentScore} />
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Clock className="h-3 w-3" />
                        Waiting for score
                      </span>
                    )}
                  </div>
                </div>

                <blockquote className="mt-4 rounded-xl border border-violet-200/60 bg-violet-50/30 p-4 text-[14.5px] leading-relaxed text-slate-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-slate-100">
                  “{item.message}”
                </blockquote>

                {item.aiNotes && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
                    <span>
                      <strong className="text-slate-800 dark:text-slate-100">
                        {tab === "low_confidence" ? "Why AI paused: " : "Status: "}
                      </strong>
                      {item.aiNotes}
                    </span>
                  </div>
                )}

                {/* Human routing controls */}
                <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
                  <div className="w-full sm:w-56">
                    <label
                      htmlFor={`reason-${item.id}`}
                      className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                    >
                      Tag Reason (if complaint)
                    </label>
                    <select
                      id={`reason-${item.id}`}
                      value={selectedReason[item.id] ?? ""}
                      onChange={(e) =>
                        setSelectedReason((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as ComplaintReason | "",
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">None / Positive</option>
                      {ALL_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {REASON_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id || !canPost}
                      onClick={() => void handleAssignRoute(item, "ready_to_post")}
                      title={
                        canPost
                          ? "Send to Ready to Post"
                          : "Negative feedback cannot be routed to Ready to Post"
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready to Post
                    </button>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleAssignRoute(item, "private_queue")}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
                    >
                      <Inbox className="h-3.5 w-3.5" />
                      Private Queue
                    </button>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setEscalatingId(isEscalating ? null : item.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60",
                        isEscalating
                          ? "bg-rose-700 text-white"
                          : "bg-rose-600 text-white hover:bg-rose-700"
                      )}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Manager Alert
                    </button>
                  </div>
                </div>

                {/* Inline escalation trigger selector */}
                {isEscalating && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/70 dark:bg-rose-950/30">
                    <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                      Select why this is being escalated to Manager Alerts:
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {ALL_TRIGGERS.map((trigger) => {
                        const checked = currentTriggers.includes(trigger);
                        return (
                          <button
                            key={trigger}
                            type="button"
                            onClick={() => toggleTrigger(item.id, trigger)}
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-semibold transition",
                              checked
                                ? "border-rose-600 bg-rose-600 text-white"
                                : "border-rose-200 bg-white text-rose-800 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200"
                            )}
                          >
                            {TRIGGER_LABELS[trigger]}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleAssignRoute(item, "manager_alert")}
                        className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {busyId === item.id ? "Escalating..." : "Confirm escalation"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEscalatingId(null)}
                        className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
