import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { visibleQuestions, type Answers } from "@/lib/assessment";
import type { TaskPriority, TaskStatus } from "@/lib/tasks";
import { assessmentContent } from "@/server/content/assessment";
import { db, sqlClient } from "@/server/db";
import { auditLogs, memberships, tasks, users } from "@/server/db/schema";
import {
  completeAssessment,
  getAssessment,
  getOpenAssessment,
  listCompletedAssessments,
  saveAnswer,
  startAssessment,
} from "@/server/services/assessments";
import { removeMember } from "@/server/services/members";
import { createOrganization } from "@/server/services/organizations";
import { listPlans } from "@/server/services/plans";
import { getPreferences, setEmailReminders } from "@/server/services/preferences";
import { sendTaskReminders, type Digest } from "@/server/services/reminders";
import {
  addComment,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from "@/server/services/tasks";
import { findTenantBySlug, type TenantContext } from "@/server/tenancy";

const meta = { ip: "127.0.0.1", userAgent: "vitest" };
const task = {
  title: "Write the notice",
  description: "",
  priority: "medium" as TaskPriority,
  status: "todo" as TaskStatus,
  assigneeId: "",
  dueDate: "",
};

async function makeOrg(label: string) {
  const [user] = await db
    .insert(users)
    .values({ name: label, email: `${label}-${randomUUID()}@example.test`, emailVerified: true })
    .returning();
  const slug = `${label}-${randomUUID().slice(0, 8)}`;
  const result = await createOrganization(
    user!.id,
    { name: label, slug, website: "", industry: "SaaS", size: "1-10" },
    meta,
  );
  if (!result.ok) throw new Error(result.message);
  return { user: user!, ctx: (await findTenantBySlug(user!.id, slug))!.ctx };
}

async function answerAll(ctx: TenantContext, value: "yes" | "no") {
  await startAssessment(ctx, meta);
  const open = (await getOpenAssessment(ctx))!;
  const content = assessmentContent();
  const answers: Answers = {};
  for (const q of content.questions) answers[q.id] = q.type === "scope" ? "yes" : value;
  for (const q of visibleQuestions(content, answers)) {
    const saved = await saveAnswer(ctx, {
      assessmentId: open.id,
      questionId: q.id,
      answer: answers[q.id]!,
    });
    expect(saved.ok).toBe(true);
  }
  return open.id;
}

let a: Awaited<ReturnType<typeof makeOrg>>;
let b: Awaited<ReturnType<typeof makeOrg>>;
let viewer: TenantContext;

beforeAll(async () => {
  a = await makeOrg("work-a");
  b = await makeOrg("work-b");
  viewer = { ...a.ctx, role: "viewer" };
});
afterAll(() => sqlClient.end());

describe("assessment", () => {
  it("keeps one open assessment and rejects bad answers", async () => {
    await startAssessment(a.ctx, meta);
    const first = (await getOpenAssessment(a.ctx))!;
    await startAssessment(a.ctx, meta);
    expect((await getOpenAssessment(a.ctx))!.id).toBe(first.id);

    const bad = { assessmentId: first.id, questionId: "nope", answer: "yes" };
    expect((await saveAnswer(a.ctx, bad)).ok).toBe(false);
    expect((await completeAssessment(a.ctx, first.id, meta)).ok).toBe(false);
  });

  it("turns gaps into tasks once, and closes them when fixed", async () => {
    const first = await answerAll(a.ctx, "no");
    expect((await completeAssessment(a.ctx, first, meta)).ok).toBe(true);
    const plan = await listTasks(a.ctx);
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((t) => t.sourceRef?.startsWith("DPDP "))).toBe(true);

    // A retake with the same gaps adds no duplicates.
    const second = await answerAll(a.ctx, "no");
    await completeAssessment(a.ctx, second, meta);
    expect(await listTasks(a.ctx)).toHaveLength(plan.length);

    const third = await answerAll(a.ctx, "yes");
    await completeAssessment(a.ctx, third, meta);
    expect((await listTasks(a.ctx)).every((t) => t.status === "done")).toBe(true);
    expect((await listCompletedAssessments(a.ctx)).map((r) => r.score)).toEqual([0, 0, 100]);
  });

  it("is invisible to another organization and read-only for viewers", async () => {
    await startAssessment(a.ctx, meta);
    const open = (await getOpenAssessment(a.ctx))!;
    expect(await getAssessment(b.ctx, open.id)).toBeNull();
    expect(await listCompletedAssessments(b.ctx)).toEqual([]);
    expect(await getOpenAssessment(b.ctx)).toBeNull();
    const answer = { assessmentId: open.id, questionId: "children-scope", answer: "yes" };
    expect((await saveAnswer(b.ctx, answer)).ok).toBe(false);
    expect((await completeAssessment(b.ctx, open.id, meta)).ok).toBe(false);
    await expect(startAssessment(viewer, meta)).rejects.toMatchObject({ code: "forbidden" });
    await expect(saveAnswer(viewer, answer)).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("tasks", () => {
  it("cannot be read or changed from another organization", async () => {
    const created = await createTask(a.ctx, task, meta);
    if (!created.ok) throw new Error(created.message);
    const id = created.data.id;

    expect(await getTask(b.ctx, id)).toBeNull();
    expect((await listTasks(b.ctx)).map((t) => t.id)).not.toContain(id);
    expect((await updateTask(b.ctx, id, { status: "done" }, meta)).ok).toBe(false);
    expect((await addComment(b.ctx, { taskId: id, body: "hi" }, meta)).ok).toBe(false);
    expect((await deleteTask(b.ctx, id, meta)).ok).toBe(false);
    expect((await getTask(a.ctx, id))!.task.status).toBe("todo");
  });

  it("only assigns members and records history", async () => {
    const outsider = { ...task, assigneeId: b.user.id };
    expect((await createTask(a.ctx, outsider, meta)).ok).toBe(false);

    const created = await createTask(a.ctx, { ...task, assigneeId: a.user.id }, meta);
    if (!created.ok) throw new Error(created.message);
    const id = created.data.id;
    await addComment(a.ctx, { taskId: id, body: "Started" }, meta);
    await updateTask(a.ctx, id, { status: "done" }, meta);

    const found = (await getTask(a.ctx, id))!;
    expect(found.task.completedAt).not.toBeNull();
    expect(found.task.assigneeId).toBe(a.user.id);
    expect(found.comments.map((c) => c.body)).toEqual(["Started"]);
    expect(found.activity.map((e) => e.action)).toEqual([
      "task.created",
      "task.commented",
      "task.completed",
    ]);
    await expect(createTask(viewer, task, meta)).rejects.toMatchObject({ code: "forbidden" });
    await expect(deleteTask(viewer, id, meta)).rejects.toMatchObject({ code: "forbidden" });
    expect((await deleteTask(a.ctx, id, meta)).ok).toBe(true);
  });
});

describe("leaving an organization", () => {
  it("unassigns the person's tasks", async () => {
    const team = await makeOrg("work-c");
    const [mate] = await db
      .insert(users)
      .values({ name: "mate", email: `mate-${randomUUID()}@example.test`, emailVerified: true })
      .returning();
    const [membership] = await db
      .insert(memberships)
      .values({ organizationId: team.ctx.organizationId, userId: mate!.id, role: "member" })
      .returning();
    const created = await createTask(team.ctx, { ...task, assigneeId: mate!.id }, meta);
    if (!created.ok) throw new Error(created.message);

    expect((await removeMember(team.ctx, membership!.id, meta)).ok).toBe(true);
    expect((await getTask(team.ctx, created.data.id))!.task.assigneeId).toBeNull();
  });
});

describe("reminders", () => {
  const now = new Date("2027-02-01T06:00:00Z");
  const collect = (accept: boolean) => {
    const digests: Digest[] = [];
    return {
      digests,
      send: (d: Digest) => {
        digests.push(d);
        return Promise.resolve(accept);
      },
    };
  };

  it("sends one digest per organization, retries failures and does not repeat", async () => {
    await db.delete(tasks);
    for (const org of [a, b]) {
      await createTask(org.ctx, { ...task, assigneeId: org.user.id, dueDate: "2027-02-02" }, meta);
    }

    const failed = collect(false);
    expect((await sendTaskReminders(failed.send, now)).sent).toBe(0);

    const first = collect(true);
    expect((await sendTaskReminders(first.send, now)).sent).toBe(2);
    expect(first.digests.map((d) => d.to).sort()).toEqual([a.user.email, b.user.email].sort());
    expect(first.digests.every((d) => d.tasks.length === 1)).toBe(true);
    expect((await sendTaskReminders(collect(true).send, now)).eligible).toBe(0);

    const sent = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.organizationId, a.ctx.organizationId),
          eq(auditLogs.action, "reminders.sent"),
        ),
      );
    expect(sent).toHaveLength(1);
  });

  it("respects the opt-out and skips people who left", async () => {
    await db.update(tasks).set({ lastRemindedOn: null });
    await setEmailReminders(a.ctx, false, meta);
    expect((await getPreferences(a.ctx)).emailReminders).toBe(false);
    expect((await getPreferences(b.ctx)).emailReminders).toBe(true);
    await db.delete(memberships).where(eq(memberships.id, b.ctx.membershipId));
    expect((await sendTaskReminders(collect(true).send, now)).eligible).toBe(0);
  });
});

describe("plans", () => {
  it("has the three plans from the specification, with only Free on sale", async () => {
    const list = await listPlans();
    expect(list.map((p) => [p.id, p.priceMonthlyInr, p.userLimit, p.available])).toEqual([
      ["free", 0, 1, true],
      ["starter", 2999, 3, false],
      ["growth", 7999, 15, false],
    ]);
  });
});
