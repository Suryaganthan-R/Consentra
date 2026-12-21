"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { SelectField, TextField } from "@/components/ui/field";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskInput,
} from "@/lib/tasks";
import type { Person } from "./task-board";

export function TaskFields({
  register,
  errors,
  members,
}: {
  register: UseFormRegister<TaskInput>;
  errors: FieldErrors<TaskInput>;
  members: Person[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        className="sm:col-span-2"
        label="Title"
        error={errors.title?.message}
        {...register("title")}
      />
      <label className="text-xs text-muted sm:col-span-2">
        Description
        <textarea
          rows={4}
          className="mt-1 w-full rounded-control border border-line-strong bg-surface p-3 text-sm text-fg focus:border-accent-text"
          {...register("description")}
        />
      </label>
      <SelectField label="Status" {...register("status")}>
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </SelectField>
      <SelectField label="Priority" {...register("priority")}>
        {TASK_PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABELS[p]}
          </option>
        ))}
      </SelectField>
      <SelectField label="Assignee" {...register("assigneeId")}>
        <option value="">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Due date"
        type="date"
        error={errors.dueDate?.message}
        {...register("dueDate")}
      />
    </div>
  );
}
