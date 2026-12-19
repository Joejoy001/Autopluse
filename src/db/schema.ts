import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Airtable-mapped relational schema for Reputation & Feedback Intelligence Engine.
 * Each table maps cleanly 1-to-1 to an Airtable base table:
 *   Branches, Customers, Jobs, Feedback, Alerts
 */

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("front_desk"),
    branchId: text("branch_id").references(() => branches.id, {
      onDelete: "set null",
    }),
    disabled: boolean("disabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const branches = pgTable(
  "branches",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    address: text("address").notNull(),
    phone: text("phone").notNull(),
    managerName: text("manager_name").notNull(),
    airtableRecordId: text("airtable_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("branches_slug_idx").on(table.slug)]
);

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    phoneNormalized: text("phone_normalized").notNull(),
    email: text("email"),
    homeBranchId: text("home_branch_id").references(() => branches.id, {
      onDelete: "set null",
    }),
    airtableRecordId: text("airtable_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("customers_phone_norm_idx").on(table.phoneNormalized)]
);

export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    branchId: text("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    /** Vehicle registration / plate number, e.g. KJA-482-EP */
    plateNumber: text("plate_number").notNull().default(""),
    /** Service / work requested at check-in (and completed upon finish) */
    serviceDone: text("service_done").notNull(),
    /** 'in_progress' | 'completed' */
    jobStatus: text("job_status").notNull().default("in_progress"),
    checkedInBy: text("checked_in_by").notNull().default("Front Desk"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull().defaultNow(),
    completedBy: text("completed_by"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    feedbackToken: text("feedback_token").notNull(),
    /** 'pending' | 'sent' (applies once jobStatus === 'completed') */
    feedbackRequestStatus: text("feedback_request_status").notNull().default("pending"),
    feedbackRequestSentAt: timestamp("feedback_request_sent_at", { withTimezone: true }),
    airtableRecordId: text("airtable_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("jobs_feedback_token_idx").on(table.feedbackToken),
    index("jobs_branch_idx").on(table.branchId),
    index("jobs_status_idx").on(table.jobStatus),
    index("jobs_plate_number_idx").on(table.plateNumber),
    index("jobs_completed_at_idx").on(table.completedAt),
  ]
);

export const feedback = pgTable(
  "feedback",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    branchId: text("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    /** 'form' | 'email' */
    channel: text("channel").notNull().default("form"),
    message: text("message").notNull(),
    /** -100 to +100, null while waiting for AI scoring in n8n */
    sentimentScore: integer("sentiment_score"),
    /** 1 to 5, null while waiting for AI scoring */
    severity: integer("severity"),
    /** 0 to 100 AI confidence, null while waiting for AI scoring */
    confidence: integer("confidence"),
    /** 'delay' | 'botched_job' | 'staff_attitude' | 'price' | 'customer_service' | null */
    reason: text("reason"),
    /** 'waiting_for_score' | 'ready_to_post' | 'private_queue' | 'manager_alert' | 'needs_human_review' */
    route: text("route").notNull().default("waiting_for_score"),
    /** 'waiting_for_score' | 'pending' | 'posted' | 'sent' | 'acted_on' | 'reviewed' */
    status: text("status").notNull().default("waiting_for_score"),
    draftReply: text("draft_reply"),
    aiNotes: text("ai_notes"),
    isDemoCase: boolean("is_demo_case").notNull().default(false),
    demoLabel: text("demo_label"),
    airtableRecordId: text("airtable_record_id"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("feedback_job_id_idx").on(table.jobId),
    index("feedback_branch_idx").on(table.branchId),
    index("feedback_route_idx").on(table.route),
    index("feedback_customer_idx").on(table.customerId),
    index("feedback_submitted_at_idx").on(table.submittedAt),
  ]
);

export const alerts = pgTable(
  "alerts",
  {
    id: text("id").primaryKey(),
    feedbackId: text("feedback_id")
      .notNull()
      .references(() => feedback.id, { onDelete: "cascade" }),
    branchId: text("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    /** Array of: 'high_severity' | 'botched_job' | 'repeat_complaint' */
    triggers: jsonb("triggers").$type<string[]>().notNull().default([]),
    /** 'open' | 'resolved' */
    status: text("status").notNull().default("open"),
    resolutionNote: text("resolution_note"),
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    airtableRecordId: text("airtable_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("alerts_feedback_id_idx").on(table.feedbackId),
    index("alerts_branch_idx").on(table.branchId),
    index("alerts_status_idx").on(table.status),
  ]
);

export type BranchRow = typeof branches.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type JobRow = typeof jobs.$inferSelect;
export type FeedbackRow = typeof feedback.$inferSelect;
export type AlertRow = typeof alerts.$inferSelect;
