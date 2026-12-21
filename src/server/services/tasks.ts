import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { fail, ok, type Result } from "@/lib/result";
import type { commentSchema, taskSchema, TaskStatus } from "@/lib/tasks";
import { db, type Tx } from "@/server/db";
import { auditLogs, memberships, taskComments, tasks, users } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import { assertCan, type TenantContext } from "@/server/tenancy";
import { recordAudit, type AuditAction } from "./audit";

export type Task = typeof tasks.$inferSelect;
type TaskValues = z.output<typeof taskSchema>;

const own = (ctx: TenantContext, id: string) =>
  and(eq(tasks.id, id), eq(tasks.organizationId, ctx.organizationId));

export async function listTasks(ctx: TenantContext) {
  return db
    .select()
    .from(tasks)
    .where(eq(tasks.organizationId, ctx.organizationId))
    .orderBy(
      sql`${tasks.status} = 'done'`,
      desc(tasks.priority),
      sql`${tasks.dueDate} nulls last`,
      asc(tasks.createdAt),
    );
}

export async function getTask(ctx: TenantContext, id: string) {
  const [task] = await db.select().from(tasks).where(own(ctx, id));
  if (!task) return null;
  const [comments, activity] = await Promise.all([
    db
      .select({
        id: taskComments.id,
        body: taskComments.body,
        createdAt: taskComments.createdAt,
        author: users.name,
      })
      .from(taskComments)
      .leftJoin(users, eq(users.id, taskComments.authorId))
      .where(and(eq(taskComments.organizationId, ctx.organizationId), eq(taskComments.taskId, id)))
      .orderBy(asc(taskComments.createdAt)),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        createdAt: auditLogs.createdAt,
        actor: users.name,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .where(and(eq(auditLogs.organizationId, ctx.organizationId), eq(auditLogs.entityId, id)))
      .orderBy(asc(auditLogs.createdAt)),
  ]);
  return { task, comments, activity };
}

/** An assignee must belong to the same organization. */
async function isMember(tx: Tx, ctx: TenantContext, userId: string) {
  const [row] = await tx
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.organizationId, ctx.organizationId), eq(memberships.userId, userId)));
  return Boolean(row);
}

function audit(tx: Tx, ctx: TenantContext, action: AuditAction, id: string, meta: RequestMeta) {
  return recordAudit(tx, {
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action,
    entityType: "task",
    entityId: id,
    meta,
  });
}

export async function createTask(
  ctx: TenantContext,
  values: TaskValues,
  meta: RequestMeta,
): Promise<Result<{ id: string }>> {
  assertCan(ctx, "tasks:write");
  return db.transaction(async (tx) => {
    if (values.assigneeId && !(await isMember(tx, ctx, values.assigneeId))) {
      return fail("invalid", "Choose a member of this organization.");
    }
    const [row] = await tx
      .insert(tasks)
      .values({
        ...values,
        assigneeId: values.assigneeId || null,
        dueDate: values.dueDate || null,
        organizationId: ctx.organizationId,
        createdBy: ctx.userId,
        completedAt: values.status === "done" ? new Date() : null,
      })
      .returning({ id: tasks.id });
    if (!row) throw new Error("Task insert failed");
    await audit(tx, ctx, "task.created", row.id, meta);
    return ok({ id: row.id });
  });
}

export async function updateTask(
  ctx: TenantContext,
  id: string,
  values: Partial<TaskValues>,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "tasks:write");
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(tasks).where(own(ctx, id)).for("update");
    if (!current) return fail("not_found", "Task not found.");
    if (values.assigneeId && !(await isMember(tx, ctx, values.assigneeId))) {
      return fail("invalid", "Choose a member of this organization.");
    }
    const status: TaskStatus = values.status ?? current.status;
    if (current.status === "done" && status !== "done" && current.questionId) {
      const [open] = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.organizationId, ctx.organizationId),
            eq(tasks.questionId, current.questionId),
            sql`${tasks.status} <> 'done'`,
          ),
        );
      if (open) return fail("conflict", "A newer task already covers this.");
    }
    const completing = status === "done" && current.status !== "done";
    const assigneeId =
      values.assigneeId === undefined ? current.assigneeId : values.assigneeId || null;
    const dueDate = values.dueDate === undefined ? current.dueDate : values.dueDate || null;
    // A new date or a new assignee has not been reminded yet.
    const remindAgain = dueDate !== current.dueDate || assigneeId !== current.assigneeId;
    await tx
      .update(tasks)
      .set({
        ...values,
        assigneeId,
        dueDate,
        ...(remindAgain && { lastRemindedOn: null }),
        completedAt: status === "done" ? (current.completedAt ?? new Date()) : null,
      })
      .where(own(ctx, id));
    await audit(tx, ctx, completing ? "task.completed" : "task.updated", id, meta);
    return ok(undefined);
  });
}

export async function deleteTask(
  ctx: TenantContext,
  id: string,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "tasks:write");
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(tasks).where(own(ctx, id)).returning({ id: tasks.id });
    if (!row) return fail("not_found", "Task not found.");
    await audit(tx, ctx, "task.deleted", id, meta);
    return ok(undefined);
  });
}

export async function addComment(
  ctx: TenantContext,
  input: z.output<typeof commentSchema>,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "tasks:write");
  return db.transaction(async (tx) => {
    const [task] = await tx.select({ id: tasks.id }).from(tasks).where(own(ctx, input.taskId));
    if (!task) return fail("not_found", "Task not found.");
    await tx.insert(taskComments).values({
      ...input,
      organizationId: ctx.organizationId,
      authorId: ctx.userId,
    });
    await audit(tx, ctx, "task.commented", task.id, meta);
    return ok(undefined);
  });
}
