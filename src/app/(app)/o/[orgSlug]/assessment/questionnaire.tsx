"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { completeAssessmentAction, saveAnswerAction } from "@/app/_actions/work";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ANSWER_LABELS,
  answerOptions,
  formatSources,
  unanswered,
  visibleQuestions,
  type Answers,
  type AssessmentContent,
} from "@/lib/assessment";

export function Questionnaire({
  slug,
  assessmentId,
  content,
  initialAnswers,
  readOnly,
}: {
  slug: string;
  assessmentId: string;
  content: AssessmentContent;
  initialAnswers: Answers;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState(initialAnswers);
  const [topicIndex, setTopicIndex] = useState(() => {
    // Resume at the first topic that still has a gap.
    const next = unanswered(content, initialAnswers)[0];
    return Math.max(
      0,
      content.topics.findIndex((t) => t.id === next?.topic),
    );
  });
  const [finishing, startFinishing] = useTransition();
  const [saving, setSaving] = useState(0);
  // Saves run one after another so a later click can never be overwritten by an earlier one.
  const queue = useRef(Promise.resolve());
  const heading = useRef<HTMLHeadingElement>(null);

  const topic = content.topics[topicIndex]!;
  const visible = visibleQuestions(content, answers);
  const missing = unanswered(content, answers).length;
  const done = visible.length - missing;

  function answer(questionId: string, value: string) {
    const previous = answers[questionId];
    setAnswers((current) => ({ ...current, [questionId]: value }));
    setSaving((n) => n + 1);
    queue.current = queue.current.then(async () => {
      const result = await saveAnswerAction(slug, {
        assessmentId,
        questionId,
        answer: value,
      }).catch(() => ({ ok: false as const, message: "Could not save. Check your connection." }));
      if (!result.ok) {
        toast.error(result.message);
        setAnswers((current) => ({ ...current, [questionId]: previous ?? "" }));
      }
      setSaving((n) => n - 1);
    });
  }

  function go(index: number) {
    setTopicIndex(index);
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="mb-1 flex justify-between text-sm text-muted">
          <span>
            <span className="font-mono">{done}</span> of{" "}
            <span className="font-mono">{visible.length}</span> answered
          </span>
          <span role="status">{saving > 0 ? "Saving…" : "Saved"}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Assessment progress"
          aria-valuemin={0}
          aria-valuemax={visible.length}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-full bg-raised"
        >
          <div
            className="h-full origin-left bg-accent transition-transform duration-300"
            style={{ transform: `scaleX(${done / visible.length})` }}
          />
        </div>
      </div>

      <nav aria-label="Topics" className="flex flex-wrap gap-2">
        {content.topics.map((t, index) => (
          <Button
            key={t.id}
            size="sm"
            variant={index === topicIndex ? "primary" : "secondary"}
            aria-current={index === topicIndex ? "step" : undefined}
            onClick={() => go(index)}
          >
            {t.title}
          </Button>
        ))}
      </nav>

      <Card>
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">
          {topic.title}
        </h2>
        <p className="mt-1 text-sm text-muted">{topic.description}</p>
        {visible
          .filter((q) => q.topic === topic.id)
          .map((question) => (
            <fieldset
              key={question.id}
              disabled={readOnly || finishing}
              className="page-enter border-t border-line pt-5 mt-5"
            >
              <legend className="sr-only">{question.text}</legend>
              <p aria-hidden className="text-sm font-medium">
                {question.text}
              </p>
              <p className="mt-1 text-sm text-muted">{question.help}</p>
              <p className="mt-1 font-mono text-xs text-muted">{formatSources(question.sources)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {answerOptions(question).map((option) => (
                  <label
                    key={option}
                    className="cursor-pointer rounded-control border border-line-strong px-4 py-2 text-sm transition-transform hover:scale-[1.02] active:scale-[0.97] has-checked:border-accent has-checked:bg-accent has-checked:text-accent-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text"
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={question.id}
                      value={option}
                      checked={answers[question.id] === option}
                      onChange={() => answer(question.id, option)}
                    />
                    {ANSWER_LABELS[option]}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={topicIndex === 0} onClick={() => go(topicIndex - 1)}>
          Back
        </Button>
        {topicIndex < content.topics.length - 1 ? (
          <Button onClick={() => go(topicIndex + 1)}>Next topic</Button>
        ) : null}
        {!readOnly ? (
          <>
            <Button
              className="ml-auto"
              variant={missing === 0 ? "primary" : "secondary"}
              disabled={missing > 0 || saving > 0 || finishing}
              onClick={() =>
                startFinishing(async () => {
                  const result = await completeAssessmentAction(slug, assessmentId);
                  if (!result.ok) return void toast.error(result.message);
                  router.push(`/o/${slug}/assessment/${result.data.id}`);
                })
              }
            >
              {finishing ? "Scoring…" : "Finish and see score"}
            </Button>
            {missing > 0 ? (
              <p className="w-full text-right text-xs text-muted">{missing} left</p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
