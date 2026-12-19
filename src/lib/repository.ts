import crypto from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import { alerts, branches, customers, feedback, jobs } from "@/db/schema";
import { seedDatabase } from "@/db/seed-data";
import type { ResolvedScope } from "./access";
import {
  ALL_REASONS,
  REASON_LABELS,
  resolveRouteFromAiScore,
  type AlertStatus,
  type AlertTrigger,
  type AlertWithDetails,
  type BranchDTO,
  type ComplaintReason,
  type FeedbackChannel,
  type FeedbackFilterParams,
  type FeedbackRequestStatus,
  type FeedbackRoute,
  type FeedbackStatus,
  type FeedbackWithDetails,
  type JobStatus,
  type JobWithDetails,
  type NavCounts,
  type OverviewData,
  type PriorComplaintSummary,
  type PublicFeedbackJob,
} from "./types";
import {
  getRouteHref,
  normalizePhone,
  normalizePlateNumber,
  plateSearchKey,
} from "./utils";
import { notifyFeedbackReceived, notifyJobCompleted } from "./notify";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedDatabase()
      .then(() => undefined)
      .catch((err) => {
        seedPromise = null;
        throw err;
      });
  }
  return seedPromise;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function makeFeedbackToken(branchSlug: string): string {
  return `${branchSlug}-${crypto.randomBytes(6).toString("hex")}`;
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "there";
}

function formatAxisLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

export async function listBranches(): Promise<BranchDTO[]> {
  await ensureSeeded();
  const rows = await db.select().from(branches).orderBy(asc(branches.name));
  return rows.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    address: b.address,
    phone: b.phone,
    managerName: b.managerName,
    createdAt: b.createdAt.toISOString(),
  }));
}

function mapJobRow(r: {
  job: typeof jobs.$inferSelect;
  branch: typeof branches.$inferSelect;
  customer: typeof customers.$inferSelect;
  fbId: string | null;
}): JobWithDetails {
  const isCompleted = r.job.jobStatus === "completed";
  return {
    id: r.job.id,
    branchId: r.branch.id,
    branchName: r.branch.name,
    branchSlug: r.branch.slug,
    customerId: r.customer.id,
    customerName: r.customer.name,
    customerPhone: r.customer.phone,
    customerEmail: r.customer.email,
    plateNumber: r.job.plateNumber,
    serviceDone: r.job.serviceDone,
    jobStatus: (isCompleted ? "completed" : "in_progress") as JobStatus,
    checkedInBy: r.job.checkedInBy,
    checkedInAt: r.job.checkedInAt.toISOString(),
    completedBy: r.job.completedBy,
    completedAt: r.job.completedAt ? r.job.completedAt.toISOString() : null,
    // Only expose the customer feedback token once the job is marked complete.
    feedbackToken: isCompleted ? r.job.feedbackToken : null,
    feedbackRequestStatus: r.job.feedbackRequestStatus as FeedbackRequestStatus,
    feedbackRequestSentAt: r.job.feedbackRequestSentAt
      ? r.job.feedbackRequestSentAt.toISOString()
      : null,
    hasSubmittedFeedback: Boolean(r.fbId),
  };
}

export async function getNavCounts(scope: ResolvedScope): Promise<NavCounts> {
  await ensureSeeded();

  const activeJobsWhere = scope.branchId
    ? and(eq(jobs.branchId, scope.branchId), eq(jobs.jobStatus, "in_progress"))
    : eq(jobs.jobStatus, "in_progress");

  const activeJobRows = await db
    .select({ id: jobs.id })
    .from(jobs)
    .where(activeJobsWhere);

  const activeJobs = activeJobRows.length;

  // Front desk can see their branch's active jobs count, never feedback/alert counts.
  if (scope.role === "front_desk") {
    return {
      openAlerts: 0,
      readyToPost: 0,
      privateQueue: 0,
      needsHumanReview: 0,
      waitingForScore: 0,
      totalFeedback: 0,
      activeJobs,
    };
  }

  const fbWhere = scope.branchId ? eq(feedback.branchId, scope.branchId) : undefined;
  const alWhere = scope.branchId ? eq(alerts.branchId, scope.branchId) : undefined;

  const [fbRows, alRows] = await Promise.all([
    db
      .select({ route: feedback.route, status: feedback.status })
      .from(feedback)
      .where(fbWhere),
    db.select({ status: alerts.status }).from(alerts).where(alWhere),
  ]);

  let readyToPost = 0;
  let privateQueue = 0;
  let needsHumanReview = 0;
  let waitingForScore = 0;

  for (const row of fbRows) {
    if (row.route === "ready_to_post" && row.status === "pending") readyToPost++;
    if (row.route === "private_queue" && row.status === "pending") privateQueue++;
    if (row.route === "needs_human_review" && row.status === "pending") needsHumanReview++;
    if (row.route === "waiting_for_score") waitingForScore++;
  }

  const openAlerts = alRows.filter((a) => a.status === "open").length;

  return {
    openAlerts,
    readyToPost,
    privateQueue,
    needsHumanReview,
    waitingForScore,
    totalFeedback: fbRows.length,
    activeJobs,
  };
}

