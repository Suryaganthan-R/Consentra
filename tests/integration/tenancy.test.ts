import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, sqlClient } from "@/server/db";
import { auditLogs, invitations, memberships, users } from "@/server/db/schema";
import {
  acceptInvitation,
  createInvitation,
  getInvitationByToken,
  listPendingInvitations,
  revokeInvitation,
} from "@/server/services/invitations";
import { changeMemberRole, listMembers, removeMember } from "@/server/services/members";
import {
  createOrganization,
  getSetupProgress,
  listOrganizationsForUser,
  updateOrganization,
} from "@/server/services/organizations";
import { findTenantBySlug, requireTenantBySlug, type TenantContext } from "@/server/tenancy";

const meta = { ip: "127.0.0.1", userAgent: "vitest" };
const profile = { website: "", industry: "SaaS" as const, size: "1-10" as const };

async function makeUser(label: string) {
  const email = `${label}-${randomUUID()}@example.test`;
  const [user] = await db
    .insert(users)
    .values({ name: label, email, emailVerified: true })
    .returning();
  return user!;
}

async function makeOrg(userId: string, slug: string) {
  const result = await createOrganization(userId, { ...profile, name: slug, slug }, meta);
  if (!result.ok) throw new Error(result.message);
  return (await findTenantBySlug(userId, slug))!.ctx;
}

async function join(owner: TenantContext, slug: string, role: "admin" | "member" | "viewer") {
  const user = await makeUser(role);
  const invite = await createInvitation(owner, { email: user.email, role }, meta);
  if (!invite.ok) throw new Error(invite.message);
  await acceptInvitation(user, invite.data.token, meta);
  return { user, ctx: (await findTenantBySlug(user.id, slug))!.ctx };
}

let alice: Awaited<ReturnType<typeof makeUser>>;
let bob: Awaited<ReturnType<typeof makeUser>>;
let orgA: TenantContext;
let orgB: TenantContext;

beforeAll(async () => {
  alice = await makeUser("alice");
  bob = await makeUser("bob");
  orgA = await makeOrg(alice.id, "org-a");
  orgB = await makeOrg(bob.id, "org-b");
});
afterAll(() => sqlClient.end());

describe("tenant isolation", () => {
  it("does not resolve another organization for a non-member", async () => {
    expect(await findTenantBySlug(bob.id, "org-a")).toBeNull();
    await expect(requireTenantBySlug(bob.id, "org-a")).rejects.toMatchObject({ code: "not_found" });
    expect((await listOrganizationsForUser(bob.id)).map((o) => o.slug)).toEqual(["org-b"]);
  });

  it("lists only the caller's members and invitations", async () => {
    await createInvitation(orgA, { email: "pending@example.test", role: "member" }, meta);
    expect((await listMembers(orgB)).map((m) => m.userId)).toEqual([bob.id]);
    expect(await listPendingInvitations(orgB)).toEqual([]);
    expect((await getSetupProgress(orgB)).hasTeammate).toBe(false);
  });

  it("cannot revoke, change or remove by another organization's ids", async () => {
    const [invite] = await listPendingInvitations(orgA);
    const revoke = await revokeInvitation(orgB, invite!.id, meta);
    expect(revoke).toMatchObject({ ok: false, code: "not_found" });
    const change = await changeMemberRole(orgB, orgA.membershipId, "viewer", meta);
    expect(change).toMatchObject({ ok: false, code: "not_found" });
    const removal = await removeMember(orgB, orgA.membershipId, meta);
    expect(removal).toMatchObject({ ok: false, code: "not_found" });
    expect((await listMembers(orgA))[0]?.role).toBe("owner");
    expect(await listPendingInvitations(orgA)).toHaveLength(1);
  });

  it("updates only its own organization", async () => {
    const input = { ...profile, name: "Renamed B", brandColor: "#112233", timezone: "UTC" };
    await updateOrganization(orgB, input, meta);
    expect((await findTenantBySlug(alice.id, "org-a"))?.organization.name).toBe("org-a");
    expect((await findTenantBySlug(bob.id, "org-b"))?.organization.name).toBe("Renamed B");
    expect((await getSetupProgress(orgB)).hasBrandColor).toBe(true);
    expect((await getSetupProgress(orgA)).hasBrandColor).toBe(false);
  });
});

describe("organizations", () => {
  it("refuses taken and reserved addresses", async () => {
    for (const slug of ["org-a", "api"]) {
      const result = await createOrganization(bob.id, { ...profile, name: "X co", slug }, meta);
      expect(result).toMatchObject({ ok: false, code: "conflict" });
    }
  });
});

