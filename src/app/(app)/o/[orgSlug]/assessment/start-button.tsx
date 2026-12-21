"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { startAssessmentAction } from "@/app/_actions/work";
import { Button } from "@/components/ui/button";

export function StartButton({ slug, label }: { slug: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await startAssessmentAction(slug);
          if (!result.ok) toast.error(result.message);
        })
      }
    >
      {pending ? "Opening…" : label}
    </Button>
  );
}