export async function listRecentJobs(
  scope: ResolvedScope,
  opts?: {
    search?: string;
    limit?: number;
    jobStatus?: string;
    requestStatus?: string;
  }
): Promise<JobWithDetails[]> {
  await ensureSeeded();
  const limit = Math.min(Math.max(opts?.limit ?? 80, 1), 150);

  const conditions = [];
  if (scope.branchId) {
    conditions.push(eq(jobs.branchId, scope.branchId));
  }
  if (opts?.jobStatus === "in_progress" || opts?.jobStatus === "completed") {
    conditions.push(eq(jobs.jobStatus, opts.jobStatus));
  }
  if (opts?.requestStatus === "pending" || opts?.requestStatus === "sent") {
    conditions.push(eq(jobs.jobStatus, "completed"));
    conditions.push(eq(jobs.feedbackRequestStatus, opts.requestStatus));
  }

  const rows = await db
    .select({
      job: jobs,
      branch: branches,
      customer: customers,
      fbId: feedback.id,
    })
    .from(jobs)
    .innerJoin(branches, eq(jobs.branchId, branches.id))
    .innerJoin(customers, eq(jobs.customerId, customers.id))
    .leftJoin(feedback, eq(feedback.jobId, jobs.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(jobs.checkedInAt))
    .limit(limit * 2);

  const q = opts?.search?.trim().toLowerCase() ?? "";
  const qPlate = plateSearchKey(q);
  const filtered = q
    ? rows.filter(
        (r) =>
          r.customer.name.toLowerCase().includes(q) ||
          r.customer.phone.toLowerCase().includes(q) ||
          r.job.plateNumber.toLowerCase().includes(q) ||
          (qPlate.length > 0 && plateSearchKey(r.job.plateNumber).includes(qPlate)) ||
          r.job.serviceDone.toLowerCase().includes(q) ||
          r.branch.name.toLowerCase().includes(q)
      )
    : rows;

  // Keep in-progress vehicles first (newest checked in first), then completed (newest completed first).
  filtered.sort((a, b) => {
    const aActive = a.job.jobStatus === "in_progress" ? 0 : 1;
    const bActive = b.job.jobStatus === "in_progress" ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    if (aActive === 0) {
      return b.job.checkedInAt.getTime() - a.job.checkedInAt.getTime();
    }
    const aDone = (a.job.completedAt ?? a.job.checkedInAt).getTime();
    const bDone = (b.job.completedAt ?? b.job.checkedInAt).getTime();
    return bDone - aDone;
  });

  // IMPORTANT: Front desk receives NO feedback text, sentiment, severity, or route.
  return filtered.slice(0, limit).map(mapJobRow);
}

/**
 * Records a new job when a customer arrives and checks in their vehicle.
 * The job starts as 'in_progress' and is later marked 'completed' via updateJob().
 */
export async function createJob(
  scope: ResolvedScope,
  input: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string | null;
    plateNumber: string;
    serviceDone: string;
    branchId: string;
    checkedInBy?: string;
  }
): Promise<JobWithDetails> {
  await ensureSeeded();

  const targetBranchId =
    scope.role === "head_office" ? input.branchId : (scope.assignedBranchId ?? input.branchId);

  const [branch] = await db.select().from(branches).where(eq(branches.id, targetBranchId)).limit(1);
  if (!branch) {
    throw new Error("Selected branch does not exist.");
  }

  const normalizedPlate = normalizePlateNumber(input.plateNumber);
  if (normalizedPlate.length < 3) {
    throw new Error("Please enter a valid vehicle plate number.");
  }

  const normalized = normalizePhone(input.customerPhone);
  const existingCustomerRows = await db
    .select()
    .from(customers)
    .where(eq(customers.phoneNormalized, normalized))
    .limit(1);

  let customer = existingCustomerRows[0];
  const cleanEmail = input.customerEmail?.trim() || null;

  if (customer) {
    const [updated] = await db
      .update(customers)
      .set({
        name: input.customerName.trim(),
        phone: input.customerPhone.trim(),
        email: cleanEmail ?? customer.email,
      })
      .where(eq(customers.id, customer.id))
      .returning();
    customer = updated;
  } else {
    const [inserted] = await db
      .insert(customers)
      .values({
        id: makeId("cust"),
        name: input.customerName.trim(),
        phone: input.customerPhone.trim(),
        phoneNormalized: normalized,
        email: cleanEmail,
        homeBranchId: branch.id,
      })
      .returning();
    customer = inserted;
  }

  const now = new Date();
  const [job] = await db
    .insert(jobs)
    .values({
      id: makeId("job"),
      branchId: branch.id,
      customerId: customer.id,
      plateNumber: normalizedPlate,
      serviceDone: input.serviceDone.trim(),
      jobStatus: "in_progress",
      checkedInBy: input.checkedInBy?.trim() || "Front Desk",
      checkedInAt: now,
      completedBy: null,
      completedAt: null,
      feedbackToken: makeFeedbackToken(branch.slug),
      // Stays pending until the job is completed and staff send the link manually.
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      createdAt: now,
    })
    .returning();

  return mapJobRow({ job, branch, customer, fbId: null });
}

