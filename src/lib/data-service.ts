/**
 * ============================================================================
 * SINGLE DATA SERVICE LAYER — Reputation & Feedback Intelligence Engine
 * ============================================================================
 *
 * ALL screen data reads and writes go exclusively through this file.
 *
 * Currently backed by local Next.js API routes -> PostgreSQL (Airtable-mapped
 * tables: branches, customers, jobs, feedback, alerts).
 *
 * TO CONNECT n8n WEBHOOKS LATER (WITHOUT CHANGING ANY SCREEN):
 *   1. Set `NEXT_PUBLIC_DATA_PROVIDER=n8n` and `NEXT_PUBLIC_N8N_BASE_URL`
 *      in `.env` (or route each method inside `ENDPOINTS` below to your
 *      corresponding n8n webhook path).
 *   2. Point your n8n AI-scoring workflow output to `POST /api/webhooks/n8n/score`
 *      or write directly into Airtable / PostgreSQL.
 *   3. No React components or pages need to change.
 */

import type {
  AlertStatus,
  AlertTrigger,
  AlertWithDetails,
  BranchDTO,
  ComplaintReason,
  FeedbackFilterParams,
  FeedbackRequestStatus,
  FeedbackRoute,
  FeedbackWithDetails,
  JobStatus,
  JobWithDetails,
  NavCounts,
  OverviewData,
  PublicFeedbackJob,
  SessionContext,
} from "./types";

const DATA_PROVIDER = process.env.NEXT_PUBLIC_DATA_PROVIDER ?? "api";
const N8N_BASE_URL = (process.env.NEXT_PUBLIC_N8N_BASE_URL ?? "").replace(/\/$/, "");

function buildUrl(path: string, query?: Record<string, string | undefined>): string {
  const base = DATA_PROVIDER === "n8n" && N8N_BASE_URL ? `${N8N_BASE_URL}${path}` : path;
  if (!query) return base;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "") {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export class DataServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DataServiceError";
    this.status = status;
  }
}

async function request<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    ctx?: SessionContext;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  // Auth comes from the session cookie (sent automatically same-origin).
  // The branch filter (Head Office) rides along as a query param.
  let finalUrl = url;
  if (options.ctx && options.ctx.branchId && options.ctx.branchId !== "all") {
    const sep = finalUrl.includes("?") ? "&" : "?";
    finalUrl = `${finalUrl}${sep}branchId=${encodeURIComponent(options.ctx.branchId)}`;
  }

  const res = await fetch(finalUrl, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // keep default message
    }
    throw new DataServiceError(message, res.status);
  }

  return (await res.json()) as T;
}

