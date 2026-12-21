import "server-only";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { today } from "@/lib/dates";
import { reminderDue } from "@/lib/tasks";
import { db } from "@/server/db";
import { memberships, organizations, tasks, users } from "@/server/db/schema";
import { recordAudit } from "./audit";

export type Digest = {
  to: string;
  name: string;
  organizationName: string;
  organizationSlug: string;
  tasks: { id: string; title: string; dueDate: string; overdue: boolean }[];
};

/**
 * One email per person per organization. A task is marked only after its email is accepted,
 * so a failed send is retried on the next run.
 */
export async function sendTaskReminders(
  send: (digest: Digest) => Promise<boolean>,
  now = new Date(),
) {
  // The join on membership stops reminders to people who have left the organization.
  const rows = await db
    .select({ task: tasks, email: users.email, name: users.name, organization: organizations })
    .from(tasks)
    .innerJoin(
      memberships,
      and(
        eq(memberships.organizationId, tasks.organizationId),
        eq(memberships.userId, tasks.assigneeId),
      ),
    )
    .innerJoin(users, eq(users.id, memberships.userId))
    .innerJoin(organizations, eq(organizations.id, tasks.organizationId))
    .where(
      and(ne(tasks.status, "done"), isNotNull(tasks.dueDate), eq(memberships.emailReminders, true)),
    );

  const digests = new Map<string, Digest & { organizationId: string; day: string }>();
  for (const { task, email, name, organization } of rows) {
    const day = today(organization.timezone, now);
    const dueDate = task.dueDate!;
    if (!reminderDue(dueDate, day, task.lastRemindedOn)) continue;
    const key = `${organization.id}:${email}`;
    const digest = digests.get(key) ?? {
      to: email,
      name,
      organizationId: organization.id,
      organizationName: organization.name,
      organizationSlug: organization.slug,
      day,
      tasks: [],
    };
    digest.tasks.push({ id: task.id, title: task.title, dueDate, overdue: dueDate < day });
    digests.set(key, digest);
  }

  let sent = 0;
  for (const digest of digests.values()) {
    if (!(await send(digest))) continue;
    sent += 1;
    const ids = digest.tasks.map((t) => t.id);
    await db
      .update(tasks)
      .set({ lastRemindedOn: digest.day })
      .where(and(eq(tasks.organizationId, digest.organizationId), inArray(tasks.id, ids)));
    await recordAudit(db, {
      organizationId: digest.organizationId,
      actorId: null,
      action: "reminders.sent",
      entityType: "task",
      metadata: { tasks: ids.length },
      meta: { ip: null, userAgent: null },
    });
  }
  return { sent, eligible: digests.size };
}