export async function updateJob(
  scope: ResolvedScope,
  jobId: string,
  patch: {
    jobStatus?: JobStatus;
    feedbackRequestStatus?: FeedbackRequestStatus;
    plateNumber?: string;
    serviceDone?: string;
    actorLabel?: string;
  }
): Promise<JobWithDetails | null> {
  await ensureSeeded();
  const [existing] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  if (!existing) return null;

  if (scope.role !== "head_office" && existing.branchId !== scope.assignedBranchId) {
    throw new Error("FORBIDDEN");
  }

  const updateFields: Partial<typeof jobs.$inferInsert> = {};
  const now = new Date();
  let effectiveStatus = existing.jobStatus as JobStatus;

  if (patch.plateNumber !== undefined) {
    const normalizedPlate = normalizePlateNumber(patch.plateNumber);
    if (normalizedPlate.length < 3) {
      throw new Error("INVALID_PLATE");
    }
    updateFields.plateNumber = normalizedPlate;
  }

  if (patch.serviceDone !== undefined) {
    const cleanSvc = patch.serviceDone.trim();
    if (cleanSvc.length < 2) {
      throw new Error("INVALID_SERVICE");
    }
    updateFields.serviceDone = cleanSvc;
  }

  if (patch.jobStatus === "completed" && existing.jobStatus !== "completed") {
    updateFields.jobStatus = "completed";
    updateFields.completedAt = now;
    updateFields.completedBy = patch.actorLabel?.trim() || "Front Desk";
    updateFields.feedbackRequestStatus = "pending";
    updateFields.feedbackRequestSentAt = null;
    effectiveStatus = "completed";
  } else if (patch.jobStatus === "in_progress" && existing.jobStatus === "completed") {
    const [existingFb] = await db
      .select({ id: feedback.id })
      .from(feedback)
      .where(eq(feedback.jobId, jobId))
      .limit(1);
    if (existingFb) {
      throw new Error("HAS_FEEDBACK");
    }
    updateFields.jobStatus = "in_progress";
    updateFields.completedAt = null;
    updateFields.completedBy = null;
    updateFields.feedbackRequestStatus = "pending";
    updateFields.feedbackRequestSentAt = null;
    effectiveStatus = "in_progress";
  }

  if (patch.feedbackRequestStatus !== undefined) {
    if (effectiveStatus !== "completed") {
      throw new Error("JOB_NOT_COMPLETED");
    }
    updateFields.feedbackRequestStatus = patch.feedbackRequestStatus;
    updateFields.feedbackRequestSentAt = patch.feedbackRequestStatus === "sent" ? now : null;
  }

  if (Object.keys(updateFields).length > 0) {
    await db.update(jobs).set(updateFields).where(eq(jobs.id, jobId));
  }

  const [joined] = await db
    .select({
      job: jobs,
      branch: branches,
      customer: customers,
      fbId: feedback.id,
    })
    .from(jobs)
    .innerJoin(branches, eq(jobs.branchId, branches.id))
    .innerJoin(customers, eq(jobs.customerId, customers.id))
    .leftJoin(feedback, eq(feedback.jobId, jobs.id))
    .where(eq(jobs.id, jobId))
    .limit(1);

  if (!joined) return null;
  const result = mapJobRow(joined);

  // n8n integration: fire-and-forget when a job is newly marked complete so the
  // feedback-request workflow can email the customer their private link.
  if (patch.jobStatus === "completed" && existing.jobStatus !== "completed") {
    await notifyJobCompleted(result);
  }

  return result;
}

export async function getPublicFeedbackJob(token: string): Promise<PublicFeedbackJob | null> {
  await ensureSeeded();
  const [row] = await db
    .select({
      job: jobs,
      branch: branches,
      customer: customers,
      fbId: feedback.id,
    })
    .from(jobs)
    .innerJoin(branches, eq(jobs.branchId, branches.id))
    .innerJoin(customers, eq(jobs.customerId, customers.id))
    .leftJoin(feedback, eq(feedback.jobId, jobs.id))
    .where(eq(jobs.feedbackToken, token.trim()))
    .limit(1);

  if (!row || row.job.jobStatus !== "completed") return null;

  return {
    token: row.job.feedbackToken,
    branchName: row.branch.name,
    branchAddress: row.branch.address,
    customerFirstName: getFirstName(row.customer.name),
    plateNumber: row.job.plateNumber,
    serviceDone: row.job.serviceDone,
    completedAt: (row.job.completedAt ?? row.job.checkedInAt).toISOString(),
    alreadySubmitted: Boolean(row.fbId),
  };
}

/**
 * Saves a public customer feedback submission WITHOUT scoring or keyword routing.
 * It enters the database with route = 'waiting_for_score' and null AI fields
 * until the external n8n workflow processes it.
 */
export async function submitPublicFeedback(
  token: string,
  message: string,
  channel: "form" | "email" = "form"
): Promise<{ id: string; alreadySubmitted: boolean }> {
  await ensureSeeded();
  const [row] = await db
    .select({
      job: jobs,
      branch: branches,
      customer: customers,
      existingFb: feedback,
    })
    .from(jobs)
    .innerJoin(branches, eq(jobs.branchId, branches.id))
    .innerJoin(customers, eq(jobs.customerId, customers.id))
    .leftJoin(feedback, eq(feedback.jobId, jobs.id))
    .where(eq(jobs.feedbackToken, token.trim()))
    .limit(1);

  if (!row || row.job.jobStatus !== "completed") {
    throw new Error("NOT_FOUND");
  }

  if (row.existingFb) {
    return { id: row.existingFb.id, alreadySubmitted: true };
  }

  const now = new Date();
  const newId = makeId("fb");

  await db.insert(feedback).values({
    id: newId,
    jobId: row.job.id,
    branchId: row.job.branchId,
    customerId: row.job.customerId,
    channel,
    message: message.trim(),
    sentimentScore: null,
    severity: null,
    confidence: null,
    reason: null,
    route: "waiting_for_score",
    status: "waiting_for_score",
    draftReply: null,
    aiNotes: "Awaiting AI scoring webhook from n8n.",
    isDemoCase: false,
    demoLabel: null,
    submittedAt: now,
    updatedAt: now,
  });

  if (row.job.feedbackRequestStatus !== "sent") {
    await db
      .update(jobs)
      .set({ feedbackRequestStatus: "sent", feedbackRequestSentAt: now })
      .where(eq(jobs.id, row.job.id));
  }

  // n8n integration: fire-and-forget so the AI scoring workflow can pick the
  // message up immediately and call back through /api/webhooks/n8n/score.
  await notifyFeedbackReceived({
    feedbackId: newId,
    message: message.trim(),
    job: {
      id: row.job.id,
      plateNumber: row.job.plateNumber,
      serviceDone: row.job.serviceDone,
      completedAt: row.job.completedAt,
      feedbackToken: row.job.feedbackToken,
    },
    customer: {
      name: row.customer.name,
      email: row.customer.email,
      phone: row.customer.phone,
    },
    branch: {
      id: row.branch.id,
      slug: row.branch.slug,
      name: row.branch.name,
    },
  });

  return { id: newId, alreadySubmitted: false };
}

