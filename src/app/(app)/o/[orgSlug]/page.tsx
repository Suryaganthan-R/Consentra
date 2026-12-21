import { Check, Circle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ScoreGauge, TopicBars } from "@/components/app/score-gauge";
import { ScoreHistory } from "@/components/app/score-history";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { formatDate, today } from "@/lib/dates";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { assessmentContent } from "@/server/content/assessment";
import { listCompletedAssessments } from "@/server/services/assessments";
import { getSetupProgress } from "@/server/services/organizations";
import { listTasks } from "@/server/services/tasks";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const [progress, history, tasks] = await Promise.all([
    getSetupProgress(ctx),
    listCompletedAssessments(ctx),
    listTasks(ctx),
  ]);
  const base = `/o/${orgSlug}`;
  const settings = `${base}/settings`;
  const profile = can(ctx.role, "org:update") ? settings : null;
  const team = can(ctx.role, "members:invite") ? `${settings}/team` : null;
  const assess = can(ctx.role, "assessment:answer") ? `${base}/assessment` : null;

  const latest = history.at(-1);
  const topicRows = latest
    ? assessmentContent(latest.contentVersion).topics.flatMap((t) => {
        const score = latest.topicScores?.[t.id];
        return score === undefined ? [] : [{ title: t.title, score }];
      })
    : [];

  const now = today(organization.timezone);
  const open = tasks.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.dueDate && t.dueDate < now).length;
  const upcoming = open
    .filter((t) => t.dueDate)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
    .slice(0, 5);

  const steps = [
    { done: true, title: "Create your organization", href: null },
    { done: history.length > 0, title: "Take the readiness assessment", href: assess },
    { done: progress.hasWebsite, title: "Add your website", href: profile },
    { done: progress.hasBrandColor, title: "Choose your brand colour", href: profile },
    { done: progress.hasTeammate, title: "Invite a teammate", href: team },
  ];
  const completed = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader title="Dashboard" description={organization.name} />
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="score">
          <h2 id="score" className="mb-4 font-semibold">
            Readiness score
          </h2>
          {latest ? (
            <div className="grid items-center gap-8 sm:grid-cols-[auto_1fr]">
              <div className="flex flex-col items-center gap-2">
                <ScoreGauge score={latest.score ?? 0} />
                <Link
                  href={`${base}/assessment/${latest.id}`}
                  className="link text-sm text-accent-text"
                >
                  View result
                </Link>
              </div>
              <TopicBars rows={topicRows} />
            </div>
          ) : (
            <EmptyState
              title="No score yet"
              description="Answer the readiness assessment to see where you stand and get a task plan."
            >
              {assess ? (
                <Button asChild>
                  <Link href={assess}>Start assessment</Link>
                </Button>
              ) : null}
            </EmptyState>
          )}
        </Card>

        {history.length > 1 ? (
          <Card>
            <h2 className="mb-4 font-semibold">Score history</h2>
            <ScoreHistory
              data={history.map((a) => ({
                date: formatDate(a.completedAt!, organization.timezone),
                score: a.score ?? 0,
              }))}
            />
          </Card>
        ) : null}

        <Card>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">Tasks</h2>
            <p className="text-sm text-muted">
              <span className="font-mono">{open.length}</span> open ·{" "}
              <span className={overdue ? "font-mono text-danger" : "font-mono"}>{overdue}</span>{" "}
              overdue
            </p>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              title="Nothing scheduled"
              description="Give tasks a due date to see what is coming up."
            >
              <Link href={`${base}/tasks`} className="link text-sm text-accent-text">
                Open tasks
              </Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <Link href={`${base}/tasks/${t.id}`} className="link">
                    {t.title}
                  </Link>
                  <span className={t.dueDate! < now ? "text-danger" : "text-muted"}>
                    {t.dueDate! < now ? "Overdue: " : ""}
                    {formatDate(t.dueDate!)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {completed < steps.length ? (
          <Card aria-labelledby="setup">
            <h2 id="setup" className="font-semibold">
              Get set up
            </h2>
            <p className="mt-1 text-sm text-muted">
              <span className="font-mono">{completed}</span> of{" "}
              <span className="font-mono">{steps.length}</span> steps done
            </p>
            <ul className="mt-4 divide-y divide-line">
              {steps.map((step) => (
                <li key={step.title} className="flex items-center gap-3 py-3 text-sm">
                  {step.done ? (
                    <Check aria-hidden className="size-4 text-success" />
                  ) : (
                    <Circle aria-hidden className="size-4 text-muted" />
                  )}
                  <span className={step.done ? "text-muted line-through" : ""}>{step.title}</span>
                  <span className="sr-only">{step.done ? "(done)" : "(to do)"}</span>
                  {!step.done && step.href ? (
                    <Link href={step.href} className="link ml-auto text-accent-text">
                      Start<span className="sr-only">: {step.title}</span>
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </>
  );
}
