"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { addCommentAction, deleteTaskAction, updateTaskAction } from "@/app/_actions/work";
import { showFailure } from "@/components/app/form-utils";
import { Button } from "@/components/ui/button";
import { taskSchema, type TaskInput } from "@/lib/tasks";
import type { Person } from "../task-board";
import { TaskFields } from "../task-fields";

export function TaskEditor({
  slug,
  taskId,
  defaults,
  members,
  editable,
}: {
  slug: string;
  taskId: string;
  defaults: TaskInput;
  members: Person[];
  editable: boolean;
}) {
  const router = useRouter();
  const [deleting, startDelete] = useTransition();
  const { register, handleSubmit, setError, formState } = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: defaults,
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        const result = await updateTaskAction(slug, taskId, values);
        if (!result.ok) return showFailure(result, setError);
        toast.success("Task saved");
      })}
    >
      {defaults.status === "done" ? (
        <motion.p
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mb-4 flex items-center gap-2 text-sm text-success"
        >
          <Check aria-hidden className="size-4" /> This task is done
        </motion.p>
      ) : null}
      <fieldset disabled={!editable}>
        <TaskFields register={register} errors={formState.errors} members={members} />
      </fieldset>
      {editable ? (
        <div className="mt-6 flex justify-between gap-2">
          <Button type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Saving…" : "Save changes"}
          </Button>
          <Button
            variant="danger"
            disabled={deleting}
            onClick={() => {
              if (!window.confirm("Delete this task and its comments?")) return;
              startDelete(async () => {
                const result = await deleteTaskAction(slug, taskId);
                if (!result.ok) return void toast.error(result.message);
                router.replace(`/o/${slug}/tasks`);
              });
            }}
          >
            Delete
          </Button>
        </div>
      ) : null}
    </form>
  );
}

export function CommentForm({ slug, taskId }: { slug: string; taskId: string }) {
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-4 flex flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await addCommentAction(slug, { taskId, body });
          if (!result.ok) return void toast.error(result.message);
          setBody("");
        });
      }}
    >
      <textarea
        aria-label="New comment"
        rows={3}
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="w-full rounded-control border border-line-strong bg-surface p-3 text-sm focus:border-accent-text"
      />
      <Button type="submit" size="sm" disabled={pending || !body.trim()}>
        Add comment
      </Button>
    </form>
  );
}
