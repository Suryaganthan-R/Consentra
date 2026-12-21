import "server-only";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import {
  answerOptions,
  formatSources,
  gaps,
  isVisible,
  scoreAssessment,
  unanswered,
  type Answers,
} from "@/lib/assessment";
import { fail, ok, type Result } from "@/lib/result";
import { assessmentContent, CURRENT_VERSION } from "@/server/content/assessment";
import { db, type Db, type Tx } from "@/server/db";
import { assessmentAnswers, assessments, tasks } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import { assertCan, type TenantContext } from "@/server/tenancy";
import { recordAudit } from "./audit";

const own = (ctx: TenantContext, id: string) =>
  and(eq(assessments.id, id), eq(assessments.organizationId, ctx.organizationId));

async function loadAnswers(executor: Db | Tx, ctx: TenantContext, assessmentId: string) {
  const rows = await executor
    .select()
    .from(assessmentAnswers)
    .where(
      and(
        eq(assessmentAnswers.organizationId, ctx.organizationId),
        eq(assessmentAnswers.assessmentId, assessmentId),
      ),
    );
  return Object.fromEntries(rows.map((r) => [r.questionId, r.answer])) as Answers;
}

export async function getOpenAssessment(ctx: TenantContext) {
  const [row] = await db
    .select()
    .from(assessments)
    .where(
      and(
        eq(assessments.organizationId, ctx.organizationId),
        eq(assessments.status, "in_progress"),
      ),
    );
  if (!row) return null;
  return { ...row, answers: await loadAnswers(db, ctx, row.id) };
}

export async function getAssessment(ctx: TenantContext, id: string) {
  const [row] = await db.select().from(assessments).where(own(ctx, id));
  if (!row) return null;
  return { ...row, answers: await loadAnswers(db, ctx, row.id) };
}

/** Oldest first. */
export async function listCompletedAssessments(ctx: TenantContext) {
  return db
    .select({
      id: assessments.id,
      score: assessments.score,
      topicScores: assessments.topicScores,
      contentVersion: assessments.contentVersion,
      completedAt: assessments.completedAt,
    })
    .from(assessments)
    .where(
      and(eq(assessments.organizationId, ctx.organizationId), eq(assessments.status, "completed")),
    )
    .orderBy(asc(assessments.completedAt), desc(assessments.createdAt));
}

/** Resumes the open assessment, or starts one pre-filled with the last completed answers. */
export async function startAssessment(ctx: TenantContext, meta: RequestMeta) {
  assertCan(ctx, "assessment:answer");
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(assessments)
      .values({
        organizationId: ctx.organizationId,
        contentVersion: CURRENT_VERSION,
        startedBy: ctx.userId,
      })
      .onConflictDoNothing()
      .returning({ id: assessments.id });
    if (!created) return ok(undefined); // one is already open

    const [previous] = await tx
      .select({ id: assessments.id })
      .from(assessments)
      .where(
        and(
          eq(assessments.organizationId, ctx.organizationId),
          eq(assessments.status, "completed"),
        ),
      )
      .orderBy(desc(assessments.completedAt))
      .limit(1);
    if (previous) {
      const known = new Set(assessmentContent().questions.map((q) => q.id));
      const carried = Object.entries(await loadAnswers(tx, ctx, previous.id)).filter(([id]) =>
        known.has(id),
      );
      if (carried.length > 0) {
        await tx.insert(assessmentAnswers).values(
          carried.map(([questionId, answer]) => ({
            organizationId: ctx.organizationId,
            assessmentId: created.id,
            questionId,
            answer,
          })),
        );
      }
    }
    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "assessment.started",
      entityType: "assessment",
      entityId: created.id,
      metadata: { version: CURRENT_VERSION },
      meta,
    });
    return ok(undefined);
  });
}

export async function saveAnswer(
  ctx: TenantContext,
  input: { assessmentId: string; questionId: string; answer: string },
): Promise<Result> {
  assertCan(ctx, "assessment:answer");
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(assessments)
      .where(own(ctx, input.assessmentId))
      .for("update");
    if (!row) return fail("not_found", "Assessment not found.");
    if (row.status !== "in_progress")
      return fail("conflict", "This assessment is already finished.");

    const question = assessmentContent(row.contentVersion).questions.find(
      (q) => q.id === input.questionId,
    );
    if (!question || !(answerOptions(question) as string[]).includes(input.answer)) {
      return fail("invalid", "That is not a valid answer.");
    }
    await tx
      .insert(assessmentAnswers)
      .values({ ...input, organizationId: ctx.organizationId })
      .onConflictDoUpdate({
        target: [assessmentAnswers.assessmentId, assessmentAnswers.questionId],
        set: { answer: input.answer, updatedAt: new Date() },
      });
    return ok(undefined);
  });
}

/** Scores the assessment and turns gaps into tasks. */
export async function completeAssessment(
  ctx: TenantContext,
  assessmentId: string,
  meta: RequestMeta,
): Promise<Result<{ id: string }>> {
  assertCan(ctx, "assessment:answer");
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(assessments).where(own(ctx, assessmentId)).for("update");
    if (!row) return fail("not_found", "Assessment not found.");
    if (row.status !== "in_progress")
      return fail("conflict", "This assessment is already finished.");

    const content = assessmentContent(row.contentVersion);
    const answers = await loadAnswers(tx, ctx, row.id);
    const missing = unanswered(content, answers).length;
    if (missing > 0) return fail("invalid", `${missing} questions still need an answer.`);

    const { score, topics } = scoreAssessment(content, answers);
    await tx
      .update(assessments)
      .set({ status: "completed", score, topicScores: topics, completedAt: new Date() })
      .where(own(ctx, row.id));

    const found = gaps(content, answers);
    if (found.length > 0) {
      // A question that already has an open task keeps it, with its assignee and history.
      await tx
        .insert(tasks)
        .values(
          found.map((q) => ({
            ...q.task,
            organizationId: ctx.organizationId,
            sourceRef: formatSources(q.sources),
            questionId: q.id,
            createdBy: ctx.userId,
          })),
        )
        .onConflictDoNothing();
    }

    // Tasks whose question is now answered "Yes" are done.
    const fixed = content.questions
      .filter((q) => isVisible(q, answers) && answers[q.id] === "yes")
      .map((q) => q.id);
    const closed = fixed.length
      ? await tx
          .update(tasks)
          .set({ status: "done", completedAt: new Date() })
          .where(
            and(
              eq(tasks.organizationId, ctx.organizationId),
              inArray(tasks.questionId, fixed),
              ne(tasks.status, "done"),
            ),
          )
          .returning({ id: tasks.id })
      : [];
    for (const task of closed) {
      await recordAudit(tx, {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "task.completed",
        entityType: "task",
        entityId: task.id,
        metadata: { by: "assessment" },
        meta,
      });
    }

    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "assessment.completed",
      entityType: "assessment",
      entityId: row.id,
      metadata: { score, version: row.contentVersion },
      meta,
    });
    return ok({ id: row.id });
  });
}
