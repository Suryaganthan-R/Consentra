import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () =>
  at("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const roleEnum = pgEnum("role", ["owner", "admin", "member", "viewer"]);
export const planEnum = pgEnum("plan", ["free", "starter", "growth"]);

/* Auth tables (Better Auth field names, plural table names). */

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: at("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("accounts_user_idx").on(t.userId),
    uniqueIndex("accounts_provider_idx").on(t.providerId, t.accountId),
  ],
);

export const verifications = pgTable(
  "verification_tokens",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: at("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* Tenancy */

export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  website: text("website"),
  industry: text("industry").notNull(),
  size: text("size").notNull(),
  logoUrl: text("logo_url"),
  brandColor: text("brand_color"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  plan: planEnum("plan").notNull().default("free"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    emailReminders: boolean("email_reminders").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("memberships_org_user_idx").on(t.organizationId, t.userId),
    index("memberships_user_idx").on(t.userId),
  ],
);

export const invitations = pgTable(
  "invitations",
  {
    id: id(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: roleEnum("role").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: at("expires_at").notNull(),
    acceptedAt: at("accepted_at"),
    revokedAt: at("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("invitations_org_idx").on(t.organizationId),
    uniqueIndex("invitations_pending_idx")
      .on(t.organizationId, t.email)
      .where(sql`${t.acceptedAt} is null and ${t.revokedAt} is null`),
  ],
);

/* Audit trail: append-only, and deliberately without foreign keys so it outlives what it records. */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    organizationId: uuid("organization_id"),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_org_time_idx").on(t.organizationId, t.createdAt)],
);

/* Readiness assessment */

export const assessmentStatusEnum = pgEnum("assessment_status", ["in_progress", "completed"]);

const orgId = () =>
  uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" });

export const assessments = pgTable(
  "assessments",
  {
    id: id(),
    organizationId: orgId(),
    contentVersion: text("content_version").notNull(),
    status: assessmentStatusEnum("status").notNull().default("in_progress"),
    score: integer("score"),
    topicScores: jsonb("topic_scores").$type<Record<string, number>>(),
    startedBy: uuid("started_by").references(() => users.id, { onDelete: "set null" }),
    completedAt: at("completed_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("assessments_org_idx").on(t.organizationId, t.createdAt),
    uniqueIndex("assessments_one_open_idx")
      .on(t.organizationId)
      .where(sql`${t.status} = 'in_progress'`),
  ],
);

export const assessmentAnswers = pgTable(
  "assessment_answers",
  {
    id: id(),
    organizationId: orgId(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    questionId: text("question_id").notNull(),
    answer: jsonb("answer").$type<string>().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("assessment_answers_question_idx").on(t.assessmentId, t.questionId)],
);

/* Tasks */

export const taskStatusEnum = pgEnum("task_status", ["todo", "in_progress", "done"]);
export const taskPriorityEnum = pgEnum("task_priority", ["low", "medium", "high"]);

export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    organizationId: orgId(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    sourceRef: text("source_ref"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    status: taskStatusEnum("status").notNull().default("todo"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: date("due_date"),
    /** Id of the assessment question that created this task, if any. */
    questionId: text("question_id"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    lastRemindedOn: date("last_reminded_on"),
    completedAt: at("completed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("tasks_org_idx").on(t.organizationId, t.status),
    index("tasks_due_idx")
      .on(t.dueDate)
      .where(sql`${t.status} <> 'done'`),
    uniqueIndex("tasks_open_question_idx")
      .on(t.organizationId, t.questionId)
      .where(sql`${t.status} <> 'done'`),
  ],
);

export const taskComments = pgTable(
  "task_comments",
  {
    id: id(),
    organizationId: orgId(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("task_comments_task_idx").on(t.taskId, t.createdAt)],
);

/* Pricing shown on the website and, from Phase 3, enforced. */

export const plans = pgTable("plans", {
  id: planEnum("id").primaryKey(),
  name: text("name").notNull(),
  priceMonthlyInr: integer("price_monthly_inr").notNull(),
  userLimit: integer("user_limit").notNull(),
  features: jsonb("features").$type<string[]>().notNull(),
  available: boolean("available").notNull().default(false),
  sortOrder: integer("sort_order").notNull(),
});
