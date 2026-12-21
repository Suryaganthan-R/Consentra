import { describe, expect, it } from "vitest";
import raw from "../../content/assessment/v1.json";
import {
  contentSchema,
  gaps,
  scoreAssessment,
  unanswered,
  visibleQuestions,
  type Answers,
} from "@/lib/assessment";
import { today } from "@/lib/dates";
import { reminderDue } from "@/lib/tasks";

const content = contentSchema.parse(raw);
const all = (value: string): Answers =>
  Object.fromEntries(content.questions.map((q) => [q.id, q.type === "scope" ? "yes" : value]));

describe("assessment content", () => {
  it("has unique ids, known topics and valid gates", () => {
    const ids = content.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const topics = new Set(content.topics.map((t) => t.id));
    for (const q of content.questions) {
      expect(topics).toContain(q.topic);
      if (q.showIf) {
        expect(content.questions.find((g) => g.id === q.showIf)?.type).toBe("scope");
      }
    }
  });

  it("cites a source for every question", () => {
    for (const q of content.questions) expect(q.sources.length).toBeGreaterThan(0);
  });
});

describe("scoring", () => {
  it("runs from 0 to 100", () => {
    expect(scoreAssessment(content, all("yes")).score).toBe(100);
    expect(scoreAssessment(content, all("partial")).score).toBe(50);
    expect(scoreAssessment(content, all("no")).score).toBe(0);
  });

  it("hides gated questions and ignores them in score and gaps", () => {
    const answers: Answers = { ...all("yes"), "children-scope": "no" };
    const hidden = content.questions.filter((q) => q.showIf === "children-scope");
    expect(hidden.length).toBeGreaterThan(0);
    for (const q of hidden) answers[q.id] = "no";
    expect(visibleQuestions(content, answers)).not.toContain(hidden[0]);
    expect(scoreAssessment(content, answers).score).toBe(100);
    expect(gaps(content, answers)).toEqual([]);
  });

  it("reports what is still unanswered", () => {
    expect(unanswered(content, {}).every((q) => !q.showIf)).toBe(true);
    expect(unanswered(content, all("yes"))).toEqual([]);
  });
});

describe("reminders", () => {
  const due = "2027-01-10";
  it.each([
    ["2027-01-07", null, false],
    ["2027-01-08", null, true],
    ["2027-01-09", "2027-01-08", false],
    ["2027-01-10", "2027-01-08", false],
    ["2027-01-11", "2027-01-08", true],
    ["2027-01-12", "2027-01-11", false],
    ["2027-01-18", "2027-01-11", true],
  ] as const)("on %s after %s", (day, last, expected) => {
    expect(reminderDue(due, day, last)).toBe(expected);
  });

  it("uses the organization's calendar day", () => {
    const now = new Date("2027-01-01T20:00:00Z");
    expect(today("Asia/Kolkata", now)).toBe("2027-01-02");
    expect(today("UTC", now)).toBe("2027-01-01");
  });
});
