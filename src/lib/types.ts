export type UserRole = "head_office" | "branch_manager" | "front_desk";

export type BranchSlug = "ikeja" | "lekki" | "surulere";

export type FeedbackChannel = "form" | "email";

export type ComplaintReason =
  | "delay"
  | "botched_job"
  | "staff_attitude"
  | "price"
  | "customer_service";

export type FeedbackRoute =
  | "waiting_for_score"
  | "ready_to_post"
  | "private_queue"
  | "manager_alert"
  | "needs_human_review";

export type FeedbackStatus =
  | "waiting_for_score"
  | "pending"
  | "posted"
  | "sent"
  | "acted_on"
  | "reviewed";

export type JobStatus = "in_progress" | "completed";

export type FeedbackRequestStatus = "pending" | "sent";

export type AlertTrigger = "high_severity" | "botched_job" | "repeat_complaint";

export type AlertStatus = "open" | "resolved";

export interface SessionContext {
  role: UserRole;
  /** 'all' is only valid when role === 'head_office' */
  branchId: string;
}

export interface BranchDTO {
  id: string;
  slug: string;
  name: string;
  address: string;
  phone: string;
  managerName: string;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  homeBranchId: string | null;
}

export interface JobWithDetails {
  id: string;
  branchId: string;
  branchName: string;
  branchSlug: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  plateNumber: string;
  serviceDone: string;
  jobStatus: JobStatus;
  checkedInBy: string;
  checkedInAt: string;
  completedBy: string | null;
  completedAt: string | null;
  /** Exposed only once jobStatus === 'completed' */
  feedbackToken: string | null;
  feedbackRequestStatus: FeedbackRequestStatus;
  feedbackRequestSentAt: string | null;
  hasSubmittedFeedback: boolean;
}

export interface FeedbackWithDetails {
  id: string;
  jobId: string;
  branchId: string;
  branchName: string;
  branchSlug: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  plateNumber: string;
  serviceDone: string;
  jobCompletedAt: string;
  channel: FeedbackChannel;
  message: string;
  sentimentScore: number | null;
  severity: number | null;
  confidence: number | null;
  reason: ComplaintReason | null;
  route: FeedbackRoute;
  status: FeedbackStatus;
  draftReply: string | null;
  aiNotes: string | null;
  isDemoCase: boolean;
  demoLabel: string | null;
  submittedAt: string;
  updatedAt: string;
  priorNegativeCount: number;
  alertId: string | null;
  alertStatus: AlertStatus | null;
  alertTriggers: AlertTrigger[];
}

export interface PriorComplaintSummary {
  id: string;
  submittedAt: string;
  branchName: string;
  plateNumber: string;
  serviceDone: string;
  message: string;
  sentimentScore: number | null;
  severity: number | null;
  reason: ComplaintReason | null;
  route: FeedbackRoute;
  status: FeedbackStatus;
}

export interface AlertWithDetails {
  id: string;
  feedbackId: string;
  branchId: string;
  branchName: string;
  branchSlug: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  plateNumber: string;
  serviceDone: string;
  channel: FeedbackChannel;
  message: string;
  sentimentScore: number | null;
  severity: number | null;
  confidence: number | null;
  reason: ComplaintReason | null;
  draftReply: string | null;
  feedbackStatus: FeedbackStatus;
  isDemoCase: boolean;
  demoLabel: string | null;
  submittedAt: string;
  triggers: AlertTrigger[];
  status: AlertStatus;
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  priorComplaints: PriorComplaintSummary[];
}

export interface PublicFeedbackJob {
  token: string;
  branchName: string;
  branchAddress: string;
  customerFirstName: string;
  plateNumber: string;
  serviceDone: string;
  completedAt: string;
  alreadySubmitted: boolean;
}

export interface NavCounts {
  openAlerts: number;
  readyToPost: number;
  privateQueue: number;
  needsHumanReview: number;
  waitingForScore: number;
  totalFeedback: number;
  activeJobs: number;
}

