import type { Metadata } from "next";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { emailEnabled } from "@/server/email/send";
import { listPendingInvitations } from "@/server/services/invitations";
import { listMembers } from "@/server/services/members";
import { InviteForm, MemberList, PendingList } from "./team-client";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx } = await requireTenantPage(orgSlug);
  const canInvite = can(ctx.role, "members:invite");
  const [members, pending] = await Promise.all([
    listMembers(ctx),
    canInvite ? listPendingInvitations(ctx) : [],
  ]);
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const now = new Date();

  return (
    <>
      <PageHeader title="Team" description="Who can access this organization." />
      <div className="flex flex-col gap-6">
        {canInvite ? (
          <Card>
            <h2 className="mb-4 font-semibold">Invite someone</h2>
            <InviteForm slug={orgSlug} emailEnabled={emailEnabled} />
          </Card>
        ) : null}
        <Card>
          <h2 className="mb-2 font-semibold">Members</h2>
          <MemberList
            slug={orgSlug}
            actorRole={ctx.role}
            actorMembershipId={ctx.membershipId}
            members={members}
          />
        </Card>
        {canInvite ? (
          <Card>
            <h2 className="mb-2 font-semibold">Pending invitations</h2>
            {pending.length === 0 ? (
              <EmptyState
                title="No pending invitations"
                description="Invite a teammate above and it will appear here until they accept."
              />
            ) : (
              <PendingList
                slug={orgSlug}
                invitations={pending.map((i) => ({
                  id: i.id,
                  email: i.email,
                  role: i.role,
                  expires: date.format(i.expiresAt),
                  expired: i.expiresAt < now,
                }))}
              />
            )}
          </Card>
        ) : null}
      </div>
    </>
  );
}