export const reputationService = {
  // --------------------------------------------------------------------------
  // Branches & Navigation Counts
  // --------------------------------------------------------------------------
  async getBranches(): Promise<BranchDTO[]> {
    return request<BranchDTO[]>(buildUrl("/api/branches"));
  },

  async getNavCounts(ctx: SessionContext): Promise<NavCounts> {
    return request<NavCounts>(buildUrl("/api/counts"), { ctx });
  },

  // --------------------------------------------------------------------------
  // Overview Analytics
  // --------------------------------------------------------------------------
  async getOverview(ctx: SessionContext, days = 30): Promise<OverviewData> {
    return request<OverviewData>(
      buildUrl("/api/overview", { days: String(days) }),
      { ctx }
    );
  },

  // --------------------------------------------------------------------------
  // Jobs Desk (Check-In & Completion — Front Desk, Branch Manager, Head Office)
  // --------------------------------------------------------------------------
  async getRecentJobs(
    ctx: SessionContext,
    opts?: {
      search?: string;
      limit?: number;
      jobStatus?: JobStatus | "all";
      requestStatus?: string;
    }
  ): Promise<JobWithDetails[]> {
    return request<JobWithDetails[]>(
      buildUrl("/api/jobs", {
        search: opts?.search,
        limit: opts?.limit ? String(opts.limit) : undefined,
        jobStatus: opts?.jobStatus && opts.jobStatus !== "all" ? opts.jobStatus : undefined,
        requestStatus: opts?.requestStatus,
      }),
      { ctx }
    );
  },

  /** Records a new vehicle job at check-in (starts as in_progress). */
  async createJob(
    ctx: SessionContext,
    payload: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      plateNumber: string;
      serviceDone: string;
      branchId: string;
    }
  ): Promise<JobWithDetails> {
    return request<JobWithDetails>(buildUrl("/api/jobs"), {
      method: "POST",
      ctx,
      body: payload,
    });
  },

  /** Marks an existing in-progress job as completed and reveals its feedback link. */
  async markJobComplete(ctx: SessionContext, jobId: string): Promise<JobWithDetails> {
    return request<JobWithDetails>(buildUrl(`/api/jobs/${encodeURIComponent(jobId)}`), {
      method: "PATCH",
      ctx,
      body: { jobStatus: "completed" },
    });
  },

  /** Updates plate number or service details on a recorded job. */
  async updateJobDetails(
    ctx: SessionContext,
    jobId: string,
    payload: { plateNumber?: string; serviceDone?: string }
  ): Promise<JobWithDetails> {
    return request<JobWithDetails>(buildUrl(`/api/jobs/${encodeURIComponent(jobId)}`), {
      method: "PATCH",
      ctx,
      body: payload,
    });
  },

  async updateJobRequestStatus(
    ctx: SessionContext,
    jobId: string,
    status: FeedbackRequestStatus
  ): Promise<JobWithDetails> {
    return request<JobWithDetails>(buildUrl(`/api/jobs/${encodeURIComponent(jobId)}`), {
      method: "PATCH",
      ctx,
      body: { feedbackRequestStatus: status },
    });
  },

  // --------------------------------------------------------------------------
  // Public Customer Feedback Form (No login required)
  // --------------------------------------------------------------------------
  async getPublicFeedbackJob(token: string): Promise<PublicFeedbackJob> {
    return request<PublicFeedbackJob>(
      buildUrl(`/api/public/feedback/${encodeURIComponent(token)}`)
    );
  },

  async submitPublicFeedback(
    token: string,
    message: string,
    channel?: "form" | "email"
  ): Promise<{ id: string; alreadySubmitted: boolean }> {
    return request<{ id: string; alreadySubmitted: boolean }>(
      buildUrl(`/api/public/feedback/${encodeURIComponent(token)}`),
      {
        method: "POST",
        body: channel ? { message, channel } : { message },
      }
    );
  },

  // --------------------------------------------------------------------------
  // Feedback Tables & Queues
  // --------------------------------------------------------------------------
  async getFeedbackList(
    ctx: SessionContext,
    filters: FeedbackFilterParams = {}
  ): Promise<FeedbackWithDetails[]> {
    return request<FeedbackWithDetails[]>(
      buildUrl("/api/feedback", {
        branchId: filters.branchId,
        search: filters.search,
        route: filters.route,
        reason: filters.reason,
        status: filters.status,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        days: filters.days,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
        demoOnly: filters.demoOnly ? "true" : undefined,
      }),
      { ctx }
    );
  },

  async getFeedbackById(
    ctx: SessionContext,
    id: string
  ): Promise<FeedbackWithDetails> {
    return request<FeedbackWithDetails>(
      buildUrl(`/api/feedback/${encodeURIComponent(id)}`),
      { ctx }
    );
  },

  async markFeedbackPosted(
    ctx: SessionContext,
    id: string,
    posted = true
  ): Promise<FeedbackWithDetails> {
    return request<FeedbackWithDetails>(
      buildUrl(`/api/feedback/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: { status: posted ? "posted" : "pending" },
      }
    );
  },

  async saveDraftReply(
    ctx: SessionContext,
    id: string,
    draftReply: string
  ): Promise<FeedbackWithDetails> {
    return request<FeedbackWithDetails>(
      buildUrl(`/api/feedback/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: { draftReply },
      }
    );
  },

  async markPrivateReplySent(
    ctx: SessionContext,
    id: string,
    sent = true,
    draftReply?: string
  ): Promise<FeedbackWithDetails> {
    return request<FeedbackWithDetails>(
      buildUrl(`/api/feedback/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: {
          status: sent ? "sent" : "pending",
          ...(draftReply !== undefined ? { draftReply } : {}),
        },
      }
    );
  },

  async routeReviewedFeedback(
    ctx: SessionContext,
    id: string,
    payload: {
      route: Extract<FeedbackRoute, "ready_to_post" | "private_queue" | "manager_alert">;
      reason?: ComplaintReason | null;
      alertTriggers?: AlertTrigger[];
    }
  ): Promise<FeedbackWithDetails> {
    return request<FeedbackWithDetails>(
      buildUrl(`/api/feedback/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: {
          route: payload.route,
          reason: payload.reason,
          alertTriggers: payload.alertTriggers,
          status: "pending",
        },
      }
    );
  },

  // --------------------------------------------------------------------------
  // Manager Alerts
  // --------------------------------------------------------------------------
  async getAlerts(
    ctx: SessionContext,
    status: AlertStatus | "all" = "all"
  ): Promise<AlertWithDetails[]> {
    return request<AlertWithDetails[]>(
      buildUrl("/api/alerts", { status }),
      { ctx }
    );
  },

  async resolveAlert(
    ctx: SessionContext,
    id: string,
    payload: {
      resolutionNote: string;
      resolvedBy?: string;
      draftReply?: string;
    }
  ): Promise<AlertWithDetails> {
    return request<AlertWithDetails>(
      buildUrl(`/api/alerts/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: {
          status: "resolved",
          resolutionNote: payload.resolutionNote,
          resolvedBy: payload.resolvedBy,
          draftReply: payload.draftReply,
        },
      }
    );
  },

  async reopenAlert(ctx: SessionContext, id: string): Promise<AlertWithDetails> {
    return request<AlertWithDetails>(
      buildUrl(`/api/alerts/${encodeURIComponent(id)}`),
      {
        method: "PATCH",
        ctx,
        body: { status: "open" },
      }
    );
  },
};