async function computePriorNegativeMap(
  targetCustomerIds: string[]
): Promise<Map<string, Array<{ id: string; submittedAt: Date; sentimentScore: number | null }>>> {
  const map = new Map<
    string,
    Array<{ id: string; submittedAt: Date; sentimentScore: number | null }>
  >();
  if (targetCustomerIds.length === 0) return map;

  const uniqueIds = Array.from(new Set(targetCustomerIds));
  const targetCustomers = await db
    .select({ id: customers.id, phoneNormalized: customers.phoneNormalized })
    .from(customers)
    .where(inArray(customers.id, uniqueIds));

  const phones = Array.from(new Set(targetCustomers.map((c) => c.phoneNormalized)));
  if (phones.length === 0) return map;

  const allMatchingCustomers = await db
    .select({ id: customers.id, phoneNormalized: customers.phoneNormalized })
    .from(customers)
    .where(inArray(customers.phoneNormalized, phones));

  const allCustomerIds = allMatchingCustomers.map((c) => c.id);
  const custToPhone = new Map(allMatchingCustomers.map((c) => [c.id, c.phoneNormalized]));

  const negRows = await db
    .select({
      id: feedback.id,
      customerId: feedback.customerId,
      submittedAt: feedback.submittedAt,
      sentimentScore: feedback.sentimentScore,
      route: feedback.route,
    })
    .from(feedback)
    .where(inArray(feedback.customerId, allCustomerIds));

  for (const r of negRows) {
    const isNeg =
      (r.sentimentScore !== null && r.sentimentScore < 0) ||
      r.route === "private_queue" ||
      r.route === "manager_alert";
    if (!isNeg) continue;
    const phone = custToPhone.get(r.customerId);
    if (!phone) continue;
    const list = map.get(phone) ?? [];
    list.push({ id: r.id, submittedAt: r.submittedAt, sentimentScore: r.sentimentScore });
    map.set(phone, list);
  }

  return map;
}

