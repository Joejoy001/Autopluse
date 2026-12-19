import type { JobWithDetails } from "./types";

/**
 * Optional, fire-and-forget notifications to the external n8n automation layer.
 *
 * The app itself never sends email — that is n8n's job. These helpers simply
 * tell n8n *when* something happened so its workflows can react instantly:
 *
 *   - N8N_JOB_COMPLETED_WEBHOOK_URL  → triggered when a job is marked complete
 *                                      (n8n emails the customer their feedback link)
 *   - N8N_FEEDBACK_WEBHOOK_URL       → triggered when a customer submits feedback
 *                                      (n8n runs AI scoring + routing + manager alerts)
 *   - N8N_WEBHOOK_SECRET             → optional shared secret, sent as `x-webhook-secret`
 *   - PUBLIC_BASE_URL                → base URL used to build feedback links in emails
 *
 * If the env vars are unset, nothing is sent and the app behaves exactly as before.
 * Delivery failures are logged and swallowed — they never break the main flow.
 */

interface CustomerBrief {
  name: string;
  email: string | null;
  phone: string;
}

interface BranchBrief {
  id: string;
  slug: string;
  name: string;
}

function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? full;
}

function buildFeedbackUrl(token: string | null): string | null {
  if (!token) return null;
  const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  return `${base}/feedback/${token}`;
}

async function postToN8n(url: string, payload: Record<string, unknown>): Promise<void> {
  const secret = process.env.N8N_WEBHOOK_SECRET;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(secret ? { "x-webhook-secret": secret } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      console.error(`n8n webhook ${url} responded with status ${res.status}`);
    }
  } catch (err) {
    console.error(
      `n8n webhook ${url} failed:`,
      err instanceof Error ? err.message : err
    );
  }
}

/**
 * Called when a job transitions to 'completed'. n8n's feedback-request workflow
 * uses this to email the customer their private feedback link and then PATCH
 * feedbackRequestStatus='sent' back onto the job.
 */
export async function notifyJobCompleted(job: JobWithDetails): Promise<void> {
  const url = process.env.N8N_JOB_COMPLETED_WEBHOOK_URL;
  if (!url) return;

  const customer: CustomerBrief = {
    name: job.customerName,
    email: job.customerEmail,
    phone: job.customerPhone,
  };
  const branch: BranchBrief = {
    id: job.branchId,
    slug: job.branchSlug,
    name: job.branchName,
  };

  await postToN8n(url, {
    event: "job.completed",
    sentAt: new Date().toISOString(),
    job: {
      id: job.id,
      plateNumber: job.plateNumber,
      serviceDone: job.serviceDone,
      completedAt: job.completedAt,
      feedbackToken: job.feedbackToken,
    },
    customer: { ...customer, firstName: firstName(customer.name) },
    branch,
    feedbackUrl: buildFeedbackUrl(job.feedbackToken),
  });
}

/**
 * Called right after a customer submits feedback through their private link.
 * n8n's scoring workflow picks it up, scores it with the LLM, and calls the
 * app's /api/webhooks/n8n/score endpoint with the structured result.
 */
export async function notifyFeedbackReceived(input: {
  feedbackId: string;
  message: string;
  job: {
    id: string;
    plateNumber: string;
    serviceDone: string;
    completedAt: Date | string | null;
    feedbackToken: string;
  };
  customer: CustomerBrief;
  branch: BranchBrief;
}): Promise<void> {
  const url = process.env.N8N_FEEDBACK_WEBHOOK_URL;
  if (!url) return;

  await postToN8n(url, {
    event: "feedback.received",
    sentAt: new Date().toISOString(),
    feedback: {
      id: input.feedbackId,
      message: input.message,
      channel: "form",
    },
    job: {
      id: input.job.id,
      plateNumber: input.job.plateNumber,
      serviceDone: input.job.serviceDone,
      completedAt:
        input.job.completedAt instanceof Date
          ? input.job.completedAt.toISOString()
          : input.job.completedAt,
      feedbackToken: input.job.feedbackToken,
    },
    customer: { ...input.customer, firstName: firstName(input.customer.name) },
    branch: input.branch,
    feedbackUrl: buildFeedbackUrl(input.job.feedbackToken),
  });
}
