"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { createTaskAction } from "@/app/_actions/work";
import { showFailure } from "@/components/app/form-utils";
import { Button } from "@/components/ui/button";
import { taskSchema, type TaskInput } from "@/lib/tasks";
import type { Person } from "./task-board";
import { TaskFields } from "./task-fields";

const empty: TaskInput = {
  title: "",
  description: "",
  priority: "medium",
  status: "todo",
  assigneeId: "",
  dueDate: "",
};

export function NewTask({ slug, members }: { slug: string; members: Person[] }) {
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, setError, formState } = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: empty,
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset(empty);
      }}
    >
      <Dialog.Trigger asChild>
        <Button size="sm">New task</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-card border border-line bg-surface p-6 data-[state=open]:animate-[fade_160ms_ease-out]"
        >
          <Dialog.Title className="mb-4 text-lg font-semibold">New task</Dialog.Title>
          <form
            noValidate
            onSubmit={handleSubmit(async (values) => {
              const result = await createTaskAction(slug, values);
              if (!result.ok) return showFailure(result, setError);
              toast.success("Task created");
              setOpen(false);
              reset(empty);
            })}
          >
            <TaskFields register={register} errors={formState.errors} members={members} />
            <div className="mt-6 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary">Cancel</Button>
              </Dialog.Close>
              <Button type="submit" disabled={formState.isSubmitting}>
                {formState.isSubmitting ? "Creating…" : "Create task"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
