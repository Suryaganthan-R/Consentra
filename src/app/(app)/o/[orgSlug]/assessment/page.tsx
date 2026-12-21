import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { assessmentContent } from "@/server/content/assessment";
import { getOpenAssessment, listCompletedAssessments } from "@/server/services/assessments";
import { Questionnaire } from "./questionnaire";
import { StartButton } from "./start-button";

export const metadata: Metadata = { title: "Readiness assessment" };

export default async function AssessmentPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const [open, completed] = await Promise.all([
    getOpenAssessment(ctx),
    listCompletedAssessments(ctx),
  ]);
  const canAnswer = can(ctx.role, "assessment:answer");

  return (
    <>
      <PageHeader
        title="Readiness assessment"
        description="Questions drawn from the DPDP Act, 2023 and Rules, 2025. The result is guidance, not legal advice."
      />
      {open ? (
        <Questionnaire
          key={open.id}
          slug={orgSlug}
          assessmentId={open.id}
          content={assessmentContent(open.contentVersion)}
          initialAnswers={open.answers}
          readOnly={!canAnswer}
        />
      ) : (
        <Card className="mb-6">
          <h2 className="font-semibold">
            {completed.length ? "Take it again" : "Find out where you stand"}
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            {completed.length
              ? "Your previous answers are filled in, so you only change what is different."
              : "Answers save as you go. You get a score and a task list for the gaps."}
          </p>
          {canAnswer ? (
            <StartButton slug={orgSlug} label={completed.length ? "Retake" : "Start assessment"} />
          ) : (
            <p className="text-sm text-muted">Viewers cannot take the assessment.</p>
          )}
        </Card>
      )}
      {!open ? (
        <Card>
          <h2 className="mb-2 font-semibold">History</h2>
          {completed.length === 0 ? (
            <EmptyState title="No results yet" description="Completed assessments appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {[...completed].reverse().map((a) => (
                <li key={a.id} className="flex items-center gap-4 py-3 text-sm">
                  <span className="font-mono text-base">{a.score}</span>
                  <span className="text-muted">
                    {formatDate(a.completedAt!, organization.timezone)}
                  </span>
                  <Link
                    href={`/o/${orgSlug}/assessment/${a.id}`}
                    className="link ml-auto text-accent-text"
                  >
                    View result
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </>
  );
}
