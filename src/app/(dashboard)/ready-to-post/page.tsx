"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  RotateCcw,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ChannelBadge, DemoCaseBadge, PlateBadge, SentimentBadge } from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import type { FeedbackWithDetails } from "@/lib/types";
import { cn, copyToClipboard, formatShortDate } from "@/lib/utils";

export default function ReadyToPostPage() {
  const { session, refreshCounts } = useApp();
  const { toast } = useToast();

  const [tab, setTab] = useState<"pending" | "posted">("pending");
  const [items, setItems] = useState<FeedbackWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (session.role === "front_desk") return;
    let active = true;
    reputationService
      .getFeedbackList(session, {
        route: "ready_to_post",
        sortBy: "submittedAt",
        sortDir: "desc",
      })
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          variant: "error",
          title: "Could not load Ready to Post reviews",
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

  const unposted = items.filter((i) => i.status !== "posted");
  const posted = items.filter((i) => i.status === "posted");
  const visible = tab === "pending" ? unposted : posted;

  const handleCopy = async (item: FeedbackWithDetails) => {
    const text = `“${item.message}” — ${item.customerName}, AutoPulse ${item.branchName}`;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(item.id);
      toast({
        title: "Review copied to clipboard",
        description: "Paste into Google Reviews, Instagram, or WhatsApp status.",
      });
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
    }
  };

  const handleTogglePosted = async (item: FeedbackWithDetails, nextPosted: boolean) => {
    setBusyId(item.id);
    try {
      const updated = await reputationService.markFeedbackPosted(session, item.id, nextPosted);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      await refreshCounts();
      toast({
        title: nextPosted ? "Marked as posted" : "Moved back to unposted",
        description: `${item.customerName}'s review has been updated.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "pending"
                ? "bg-slate-900 text-white dark:bg-emerald-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Unposted
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "pending"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {unposted.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("posted")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "posted"
                ? "bg-slate-900 text-white dark:bg-emerald-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Posted
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "posted"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {posted.length}
            </span>
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Only confident positive feedback appears here. Negative replies are never routed here.
        </p>
      </div>

      {loading && items.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-52 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={tab === "pending" ? CheckCircle2 : Sparkles}
          tone="positive"
          title={
            tab === "pending" ? "All positive reviews are posted!" : "No posted reviews yet"
          }
          description={
            tab === "pending"
              ? "Every glowing review in this branch view has already been shared. Check back after new feedback arrives."
              : "When you copy a review and click Mark as posted, it will be archived neatly here."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((item) => (
            <article
              key={item.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition dark:bg-slate-900",
                item.isDemoCase
                  ? "border-indigo-200 ring-1 ring-indigo-100 dark:border-indigo-800/80 dark:ring-indigo-950/60"
                  : "border-slate-200/90 dark:border-slate-800"
              )}
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.customerName}
                      </h2>
                      {item.isDemoCase && item.demoLabel && (
                        <DemoCaseBadge label={item.demoLabel} />
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {item.branchName}
                      </span>
                      <span>·</span>
                      <span>{formatShortDate(item.submittedAt)}</span>
                      <span>·</span>
                      <ChannelBadge channel={item.channel} />
                    </div>
                  </div>
                  <SentimentBadge score={item.sentimentScore} />
                </div>

                <blockquote className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/35 p-4 text-[14px] leading-relaxed text-slate-800 dark:border-emerald-950/60 dark:bg-emerald-950/20 dark:text-slate-100">
                  “{item.message}”
                </blockquote>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <PlateBadge plateNumber={item.plateNumber} size="xs" />
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <Wrench className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{item.serviceDone}</span>
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void handleCopy(item)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy review
                    </>
                  )}
                </button>

                {tab === "pending" ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleTogglePosted(item, true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {busyId === item.id ? "Saving..." : "Mark as posted"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleTogglePosted(item, false)}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo posted
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
