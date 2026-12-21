import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/card";
import { today } from "@/lib/dates";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { listMembers } from "@/server/services/members";
import { listTasks } from "@/server/services/tasks";
import { TaskBoard } from "./task-board";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const [tasks, members] = await Promise.all([listTasks(ctx), listMembers(ctx)]);

  return (
    <>
      <PageHeader title="Tasks" description="Your plan for closing gaps." />
      <TaskBoard
        slug={orgSlug}
        editable={can(ctx.role, "tasks:write")}
        today={today(organization.timezone)}
        members={members.map((m) => ({ id: m.userId, name: m.name }))}
        tasks={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          priority: t.priority,
          status: t.status,
          assigneeId: t.assigneeId,
          dueDate: t.dueDate,
        }))}
      />
    </>
  );
}
