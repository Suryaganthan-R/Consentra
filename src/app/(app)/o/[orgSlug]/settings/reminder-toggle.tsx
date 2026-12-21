"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { setEmailRemindersAction } from "@/app/_actions/work";

export function ReminderToggle({ slug, enabled }: { slug: string; enabled: boolean }) {
  const [checked, setChecked] = useOptimistic(enabled);
  const [, start] = useTransition();
  return (
    <label className="flex items-center gap-3 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-[var(--accent)]"
        checked={checked}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setChecked(next);
            const result = await setEmailRemindersAction(slug, next);
            if (!result.ok) toast.error(result.message);
            else toast.success(next ? "Reminders on" : "Reminders off");
          });
        }}
      />
      Email me about my tasks that are due soon or overdue
    </label>
  );
}
