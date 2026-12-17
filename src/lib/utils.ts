import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { FeedbackRoute } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes Nigerian/international phone numbers so repeat-complaint
 * lookups match '+234 812 778 9034', '08127789034', and '2348127789034'.
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length >= 13) {
    return digits.slice(0, 13);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Formats a vehicle plate number cleanly in uppercase (e.g. 'kja 482 ep' -> 'KJA-482-EP').
 */
export function normalizePlateNumber(plate: string): string {
  const cleaned = plate
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-|-$/g, "");
  // Auto-hyphenate standard Nigerian 8-char plates typed without spaces/hyphens (e.g. KJA482EP)
  if (/^[A-Z]{3}\d{3}[A-Z]{2}$/.test(cleaned)) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return cleaned;
}

/**
 * Strips spaces/hyphens for forgiving plate number searches ('kja482' matches 'KJA-482-EP').
 */
export function plateSearchKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatShortDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatRelativeTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortDate(d);
}

export function formatSentiment(score: number | null): string {
  if (score === null || score === undefined) return "—";
  return score > 0 ? `+${score}` : `${score}`;
}

export function getSentimentTone(score: number | null): string {
  if (score === null) return "text-slate-500 dark:text-slate-400";
  if (score >= 40) return "text-emerald-700 dark:text-emerald-400";
  if (score >= 0) return "text-teal-700 dark:text-teal-400";
  if (score >= -40) return "text-amber-700 dark:text-amber-400";
  return "text-rose-700 dark:text-rose-400";
}

export function getRouteHref(route: FeedbackRoute): string {
  switch (route) {
    case "ready_to_post":
      return "/ready-to-post";
    case "private_queue":
      return "/private-queue";
    case "manager_alert":
      return "/alerts";
    case "needs_human_review":
      return "/review";
    default:
      return "/feedback?route=waiting_for_score";
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
