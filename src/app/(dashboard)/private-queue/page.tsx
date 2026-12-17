"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Inbox,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Save,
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
} from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import type { FeedbackWithDetails } from "@/lib/types";
import { cn, copyToClipboard, formatShortDate } from "@/lib/utils";

export default function PrivateQueuePage() {
  const { session, refreshCounts } = useApp();
  const { toast } = useToast();

  const [tab, setTab] = useState<"pending" | "sent">("pending");
  const [items, setItems] = useState<FeedbackWithDetails[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (session.role === "front_desk") return;
    let active = true;
    reputationService
      .getFeedbackList(session, {
        route: "private_queue",
        sortBy: "submittedAt",
        sortDir: "desc",
      })
      .then((data) => {
        if (!active) return;
        setItems(data);
        const nextDrafts: Record<string, string> = {};
        for (const item of data) {
          nextDrafts[item.id] = item.draftReply ?? "";
        }
        setDrafts(nextDrafts);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          variant: "error",
          title: "Could not load Private Queue",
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

  const pending = items.filter((i) => i.status !== "sent");
  const sent = items.filter((i) => i.status === "sent");
  const visible = tab === "pending" ? pending : sent;

  const handleCopy = async (item: FeedbackWithDetails) => {
    const text = (drafts[item.id] ?? item.draftReply ?? "").trim();
    if (!text) {
      toast({ variant: "error", title: "Draft reply is empty" });
      return;
    }
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(item.id);
      toast({
        title: "Reply copied to clipboard",
        description: `Send manually to ${item.customerName} via email or WhatsApp.`,
      });
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
    }
  };

  const handleSaveDraft = async (item: FeedbackWithDetails) => {
    setSavingId(item.id);
    try {
      const text = drafts[item.id] ?? "";
      const updated = await reputationService.saveDraftReply(session, item.id, text);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      toast({ title: "Draft saved" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not save draft",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleMarkSent = async (item: FeedbackWithDetails, nextSent: boolean) => {
    setBusyId(item.id);
    try {
      const text = drafts[item.id] ?? item.draftReply ?? "";
      const updated = await reputationService.markPrivateReplySent(
        session,
        item.id,
        nextSent,
        text
      );
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      await refreshCounts();
      toast({
        title: nextSent ? "Marked as sent" : "Moved back to pending",
        description: `${item.customerName}'s reply status has been saved.`,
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
      {/* Safety notice + tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "pending"
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Pending
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "pending"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {pending.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("sent")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === "sent"
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            Sent
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "sent"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {sent.length}
            </span>
          </button>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span>Manual send only — this app never emails or messages customers on its own.</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={tab === "pending" ? CheckCircle2 : Inbox}
          tone={tab === "pending" ? "positive" : "neutral"}
          title={
            tab === "pending"
              ? "Private queue is all caught up"
              : "No sent replies yet"
          }
          description={
            tab === "pending"
              ? "Every mild complaint has been answered. New first-time complaints will land here alongside an AI draft reply."
              : "Once you edit, copy, and mark a reply as sent, it will appear here for reference."
          }
        />
      ) : (
        <div className="space-y-4">
          {visible.map((item) => {
            const draftValue = drafts[item.id] ?? "";
            const isDirty = draftValue !== (item.draftReply ?? "");
            return (
              <article
                key={item.id}
                className={cn(
                  "overflow-hidden rounded-2xl border bg-white shadow-2xs dark:bg-slate-900",
                  item.isDemoCase
                    ? "border-indigo-200 ring-1 ring-indigo-100 dark:border-indigo-800/80 dark:ring-indigo-950/60"
                    : "border-slate-200/90 dark:border-slate-800"
                )}
              >
                <div className="grid divide-y divide-slate-100 lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-slate-800">
                  {/* Left: Customer complaint */}
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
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
                      <div className="flex items-center gap-1.5">
                        <SentimentBadge score={item.sentimentScore} />
                        <SeverityBadge severity={item.severity} />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <PlateBadge plateNumber={item.plateNumber} size="xs" />
                      <ReasonBadge reason={item.reason} />
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Wrench className="h-3 w-3" />
                        {item.serviceDone}
                      </span>
                    </div>

                    <blockquote className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/35 p-4 text-[14px] leading-relaxed text-slate-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-slate-100">
                      “{item.message}”
                    </blockquote>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {item.customerPhone}
                      </span>
                      {item.customerEmail && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {item.customerEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Editable AI draft reply */}
                  <div className="flex flex-col bg-slate-50/50 p-5 sm:p-6 dark:bg-slate-950/30">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor={`draft-${item.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                        AI Draft Reply (editable)
                      </label>
                      {isDirty && (
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          Unsaved edits
                        </span>
                      )}
                    </div>

                    <textarea
                      id={`draft-${item.id}`}
                      rows={6}
                      value={draftValue}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Write or refine your empathetic response here..."
                      className="min-h-[156px] flex-1 resize-y rounded-xl border border-slate-200 bg-white p-3.5 text-[13.5px] leading-relaxed text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:ring-blue-950"
                    />

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {isDirty && (
                        <button
                          type="button"
                          disabled={savingId === item.id}
                          onClick={() => void handleSaveDraft(item)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {savingId === item.id ? "Saving..." : "Save draft"}
                        </button>
                      )}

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
                            Copy reply
                          </>
                        )}
                      </button>

                      {tab === "pending" ? (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleMarkSent(item, true)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {busyId === item.id ? "Saving..." : "Mark as sent"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleMarkSent(item, false)}
                          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Move to pending
                        </button>
                      )}
                    </div>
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