export interface OverviewData {
  rangeDays: number;
  kpis: {
    totalFeedback: number;
    totalFeedbackDeltaPct: number | null;
    averageSentiment: number | null;
    averageSentimentDelta: number | null;
    openAlerts: number;
    openAlertsDelta: number;
    routeCounts: {
      ready_to_post: number;
      private_queue: number;
      manager_alert: number;
      needs_human_review: number;
      waiting_for_score: number;
    };
    pendingCounts: {
      ready_to_post: number;
      private_queue: number;
      manager_alert: number;
      needs_human_review: number;
    };
  };
  sentimentOverTime: Array<{
    date: string;
    label: string;
    avgSentiment: number;
    count: number;
  }>;
  complaintReasons: Array<{
    reason: ComplaintReason;
    label: string;
    count: number;
  }>;
  branchComparison: Array<{
    branchId: string;
    branchName: string;
    avgSentiment: number;
    totalFeedback: number;
    openAlerts: number;
    readyToPost: number;
  }>;
  recentOpenAlerts: AlertWithDetails[];
  demoCases: Array<{
    id: string;
    label: string;
    customerName: string;
    branchName: string;
    route: FeedbackRoute;
    summary: string;
    href: string;
  }>;
}

export interface FeedbackFilterParams {
  branchId?: string;
  search?: string;
  route?: string;
  reason?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  days?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  demoOnly?: boolean;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  head_office: "Head Office",
  branch_manager: "Branch Manager",
  front_desk: "Front Desk",
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  head_office: "All branches & comparisons",
  branch_manager: "Single branch dashboard",
  front_desk: "Check in & complete jobs",
};

export const REASON_LABELS: Record<ComplaintReason, string> = {
  delay: "Delay",
  botched_job: "Botched Job",
  staff_attitude: "Staff Attitude",
  price: "Price",
  customer_service: "Customer Service",
};

export const ALL_REASONS: ComplaintReason[] = [
  "delay",
  "botched_job",
  "staff_attitude",
  "price",
  "customer_service",
];

export const ROUTE_LABELS: Record<FeedbackRoute, string> = {
  waiting_for_score: "Waiting for score",
  ready_to_post: "Ready to Post",
  private_queue: "Private Queue",
  manager_alert: "Manager Alert",
  needs_human_review: "Needs Human Review",
};

export const STATUS_LABELS: Record<FeedbackStatus, string> = {
  waiting_for_score: "Waiting for score",
  pending: "Pending",
  posted: "Posted",
  sent: "Reply sent",
  acted_on: "Acted on",
  reviewed: "Routed",
};

export const TRIGGER_LABELS: Record<AlertTrigger, string> = {
  high_severity: "High severity (4–5)",
  botched_job: "Botched job",
  repeat_complaint: "Repeat complaint",
};

export const COMMON_SERVICES: string[] = [
  "Full Synthetic Oil Change",
  "Brake Pad Replacement & Wheel Balancing",
  "AC Compressor Repair & Gas Refill",
  "Engine Diagnostics & Tune-Up",
  "Wheel Alignment & Tire Rotation",
  "Full Interior & Exterior Detailing",
  "Suspension & Shock Absorber Replacement",
  "Battery Replacement & Electrical Check",
  "Transmission Fluid Flush",
  "Radiator Flush & Cooling System Service",
  "Pre-Purchase / Roadworthiness Inspection",
];

export const LOW_CONFIDENCE_THRESHOLD = 65;

/**
 * Deterministic routing helper used ONLY by the future n8n AI-scoring webhook
 * once the external LLM returns structured scores. Never inspects message keywords!
 */
export function resolveRouteFromAiScore(input: {
  sentimentScore: number;
  severity: number;
  confidence: number;
  reason: ComplaintReason | null;
  hasPriorNegative: boolean;
}): { route: FeedbackRoute; triggers: AlertTrigger[] } {
  if (input.confidence < LOW_CONFIDENCE_THRESHOLD) {
    return { route: "needs_human_review", triggers: [] };
  }

  const triggers: AlertTrigger[] = [];
  if (input.severity >= 4) {
    triggers.push("high_severity");
  }
  if (input.reason === "botched_job") {
    triggers.push("botched_job");
  }
  const isNegative = input.sentimentScore < 0;
  if (isNegative && input.hasPriorNegative) {
    triggers.push("repeat_complaint");
  }

  if (triggers.length > 0) {
    return { route: "manager_alert", triggers };
  }

  if (isNegative) {
    return { route: "private_queue", triggers: [] };
  }

  return { route: "ready_to_post", triggers: [] };
}