export async function listFeedback(
  scope: ResolvedScope,
  filters: FeedbackFilterParams = {}
): Promise<FeedbackWithDetails[]> {
  await ensureSeeded();

  const conditions = [];
  if (scope.branchId) {
    conditions.push(eq(feedback.branchId, scope.branchId));
  }
  if (filters.route && filters.route !== "all") {
    conditions.push(eq(feedback.route, filters.route));
  }
  if (filters.reason && filters.reason !== "all") {
    conditions.push(eq(feedback.reason, filters.reason));
  }
  if (filters.status && filters.status !== "all") {
    conditions.push(eq(feedback.status, filters.status));
  }
  if (filters.demoOnly) {
    conditions.push(eq(feedback.isDemoCase, true));
  }

  if (filters.days && filters.days !== "all") {
    const numDays = Number(filters.days);
    if (!Number.isNaN(numDays) && numDays > 0) {
      const from = new Date();
      from.setUTCDate(from.getUTCDate() - numDays);
      conditions.push(gte(feedback.submittedAt, from));
    }
  } else {
    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00.000Z`);
      if (!Number.isNaN(from.getTime())) {
        conditions.push(gte(feedback.submittedAt, from));
      }
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(to.getTime())) {
        conditions.push(lte(feedback.submittedAt, to));
      }
    }
  }

  const rows = await db
    .select({
      fb: feedback,
      branch: branches,
      customer: customers,
      job: jobs,
      alert: alerts,
    })
    .from(feedback)
    .innerJoin(branches, eq(feedback.branchId, branches.id))
    .innerJoin(customers, eq(feedback.customerId, customers.id))
    .innerJoin(jobs, eq(feedback.jobId, jobs.id))
    .leftJoin(alerts, eq(alerts.feedbackId, feedback.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(feedback.submittedAt));

  const q = filters.search?.trim().toLowerCase() ?? "";
  const qPlate = plateSearchKey(q);
  const searched = q
    ? rows.filter(
        (r) =>
          r.customer.name.toLowerCase().includes(q) ||
          r.customer.phone.toLowerCase().includes(q) ||
          (r.customer.email ?? "").toLowerCase().includes(q) ||
          r.job.plateNumber.toLowerCase().includes(q) ||
          (qPlate.length > 0 && plateSearchKey(r.job.plateNumber).includes(qPlate)) ||
          r.fb.message.toLowerCase().includes(q) ||
          r.job.serviceDone.toLowerCase().includes(q) ||
          r.branch.name.toLowerCase().includes(q) ||
          (r.fb.demoLabel ?? "").toLowerCase().includes(q)
      )
    : rows;

  const priorMap = await computePriorNegativeMap(searched.map((r) => r.customer.id));

  const items: FeedbackWithDetails[] = searched.map((r) => {
    const negs = priorMap.get(r.customer.phoneNormalized) ?? [];
    const priorNegativeCount = negs.filter(
      (n) => n.id !== r.fb.id && n.submittedAt.getTime() < r.fb.submittedAt.getTime()
    ).length;

    return {
      id: r.fb.id,
      jobId: r.fb.jobId,
      branchId: r.branch.id,
      branchName: r.branch.name,
      branchSlug: r.branch.slug,
      customerId: r.customer.id,
      customerName: r.customer.name,
      customerPhone: r.customer.phone,
      customerEmail: r.customer.email,
      plateNumber: r.job.plateNumber,
      serviceDone: r.job.serviceDone,
      jobCompletedAt: (r.job.completedAt ?? r.job.checkedInAt).toISOString(),
      channel: r.fb.channel as FeedbackChannel,
      message: r.fb.message,
      sentimentScore: r.fb.sentimentScore,
      severity: r.fb.severity,
      confidence: r.fb.confidence,
      reason: r.fb.reason as ComplaintReason | null,
      route: r.fb.route as FeedbackRoute,
      status: r.fb.status as FeedbackStatus,
      draftReply: r.fb.draftReply,
      aiNotes: r.fb.aiNotes,
      isDemoCase: r.fb.isDemoCase,
      demoLabel: r.fb.demoLabel,
      submittedAt: r.fb.submittedAt.toISOString(),
      updatedAt: r.fb.updatedAt.toISOString(),
      priorNegativeCount,
      alertId: r.alert?.id ?? null,
      alertStatus: (r.alert?.status as AlertStatus) ?? null,
      alertTriggers: (r.alert?.triggers as AlertTrigger[]) ?? [],
    };
  });

  const sortBy = filters.sortBy ?? "submittedAt";
  const dir = filters.sortDir === "asc" ? 1 : -1;

  items.sort((a, b) => {
    switch (sortBy) {
      case "customerName":
        return a.customerName.localeCompare(b.customerName) * dir;
      case "branchName":
        return a.branchName.localeCompare(b.branchName) * dir;
      case "sentimentScore": {
        const av = a.sentimentScore ?? (dir === 1 ? 9999 : -9999);
        const bv = b.sentimentScore ?? (dir === 1 ? 9999 : -9999);
        return (av - bv) * dir;
      }
      case "severity": {
        const av = a.severity ?? (dir === 1 ? 9999 : -9999);
        const bv = b.severity ?? (dir === 1 ? 9999 : -9999);
        return (av - bv) * dir;
      }
      case "route":
        return a.route.localeCompare(b.route) * dir;
      case "status":
        return a.status.localeCompare(b.status) * dir;
      case "reason":
        return (a.reason ?? "zzz").localeCompare(b.reason ?? "zzz") * dir;
      case "submittedAt":
      default:
        return (
          (new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()) * dir
        );
    }
  });

  return items;
}

export async function getFeedbackById(
  scope: ResolvedScope,
  id: string
): Promise<FeedbackWithDetails | null> {
  await ensureSeeded();
  const [row] = await db
    .select({
      fb: feedback,
      branch: branches,
      customer: customers,
      job: jobs,
      alert: alerts,
    })
    .from(feedback)
    .innerJoin(branches, eq(feedback.branchId, branches.id))
    .innerJoin(customers, eq(feedback.customerId, customers.id))
    .innerJoin(jobs, eq(feedback.jobId, jobs.id))
    .leftJoin(alerts, eq(alerts.feedbackId, feedback.id))
    .where(eq(feedback.id, id))
    .limit(1);

  if (!row) return null;
  if (scope.role !== "head_office" && row.fb.branchId !== scope.assignedBranchId) {
    throw new Error("FORBIDDEN");
  }

  const priorMap = await computePriorNegativeMap([row.customer.id]);
  const negs = priorMap.get(row.customer.phoneNormalized) ?? [];
  const priorNegativeCount = negs.filter(
    (n) => n.id !== row.fb.id && n.submittedAt.getTime() < row.fb.submittedAt.getTime()
  ).length;

  return {
    id: row.fb.id,
    jobId: row.fb.jobId,
    branchId: row.branch.id,
    branchName: row.branch.name,
    branchSlug: row.branch.slug,
    customerId: row.customer.id,
    customerName: row.customer.name,
    customerPhone: row.customer.phone,
    customerEmail: row.customer.email,
    plateNumber: row.job.plateNumber,
    serviceDone: row.job.serviceDone,
    jobCompletedAt: (row.job.completedAt ?? row.job.checkedInAt).toISOString(),
    channel: row.fb.channel as FeedbackChannel,
    message: row.fb.message,
    sentimentScore: row.fb.sentimentScore,
    severity: row.fb.severity,
    confidence: row.fb.confidence,
    reason: row.fb.reason as ComplaintReason | null,
    route: row.fb.route as FeedbackRoute,
    status: row.fb.status as FeedbackStatus,
    draftReply: row.fb.draftReply,
    aiNotes: row.fb.aiNotes,
    isDemoCase: row.fb.isDemoCase,
    demoLabel: row.fb.demoLabel,
    submittedAt: row.fb.submittedAt.toISOString(),
    updatedAt: row.fb.updatedAt.toISOString(),
    priorNegativeCount,
    alertId: row.alert?.id ?? null,
    alertStatus: (row.alert?.status as AlertStatus) ?? null,
    alertTriggers: (row.alert?.triggers as AlertTrigger[]) ?? [],
  };
}

export async function updateFeedbackRecord(
  scope: ResolvedScope,
  id: string,
  patch: {
    status?: FeedbackStatus;
    draftReply?: string | null;
    route?: FeedbackRoute;
    reason?: ComplaintReason | null;
    alertTriggers?: AlertTrigger[];
    severity?: number | null;
  }
): Promise<FeedbackWithDetails | null> {
  await ensureSeeded();
  const [existing] = await db.select().from(feedback).where(eq(feedback.id, id)).limit(1);
  if (!existing) return null;

  if (scope.role !== "head_office" && existing.branchId !== scope.assignedBranchId) {
    throw new Error("FORBIDDEN");
  }

  // Enforce rule: negative feedback must never go to Ready to Post
  if (
    patch.route === "ready_to_post" &&
    existing.sentimentScore !== null &&
    existing.sentimentScore < -10
  ) {
    throw new Error("NEGATIVE_CANNOT_POST");
  }

  const updateFields: Partial<typeof feedback.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (patch.status !== undefined) updateFields.status = patch.status;
  if (patch.draftReply !== undefined) updateFields.draftReply = patch.draftReply;
  if (patch.reason !== undefined) updateFields.reason = patch.reason;
  if (patch.severity !== undefined) updateFields.severity = patch.severity;

  if (patch.route !== undefined) {
    updateFields.route = patch.route;
    if (patch.status === undefined) {
      updateFields.status = "pending";
    }
  }

  await db.update(feedback).set(updateFields).where(eq(feedback.id, id));

  if (patch.route === "manager_alert") {
    const triggers: AlertTrigger[] =
      patch.alertTriggers && patch.alertTriggers.length > 0
        ? patch.alertTriggers
        : ["high_severity"];

    const [existingAlert] = await db
      .select()
      .from(alerts)
      .where(eq(alerts.feedbackId, id))
      .limit(1);

    if (existingAlert) {
      await db
        .update(alerts)
        .set({ triggers, status: "open", resolvedAt: null, resolvedBy: null })
        .where(eq(alerts.id, existingAlert.id));
    } else {
      await db.insert(alerts).values({
        id: makeId("al"),
        feedbackId: existing.id,
        branchId: existing.branchId,
        customerId: existing.customerId,
        triggers,
        status: "open",
      });
    }
  }

  return getFeedbackById(scope, id);
}

export async function listAlerts(
  scope: ResolvedScope,
  statusFilter?: AlertStatus | "all"
): Promise<AlertWithDetails[]> {
  await ensureSeeded();

  const conditions = [];
  if (scope.branchId) {
    conditions.push(eq(alerts.branchId, scope.branchId));
  }
  if (statusFilter === "open" || statusFilter === "resolved") {
    conditions.push(eq(alerts.status, statusFilter));
  }

  const rows = await db
    .select({
      alert: alerts,
      fb: feedback,
      branch: branches,
      customer: customers,
      job: jobs,
    })
    .from(alerts)
    .innerJoin(feedback, eq(alerts.feedbackId, feedback.id))
    .innerJoin(branches, eq(alerts.branchId, branches.id))
    .innerJoin(customers, eq(alerts.customerId, customers.id))
    .innerJoin(jobs, eq(feedback.jobId, jobs.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(alerts.createdAt));

  if (rows.length === 0) return [];

  // Load prior negative complaint history for matching phone numbers
  const phones = Array.from(new Set(rows.map((r) => r.customer.phoneNormalized)));
  const samePhoneCustomers = await db
    .select({ id: customers.id, phoneNormalized: customers.phoneNormalized })
    .from(customers)
    .where(inArray(customers.phoneNormalized, phones));

  const custToPhone = new Map(samePhoneCustomers.map((c) => [c.id, c.phoneNormalized]));
  const allCustIds = samePhoneCustomers.map((c) => c.id);

  const historyRows = await db
    .select({
      fb: feedback,
      branch: branches,
      job: jobs,
    })
    .from(feedback)
    .innerJoin(branches, eq(feedback.branchId, branches.id))
    .innerJoin(jobs, eq(feedback.jobId, jobs.id))
    .where(inArray(feedback.customerId, allCustIds))
    .orderBy(desc(feedback.submittedAt));

  const historyByPhone = new Map<string, Array<(typeof historyRows)[number]>>();
  for (const h of historyRows) {
    const isNeg =
      (h.fb.sentimentScore !== null && h.fb.sentimentScore < 0) ||
      h.fb.route === "private_queue" ||
      h.fb.route === "manager_alert";
    if (!isNeg) continue;
    const phone = custToPhone.get(h.fb.customerId);
    if (!phone) continue;
    const list = historyByPhone.get(phone) ?? [];
    list.push(h);
    historyByPhone.set(phone, list);
  }

  return rows.map((r) => {
    const priorComplaints: PriorComplaintSummary[] = (
      historyByPhone.get(r.customer.phoneNormalized) ?? []
    )
      .filter(
        (h) =>
          h.fb.id !== r.fb.id && h.fb.submittedAt.getTime() < r.fb.submittedAt.getTime()
      )
      .map((h) => ({
        id: h.fb.id,
        submittedAt: h.fb.submittedAt.toISOString(),
        branchName: h.branch.name,
        plateNumber: h.job.plateNumber,
        serviceDone: h.job.serviceDone,
        message: h.fb.message,
        sentimentScore: h.fb.sentimentScore,
        severity: h.fb.severity,
        reason: h.fb.reason as ComplaintReason | null,
        route: h.fb.route as FeedbackRoute,
        status: h.fb.status as FeedbackStatus,
      }));

    return {
      id: r.alert.id,
      feedbackId: r.fb.id,
      branchId: r.branch.id,
      branchName: r.branch.name,
      branchSlug: r.branch.slug,
      customerId: r.customer.id,
      customerName: r.customer.name,
      customerPhone: r.customer.phone,
      customerEmail: r.customer.email,
      plateNumber: r.job.plateNumber,
      serviceDone: r.job.serviceDone,
      channel: r.fb.channel as FeedbackChannel,
      message: r.fb.message,
      sentimentScore: r.fb.sentimentScore,
      severity: r.fb.severity,
      confidence: r.fb.confidence,
      reason: r.fb.reason as ComplaintReason | null,
      draftReply: r.fb.draftReply,
      feedbackStatus: r.fb.status as FeedbackStatus,
      isDemoCase: r.fb.isDemoCase,
      demoLabel: r.fb.demoLabel,
      submittedAt: r.fb.submittedAt.toISOString(),
      triggers: (r.alert.triggers as AlertTrigger[]) ?? [],
      status: r.alert.status as AlertStatus,
      resolutionNote: r.alert.resolutionNote,
      resolvedBy: r.alert.resolvedBy,
      resolvedAt: r.alert.resolvedAt ? r.alert.resolvedAt.toISOString() : null,
      createdAt: r.alert.createdAt.toISOString(),
      priorComplaints,
    };
  });
}

export async function updateAlertStatus(
  scope: ResolvedScope,
  alertId: string,
  input: {
    status: AlertStatus;
    resolutionNote?: string | null;
    resolvedBy?: string | null;
    draftReply?: string | null;
  }
): Promise<AlertWithDetails | null> {
  await ensureSeeded();
  const [existing] = await db.select().from(alerts).where(eq(alerts.id, alertId)).limit(1);
  if (!existing) return null;

  if (scope.role !== "head_office" && existing.branchId !== scope.assignedBranchId) {
    throw new Error("FORBIDDEN");
  }

  const now = new Date();
  await db
    .update(alerts)
    .set({
      status: input.status,
      resolutionNote:
        input.status === "resolved"
          ? (input.resolutionNote?.trim() ?? existing.resolutionNote ?? "")
          : null,
      resolvedBy:
        input.status === "resolved"
          ? (input.resolvedBy?.trim() || "Branch Manager")
          : null,
      resolvedAt: input.status === "resolved" ? now : null,
    })
    .where(eq(alerts.id, alertId));

  const fbPatch: Partial<typeof feedback.$inferInsert> = {
    status: input.status === "resolved" ? "acted_on" : "pending",
    updatedAt: now,
  };
  if (input.draftReply !== undefined) {
    fbPatch.draftReply = input.draftReply;
  }
  await db.update(feedback).set(fbPatch).where(eq(feedback.id, existing.feedbackId));

  const all = await listAlerts(scope, "all");
  return all.find((a) => a.id === alertId) ?? null;
}

export async function getOverviewData(
  scope: ResolvedScope,
  rangeDaysRaw = 30
): Promise<OverviewData> {
  await ensureSeeded();
  const rangeDays = [7, 14, 30, 90].includes(rangeDaysRaw) ? rangeDaysRaw : 30;

  const now = new Date();
  const currentStart = new Date(now);
  currentStart.setUTCDate(currentStart.getUTCDate() - rangeDays);
  const prevStart = new Date(currentStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - rangeDays);

  const [allBranches, allFb, allAlerts] = await Promise.all([
    db.select().from(branches).orderBy(asc(branches.name)),
    db
      .select({
        fb: feedback,
        branch: branches,
        customer: customers,
      })
      .from(feedback)
      .innerJoin(branches, eq(feedback.branchId, branches.id))
      .innerJoin(customers, eq(feedback.customerId, customers.id))
      .orderBy(asc(feedback.submittedAt)),
    db.select().from(alerts),
  ]);

  const scopedFb = scope.branchId
    ? allFb.filter((r) => r.fb.branchId === scope.branchId)
    : allFb;
  const scopedAlerts = scope.branchId
    ? allAlerts.filter((a) => a.branchId === scope.branchId)
    : allAlerts;

  const currentFb = scopedFb.filter((r) => r.fb.submittedAt >= currentStart);
  const prevFb = scopedFb.filter(
    (r) => r.fb.submittedAt >= prevStart && r.fb.submittedAt < currentStart
  );

  const totalFeedback = currentFb.length;
  const prevTotal = prevFb.length;
  const totalFeedbackDeltaPct =
    prevTotal >= 5 ? Math.round(((totalFeedback - prevTotal) / prevTotal) * 100) : null;

  const currentScored = currentFb.filter((r) => r.fb.sentimentScore !== null);
  const prevScored = prevFb.filter((r) => r.fb.sentimentScore !== null);

  const averageSentiment =
    currentScored.length > 0
      ? Math.round(
          currentScored.reduce((acc, r) => acc + (r.fb.sentimentScore ?? 0), 0) /
            currentScored.length
        )
      : null;

  const prevAvgSentiment =
    prevScored.length > 0
      ? Math.round(
          prevScored.reduce((acc, r) => acc + (r.fb.sentimentScore ?? 0), 0) /
            prevScored.length
        )
      : null;

  const averageSentimentDelta =
    averageSentiment !== null && prevAvgSentiment !== null
      ? averageSentiment - prevAvgSentiment
      : null;

  const openAlerts = scopedAlerts.filter((a) => a.status === "open").length;
  const recentAlertsCreated = scopedAlerts.filter((a) => a.createdAt >= currentStart).length;
  const prevAlertsCreated = scopedAlerts.filter(
    (a) => a.createdAt >= prevStart && a.createdAt < currentStart
  ).length;
  const openAlertsDelta = recentAlertsCreated - prevAlertsCreated;

  const routeCounts = {
    ready_to_post: 0,
    private_queue: 0,
    manager_alert: 0,
    needs_human_review: 0,
    waiting_for_score: 0,
  };
  const pendingCounts = {
    ready_to_post: 0,
    private_queue: 0,
    manager_alert: 0,
    needs_human_review: 0,
  };

  for (const r of currentFb) {
    const route = r.fb.route as FeedbackRoute;
    if (route in routeCounts) {
      routeCounts[route]++;
    }
  }
  for (const r of scopedFb) {
    if (r.fb.route === "ready_to_post" && r.fb.status === "pending") pendingCounts.ready_to_post++;
    if (r.fb.route === "private_queue" && r.fb.status === "pending") pendingCounts.private_queue++;
    if (r.fb.route === "needs_human_review" && r.fb.status === "pending") {
      pendingCounts.needs_human_review++;
    }
  }
  pendingCounts.manager_alert = openAlerts;

  // Sentiment over time (grouped by day in the selected window)
  const dayBuckets = new Map<string, { sum: number; count: number }>();
  for (const r of currentScored) {
    const key = r.fb.submittedAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key) ?? { sum: 0, count: 0 };
    bucket.sum += r.fb.sentimentScore ?? 0;
    bucket.count += 1;
    dayBuckets.set(key, bucket);
  }
  const sentimentOverTime = Array.from(dayBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, b]) => ({
      date,
      label: formatAxisLabel(date),
      avgSentiment: Math.round(b.sum / b.count),
      count: b.count,
    }));

  // Complaint reasons breakdown
  const reasonMap = new Map<ComplaintReason, number>(ALL_REASONS.map((r) => [r, 0]));
  for (const r of currentFb) {
    if (r.fb.reason && reasonMap.has(r.fb.reason as ComplaintReason)) {
      const key = r.fb.reason as ComplaintReason;
      reasonMap.set(key, (reasonMap.get(key) ?? 0) + 1);
    }
  }
  const complaintReasons = ALL_REASONS.map((reason) => ({
    reason,
    label: REASON_LABELS[reason],
    count: reasonMap.get(reason) ?? 0,
  })).sort((a, b) => b.count - a.count);

  // Branch comparison — Head Office ONLY
  const branchComparison =
    scope.role === "head_office"
      ? allBranches.map((b) => {
          const bFb = allFb.filter(
            (r) => r.fb.branchId === b.id && r.fb.submittedAt >= currentStart
          );
          const bScored = bFb.filter((r) => r.fb.sentimentScore !== null);
          const avg =
            bScored.length > 0
              ? Math.round(
                  bScored.reduce((acc, r) => acc + (r.fb.sentimentScore ?? 0), 0) /
                    bScored.length
                )
              : 0;
          const bOpenAlerts = allAlerts.filter(
            (a) => a.branchId === b.id && a.status === "open"
          ).length;
          const bReady = bFb.filter((r) => r.fb.route === "ready_to_post").length;
          return {
            branchId: b.id,
            branchName: b.name,
            avgSentiment: avg,
            totalFeedback: bFb.length,
            openAlerts: bOpenAlerts,
            readyToPost: bReady,
          };
        })
      : [];

  const recentOpenAlerts = (await listAlerts(scope, "open")).slice(0, 4);

  const demoCases = scopedFb
    .filter((r) => r.fb.isDemoCase && r.fb.demoLabel)
    .sort((a, b) => (a.fb.demoLabel ?? "").localeCompare(b.fb.demoLabel ?? ""))
    .map((r) => ({
      id: r.fb.id,
      label: r.fb.demoLabel!,
      customerName: r.customer.name,
      branchName: r.branch.name,
      route: r.fb.route as FeedbackRoute,
      summary:
        r.fb.id === "fb_demo_1"
          ? "Positive (+91) review in Ready to Post"
          : r.fb.id === "fb_demo_2"
          ? "First-time mild delay (-28, sev 2) in Private Queue"
          : "Repeat customer mild complaint (-22, sev 2) escalated to Manager Alert",
      href: getRouteHref(r.fb.route as FeedbackRoute),
    }));

  return {
    rangeDays,
    kpis: {
      totalFeedback,
      totalFeedbackDeltaPct,
      averageSentiment,
      averageSentimentDelta,
      openAlerts,
      openAlertsDelta,
      routeCounts,
      pendingCounts,
    },
    sentimentOverTime,
    complaintReasons,
    branchComparison,
    recentOpenAlerts,
    demoCases,
  };
}

/**
 * Webhook entry point for n8n once external AI scoring is wired up.
 * Accepts structured numeric AI output (no keyword matching).
 */
export async function applyExternalAiScore(input: {
  feedbackId: string;
  sentimentScore: number;
  severity: number;
  confidence: number;
  reason: ComplaintReason | null;
  draftReply?: string | null;
  aiNotes?: string | null;
}): Promise<{ feedbackId: string; route: FeedbackRoute; triggers: AlertTrigger[] }> {
  await ensureSeeded();
  const [row] = await db
    .select({ fb: feedback, customer: customers })
    .from(feedback)
    .innerJoin(customers, eq(feedback.customerId, customers.id))
    .where(eq(feedback.id, input.feedbackId))
    .limit(1);

  if (!row) {
    throw new Error("NOT_FOUND");
  }

  const samePhoneCustomers = await db
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.phoneNormalized, row.customer.phoneNormalized));

  const priorRows = await db
    .select({ sentimentScore: feedback.sentimentScore, route: feedback.route })
    .from(feedback)
    .where(
      and(
        inArray(
          feedback.customerId,
          samePhoneCustomers.map((c) => c.id)
        ),
        ne(feedback.id, row.fb.id)
      )
    );

  const hasPriorNegative = priorRows.some(
    (p) =>
      (p.sentimentScore !== null && p.sentimentScore < 0) ||
      p.route === "private_queue" ||
      p.route === "manager_alert"
  );

  const { route, triggers } = resolveRouteFromAiScore({
    sentimentScore: input.sentimentScore,
    severity: input.severity,
    confidence: input.confidence,
    reason: input.reason,
    hasPriorNegative,
  });

  await db
    .update(feedback)
    .set({
      sentimentScore: input.sentimentScore,
      severity: input.severity,
      confidence: input.confidence,
      reason: input.reason,
      route,
      status: "pending",
      draftReply: input.draftReply ?? row.fb.draftReply,
      aiNotes: input.aiNotes ?? row.fb.aiNotes,
      updatedAt: new Date(),
    })
    .where(eq(feedback.id, row.fb.id));

  if (route === "manager_alert") {
    await db
      .insert(alerts)
      .values({
        id: makeId("al"),
        feedbackId: row.fb.id,
        branchId: row.fb.branchId,
        customerId: row.fb.customerId,
        triggers,
        status: "open",
      })
      .onConflictDoUpdate({
        target: alerts.feedbackId,
        set: { triggers, status: "open" },
      });
  }

  return { feedbackId: row.fb.id, route, triggers };
}
