import { z } from "zod";

/** Shape of content/assessment/vN.json, and the pure scoring rules. */

const source = z.object({ instrument: z.enum(["act", "rules"]), ref: z.string().min(1) });

const base = {
  id: z.string().regex(/^[a-z-]+$/),
  topic: z.string(),
  text: z.string().min(1),
  help: z.string().min(1),
  sources: z.array(source).min(1),
  needsLegalReview: z.boolean(),
  showIf: z.string().optional(),
};

export const questionSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("scope"), weight: z.literal(0) }),
  z.object({
    ...base,
    type: z.literal("maturity"),
    weight: z.number().int().min(1).max(3),
    allowNotApplicable: z.boolean().optional(),
    task: z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      priority: z.enum(["low", "medium", "high"]),
    }),
  }),
]);

export const contentSchema = z.object({
  version: z.string(),
  status: z.string(),
  updated: z.string(),
  sources: z.object({ act: z.string(), rules: z.string() }),
  topics: z.array(z.object({ id: z.string(), title: z.string(), description: z.string() })),
  questions: z.array(questionSchema),
});

export type AssessmentContent = z.infer<typeof contentSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Answers = Record<string, string>;

export const ANSWER_LABELS = {
  yes: "Yes",
  partial: "Partly",
  no: "No",
  na: "Not applicable",
} as const;

export function answerOptions(question: Question): (keyof typeof ANSWER_LABELS)[] {
  if (question.type === "scope") return ["yes", "no"];
  return question.allowNotApplicable ? ["yes", "partial", "no", "na"] : ["yes", "partial", "no"];
}

export function isVisible(question: Question, answers: Answers) {
  return !question.showIf || answers[question.showIf] === "yes";
}

export const visibleQuestions = (content: AssessmentContent, answers: Answers) =>
  content.questions.filter((q) => isVisible(q, answers));

export const unanswered = (content: AssessmentContent, answers: Answers) =>
  visibleQuestions(content, answers).filter((q) => !answers[q.id]);

const CREDIT: Record<string, number> = { yes: 1, partial: 0.5, no: 0 };

function percentage(questions: Question[], answers: Answers): number | null {
  let earned = 0;
  let possible = 0;
  for (const q of questions) {
    const credit = CREDIT[answers[q.id] ?? ""];
    if (q.weight === 0 || credit === undefined) continue;
    earned += credit * q.weight;
    possible += q.weight;
  }
  return possible === 0 ? null : Math.round((earned / possible) * 100);
}

/** Weighted 0-100. Questions that are hidden or not applicable do not count either way. */
export function scoreAssessment(content: AssessmentContent, answers: Answers) {
  const visible = visibleQuestions(content, answers);
  const topics: Record<string, number> = {};
  for (const topic of content.topics) {
    const value = percentage(
      visible.filter((q) => q.topic === topic.id),
      answers,
    );
    if (value !== null) topics[topic.id] = value;
  }
  return { score: percentage(visible, answers) ?? 0, topics };
}

export function gaps(content: AssessmentContent, answers: Answers) {
  return visibleQuestions(content, answers).flatMap((q) =>
    q.type === "maturity" && (answers[q.id] === "no" || answers[q.id] === "partial") ? [q] : [],
  );
}

export function formatSources(sources: Question["sources"]) {
  return sources.map((s) => `DPDP ${s.instrument === "act" ? "Act" : "Rules"} ${s.ref}`).join("; ");
}
