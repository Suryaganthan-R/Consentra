import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/roles";
import { requireUser } from "@/server/auth/session";
import { getInvitationByToken } from "@/server/services/invitations";
import { AcceptInvite, SwitchAccount } from "./accept";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await requireUser(`/invite/${encodeURIComponent(token)}`);
  const invite = await getInvitationByToken(token);
  // Organization details are shown only to the invited address.
  const forThisUser = invite && invite.email === user.email.toLowerCase();

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="page-enter w-full max-w-md text-center">
        {!invite ? (
          <>
            <h1 className="text-2xl font-semibold">Invitation not available</h1>
            <p className="mt-2 text-sm text-muted">
              The link is invalid, has expired or was already used. Ask for a new one.
            </p>
            <Button asChild className="mt-6">
              <Link href="/app">Go to your dashboard</Link>
            </Button>
          </>
        ) : !forThisUser ? (
          <>
            <h1 className="text-2xl font-semibold">Use the invited account</h1>
            <p className="mt-2 text-sm text-muted">
              This invitation was sent to a different email address than {user.email}.
            </p>
            <SwitchAccount token={token} />
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Join {invite.organizationName}</h1>
            <p className="mt-2 text-sm text-muted">
              You were invited as {ROLE_LABELS[invite.role]}.
            </p>
            <AcceptInvite token={token} />
          </>
        )}
      </div>
    </main>
  );
}
