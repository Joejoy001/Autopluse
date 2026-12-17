import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Mail,
  MessageSquareText,
  Repeat2,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  REASON_LABELS,
  ROUTE_LABELS,
  STATUS_LABELS,
  TRIGGER_LABELS,
  type AlertTrigger,
  type ComplaintReason,
  type FeedbackChannel,
  type FeedbackRoute,
  type FeedbackStatus,
} from "@/lib/types";
import { cn, formatSentiment } from "@/lib/utils";

export function RouteBadge({ route, className }: { route: FeedbackRoute; className?: string }) {
  const styles: Record<FeedbackRoute, string> = {
    ready_to_post:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30",
    private_queue:
      "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-500/30",
    manager_alert:
      "bg-rose-600 text-white ring-rose-700/30 dark:bg-rose-600 dark:text-white dark:ring-rose-400/30 font-semibold",
    needs_human_review:
      "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-500/30",
    waiting_for_score:
      "bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40",
  };

  const dotColors: Record<FeedbackRoute, string> = {
    ready_to_post: "bg-emerald-500",
    private_queue: "bg-amber-500",
    manager_alert: "bg-white",
    needs_human_review: "bg-violet-500",
    waiting_for_score: "bg-slate-400",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        styles[route],
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColors[route])} />
      {ROUTE_LABELS[route]}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: FeedbackStatus; className?: string }) {
  const styles: Record<FeedbackStatus, string> = {
    waiting_for_score:
      "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    pending:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
    posted:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    sent:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    acted_on:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    reviewed:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  };

  const Icon =
    status === "posted" || status === "sent" || status === "acted_on"
      ? CheckCircle2
      : status === "waiting_for_score"
      ? Clock
      : null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium",
        styles[status],
        className
      )}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" />}
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ReasonBadge({
  reason,
  className,
}: {
  reason: ComplaintReason | null;
  className?: string;
}) {
  if (!reason) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">—</span>;
  }

  const isBotched = reason === "botched_job";
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
        isBotched
          ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
          : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300",
        className
      )}
    >
      {REASON_LABELS[reason]}
    </span>
  );
}

export function SentimentBadge({
  score,
  waiting = false,
  className,
}: {
  score: number | null;
  waiting?: boolean;
  className?: string;
}) {
  if (score === null || waiting) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400",
          className
        )}
      >
        <Clock className="h-3 w-3" />
        Waiting for score
      </span>
    );
  }

  const tone =
    score >= 40
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
      : score >= 0
      ? "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300"
      : score >= -40
      ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
      : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300";

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
        tone,
        className
      )}
    >
      {formatSentiment(score)}
    </span>
  );
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: number | null;
  className?: string;
}) {
  if (severity === null) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">—</span>;
  }

  const tone =
    severity >= 4
      ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300"
      : severity === 3
      ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300"
      : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-xs font-medium tabular-nums",
        tone,
        className
      )}
    >
      {severity}/5
    </span>
  );
}

export function TriggerBadge({ trigger, className }: { trigger: AlertTrigger; className?: string }) {
  const Icon =
    trigger === "repeat_complaint"
      ? Repeat2
      : trigger === "botched_job"
      ? Wrench
      : AlertTriangle;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-300/80 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:border-rose-700/80 dark:bg-rose-950/70 dark:text-rose-200",
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400" />
      {TRIGGER_LABELS[trigger] ?? trigger}
    </span>
  );
}

export function DemoCaseBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/60 dark:text-indigo-300",
        className
      )}
    >
      <Sparkles className="h-3 w-3 shrink-0" />
      {label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: FeedbackChannel }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
      {channel === "email" ? (
        <Mail className="h-3 w-3 shrink-0" />
      ) : (
        <MessageSquareText className="h-3 w-3 shrink-0" />
      )}
      {channel === "email" ? "Email" : "Form"}
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: number | null }) {
  if (confidence === null) return null;
  const low = confidence < 65;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 font-mono text-xs font-medium tabular-nums",
        low
          ? "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      )}
    >
      {low && <HelpCircle className="h-3 w-3" />}
      {confidence}% conf.
    </span>
  );
}

export function PlateBadge({
  plateNumber,
  size = "sm",
  className,
}: {
  plateNumber: string | null | undefined;
  size?: "xs" | "sm";
  className?: string;
}) {
  const plate = plateNumber?.trim();
  if (!plate) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border border-slate-300/90 bg-slate-50 font-mono font-bold tracking-wider text-slate-800 shadow-2xs dark:border-slate-600/80 dark:bg-slate-800/90 dark:text-slate-100",
        "border-l-[3px] border-l-blue-700 dark:border-l-blue-400",
        size === "xs" ? "px-1.5 py-0.5 text-[10.5px]" : "px-2 py-0.5 text-[11.5px]",
        className
      )}
      title={`Plate number: ${plate}`}
    >
      {plate}
    </span>
  );
}
