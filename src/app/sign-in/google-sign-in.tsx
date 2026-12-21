"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MagneticButton } from "@/components/motion/magnetic-button";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function GoogleSignIn({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <MagneticButton>
      <Button
        size="lg"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: next,
            errorCallbackURL: "/sign-in?error=1",
          });
          if (error) {
            setBusy(false);
            toast.error("Could not start Google sign-in.");
          }
        }}
      >
        {busy ? "Opening Google…" : "Continue with Google"}
      </Button>
    </MagneticButton>
  );
}