describe("invitations", () => {
  it("can be accepted once, by the invited address only", async () => {
    const invitee = await makeUser("carol");
    const invite = await createInvitation(orgA, { email: invitee.email, role: "member" }, meta);
    if (!invite.ok) throw new Error(invite.message);
    const token = invite.data.token;

    expect(await acceptInvitation(bob, token, meta)).toMatchObject({ code: "forbidden" });
    expect(await acceptInvitation({ ...invitee, emailVerified: false }, token, meta)).toMatchObject(
      { code: "forbidden" },
    );

    const both = await Promise.all([
      acceptInvitation(invitee, token, meta),
      acceptInvitation(invitee, token, meta),
    ]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(await getInvitationByToken(token)).toBeNull();
  });

  it("stops working when revoked, expired or replaced", async () => {
    const invitee = await makeUser("dan");
    const invite = () => createInvitation(orgA, { email: invitee.email, role: "viewer" }, meta);
    const first = await invite();
    const second = await invite();
    if (!first.ok || !second.ok) throw new Error("invite failed");
    expect(await getInvitationByToken(first.data.token)).toBeNull();

    await db
      .update(invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitations.id, second.data.id));
    expect(await acceptInvitation(invitee, second.data.token, meta)).toMatchObject({ ok: false });

    const third = await invite();
    if (!third.ok) throw new Error("invite failed");
    await revokeInvitation(orgA, third.data.id, meta);
    expect(await acceptInvitation(invitee, third.data.token, meta)).toMatchObject({ ok: false });
  });

  it("stores a hash, never the token", async () => {
    const result = await createInvitation(orgA, { email: "h@example.test", role: "member" }, meta);
    if (!result.ok) throw new Error(result.message);
    const [row] = await db.select().from(invitations).where(eq(invitations.id, result.data.id));
    expect(row!.tokenHash).not.toContain(result.data.token);
    const logs = await db.select().from(auditLogs);
    expect(JSON.stringify(logs)).not.toContain(result.data.token);
  });
});

describe("roles", () => {
  it("enforces permissions and protects owners", async () => {
    const admin = await join(orgA, "org-a", "admin");
    const viewer = await join(orgA, "org-a", "viewer");

    await expect(
      createInvitation(viewer.ctx, { email: "n@example.test", role: "member" }, meta),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(removeMember(viewer.ctx, orgA.membershipId, meta)).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(await changeMemberRole(admin.ctx, orgA.membershipId, "member", meta)).toMatchObject({
      code: "forbidden",
    });
    expect(await removeMember(admin.ctx, orgA.membershipId, meta)).toMatchObject({
      code: "forbidden",
    });
    expect(await changeMemberRole(orgA, orgA.membershipId, "admin", meta)).toMatchObject({
      code: "conflict",
    });
    expect(await removeMember(orgA, orgA.membershipId, meta)).toMatchObject({ code: "conflict" });
    // Anyone may leave.
    expect(await removeMember(viewer.ctx, viewer.ctx.membershipId, meta)).toMatchObject({
      ok: true,
    });
  });

  it("does not honour a stale role after a demotion", async () => {
    const admin = await join(orgA, "org-a", "admin");
    const member = await join(orgA, "org-a", "member");
    await changeMemberRole(orgA, admin.ctx.membershipId, "viewer", meta);
    // admin.ctx still says "admin"; the service re-reads the role under a lock.
    expect(await removeMember(admin.ctx, member.ctx.membershipId, meta)).toMatchObject({
      code: "forbidden",
    });
  });

  it("keeps one owner when two owners demote each other at once", async () => {
    const owner = await makeUser("erin");
    const first = await makeOrg(owner.id, "org-race");
    const other = await join(first, "org-race", "admin");
    await changeMemberRole(first, other.ctx.membershipId, "owner", meta);
    const second = (await findTenantBySlug(other.user.id, "org-race"))!.ctx;

    await Promise.all([
      changeMemberRole(first, second.membershipId, "member", meta),
      changeMemberRole(second, first.membershipId, "member", meta),
    ]);
    const owners = await db
      .select()
      .from(memberships)
      .where(
        and(eq(memberships.organizationId, first.organizationId), eq(memberships.role, "owner")),
      );
    expect(owners).toHaveLength(1);
  });
});

describe("audit log", () => {
  it("records actions with actor and address", async () => {
    const [entry] = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.organizationId, orgA.organizationId),
          eq(auditLogs.action, "organization.created"),
        ),
      );
    expect(entry).toMatchObject({ actorId: alice.id, ip: "127.0.0.1", userAgent: "vitest" });
  });

  it("cannot be changed or removed", async () => {
    await expect(sqlClient`update audit_logs set action = 'x'`).rejects.toThrow(/append-only/);
    await expect(sqlClient`delete from audit_logs`).rejects.toThrow(/append-only/);
    await expect(sqlClient`truncate audit_logs`).rejects.toThrow(/append-only/);
  });

  it("has row level security on every table", async () => {
    const open = await sqlClient`
      select tablename from pg_tables where schemaname = 'public' and not rowsecurity`;
    expect(open).toEqual([]);
  });
});
