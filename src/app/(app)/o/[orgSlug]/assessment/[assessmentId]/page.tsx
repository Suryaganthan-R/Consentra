import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ScoreGauge, TopicBars } from "@/components/app/score-gauge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { ANSWER_LABELS, formatSources, gaps } from "@/lib/assessment";
import { formatDate } from "@/lib/dates";
import { requireTenantPage } from "@/server/auth/session";
import { assessmentContent } from "@/server/content/assessment";
import { getAssessment } from "@/server/services/assessments";

export const metadata: Metadata = { title: "Assessment result" };

type Props = { params: Promise<{ orgSlug: string; assessmentId: string }> };

export default async function ResultPage({ params }: Props) {
  const { orgSlug, assessmentId } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  if (!z.uuid().safeParse(assessmentId).success) notFound();
  const assessment = await getAssessment(ctx, assessmentId);
  if (!assessment || assessment.status !== "completed") notFound();

  const content = assessmentContent(assessment.contentVersion);
  const rows = content.topics.flatMap((t) => {
    const score = assessment.topicScores?.[t.id];
    return score === undefined ? [] : [{ title: t.title, score }];
  });
  const found = gaps(content, assessment.answers);

  return (
    <>
      <PageHeader
        title="Assessment result"
        description={`Completed ${formatDate(assessment.completedAt!, organization.timezone)}`}
      />
      <div className="flex flex-col gap-6">
        <Card className="grid items-center gap-8 sm:grid-cols-[auto_1fr]">
          <div className="justify-self-center">
            <ScoreGauge score={assessment.score ?? 0} />
          </div>
          <TopicBars rows={rows} />
        </Card>
        <p className="text-sm text-muted">
          The score reflects your own answers, weighted by our editorial judgement. It does not
          certify compliance, and these questions are still awaiting legal review.
        </p>
        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Gaps to close</h2>
            <Button asChild size="sm">
              <Link href={`/o/${orgSlug}/tasks`}>Open task plan</Link>
            </Button>
          </div>
          {found.length === 0 ? (
            <EmptyState
              title="No gaps in your answers"
              description="Retake the assessment when your product or processes change."
            />
          ) : (
            <ul className="divide-y divide-line">
              {found.map((q) => (
                <li key={q.id} className="py-3">
                  <p className="text-sm font-medium">{q.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    You answered: {ANSWER_LABELS[assessment.answers[q.id] as "no" | "partial"]} ·{" "}
                    <span className="font-mono">{formatSources(q.sources)}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
