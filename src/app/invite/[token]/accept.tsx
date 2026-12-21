"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { acceptInvitationAction } from "@/app/_actions/org";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      className="mt-6"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await acceptInvitationAction(token);
          if (!result.ok) return void toast.error(result.message);
          router.replace(`/o/${result.data.slug}`);
        })
      }
    >
      {pending ? "Joining…" : "Accept invitation"}
    </Button>
  );
}

export function SwitchAccount({ token }: { token: string }) {
  const router = useRouter();
  return (
    <Button
      className="mt-6"
      variant="secondary"
      onClick={async () => {
        await authClient.signOut();
        router.replace(`/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`);
        router.refresh();
      }}
    >
      Sign in with another account
    </Button>
  );
}
