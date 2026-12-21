import { z } from "zod";
import { daysBetween } from "./dates";

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};
export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const dueDate = z
  .string()
  .refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), {
    message: "Enter a valid date",
  });

export const taskSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters").max(160),
  description: z.string().trim().max(4000),
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  assigneeId: z.union([z.uuid(), z.literal("")]),
  dueDate,
});

export const commentSchema = z.object({
  taskId: z.uuid(),
  body: z.string().trim().min(1, "Write a comment").max(2000),
});

export type TaskInput = z.input<typeof taskSchema>;

/**
 * Whether to email a reminder today: once when the task is due within two days, then once
 * when it becomes overdue and weekly after that.
 */
export function reminderDue(dueDate: string, today: string, lastReminded: string | null) {
  const left = daysBetween(today, dueDate);
  if (left > 2) return false;
  if (!lastReminded) return true;
  // Days the last reminder was sent ahead of the due date; negative once it was sent overdue.
  const lead = daysBetween(lastReminded, dueDate);
  if (left >= 0) return lead > 2;
  return lead >= 0 || daysBetween(lastReminded, today) >= 7;
}
