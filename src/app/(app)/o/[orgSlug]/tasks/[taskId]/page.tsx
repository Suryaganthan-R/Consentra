import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { listMembers } from "@/server/services/members";
import { getTask } from "@/server/services/tasks";
import { CommentForm, TaskEditor } from "./task-editor";

export const metadata: Metadata = { title: "Task" };

const ACTIONS: Record<string, string> = {
  "task.created": "created this task",
  "task.updated": "updated this task",
  "task.completed": "completed this task",
  "task.commented": "commented",
};

type Props = { params: Promise<{ orgSlug: string; taskId: string }> };

export default async function TaskPage({ params }: Props) {
  const { orgSlug, taskId } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  if (!z.uuid().safeParse(taskId).success) notFound();
  const found = await getTask(ctx, taskId);
  if (!found) notFound();
  const { task, comments, activity } = found;
  const members = await listMembers(ctx);
  const editable = can(ctx.role, "tasks:write");
  const when = (date: Date) => formatDate(date, organization.timezone);

  return (
    <>
      <Link href={`/o/${orgSlug}/tasks`} className="link text-sm text-accent-text">
        All tasks
      </Link>
      <div className="mt-3">
        <PageHeader title={task.title} description={task.sourceRef ?? undefined} />
      </div>
      <div className="flex flex-col gap-6">
        <Card>
          <TaskEditor
            key={task.updatedAt.toISOString()}
            slug={orgSlug}
            taskId={task.id}
            editable={editable}
            members={members.map((m) => ({ id: m.userId, name: m.name }))}
            defaults={{
              title: task.title,
              description: task.description,
              priority: task.priority,
              status: task.status,
              assigneeId: task.assigneeId ?? "",
              dueDate: task.dueDate ?? "",
            }}
          />
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Comments</h2>
          {comments.length === 0 ? (
            <EmptyState title="No comments yet" description="Note decisions and progress here." />
          ) : (
            <ul className="divide-y divide-line">
              {comments.map((c) => (
                <li key={c.id} className="py-3 text-sm">
                  <p className="text-xs text-muted">
                    {c.author ?? "Former user"} · {when(c.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
          {editable ? <CommentForm slug={orgSlug} taskId={task.id} /> : null}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Activity</h2>
          <ul className="flex flex-col gap-2 text-sm text-muted">
            {activity.map((a) => (
              <li key={a.id}>
                {a.actor ?? "Consentra"} {ACTIONS[a.action] ?? a.action} · {when(a.createdAt)}
              </li>
            ))}
            {activity.length === 0 ? <li>Created from the readiness assessment.</li> : null}
          </ul>
        </Card>
      </div>
    </>
  );
}
