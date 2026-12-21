"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { commentSchema, taskSchema } from "@/lib/tasks";
import { runAction } from "@/server/action";
import { completeAssessment, saveAnswer, startAssessment } from "@/server/services/assessments";
import { setEmailReminders } from "@/server/services/preferences";
import { addComment, createTask, deleteTask, updateTask } from "@/server/services/tasks";
import { requireTenantBySlug } from "@/server/tenancy";

const slug = z.string().max(40);
const refresh = (orgSlug: string) => revalidatePath(`/o/${orgSlug}`, "layout");

async function tenant(userId: string, orgSlug: string) {
  return (await requireTenantBySlug(userId, slug.parse(orgSlug))).ctx;
}

export async function startAssessmentAction(orgSlug: string) {
  return runAction({ schema: z.undefined() }, undefined, async (_, user, meta) => {
    const result = await startAssessment(await tenant(user.id, orgSlug), meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

const answerSchema = z.object({
  assessmentId: z.uuid(),
  questionId: z.string().max(80),
  answer: z.string().max(10),
});

export async function saveAnswerAction(orgSlug: string, input: unknown) {
  // No revalidation: the page holds the answer already and must not re-render mid-click.
  return runAction({ schema: answerSchema, limit: "answer" }, input, async (data, user) =>
    saveAnswer(await tenant(user.id, orgSlug), data),
  );
}

export async function completeAssessmentAction(orgSlug: string, assessmentId: string) {
  return runAction({ schema: z.uuid() }, assessmentId, async (id, user, meta) => {
    const result = await completeAssessment(await tenant(user.id, orgSlug), id, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function createTaskAction(orgSlug: string, input: unknown) {
  return runAction({ schema: taskSchema }, input, async (data, user, meta) => {
    const result = await createTask(await tenant(user.id, orgSlug), data, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function updateTaskAction(orgSlug: string, taskId: string, input: unknown) {
  return runAction({ schema: taskSchema.partial() }, input, async (data, user, meta) => {
    const ctx = await tenant(user.id, orgSlug);
    const result = await updateTask(ctx, z.uuid().parse(taskId), data, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function deleteTaskAction(orgSlug: string, taskId: string) {
  return runAction({ schema: z.uuid() }, taskId, async (id, user, meta) => {
    const result = await deleteTask(await tenant(user.id, orgSlug), id, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function addCommentAction(orgSlug: string, input: unknown) {
  return runAction({ schema: commentSchema }, input, async (data, user, meta) => {
    const result = await addComment(await tenant(user.id, orgSlug), data, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function setEmailRemindersAction(orgSlug: string, enabled: boolean) {
  return runAction({ schema: z.boolean() }, enabled, async (value, user, meta) => {
    const result = await setEmailReminders(await tenant(user.id, orgSlug), value, meta);
    refresh(orgSlug);
    return result;
  });
}
