import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { canChangeRole, type Role } from "@/lib/roles";
import { fail, ok, type Result } from "@/lib/result";
import { db, type Tx } from "@/server/db";
import { memberships, tasks, users } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import { assertCan, TenantError, type TenantContext } from "@/server/tenancy";
import { recordAudit } from "./audit";

export async function listMembers(ctx: TenantContext) {
  assertCan(ctx, "members:read");
  return db
    .select({
      membershipId: memberships.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.organizationId, ctx.organizationId))
    .orderBy(asc(memberships.createdAt));
}

/**
 * Locks the organization's memberships so two concurrent changes cannot remove the last owner,
 * and re-reads the actor's role so a just-demoted user cannot act on a stale one.
 */
async function loadForChange(tx: Tx, ctx: TenantContext, membershipId: string) {
  const rows = await tx
    .select()
    .from(memberships)
    .where(eq(memberships.organizationId, ctx.organizationId))
    .orderBy(asc(memberships.id))
    .for("update");
  const actor = rows.find((r) => r.id === ctx.membershipId);
  if (!actor) throw new TenantError("forbidden");
  return {
    actorRole: actor.role,
    target: rows.find((r) => r.id === membershipId),
    owners: rows.filter((r) => r.role === "owner").length,
  };
}

const inOrg = (ctx: TenantContext, membershipId: string) =>
  and(eq(memberships.id, membershipId), eq(memberships.organizationId, ctx.organizationId));

export async function changeMemberRole(
  ctx: TenantContext,
  membershipId: string,
  role: Role,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "members:manage");
  return db.transaction(async (tx) => {
    const { actorRole, target, owners } = await loadForChange(tx, ctx, membershipId);
    if (!target) return fail("not_found", "Member not found.");
    if (!canChangeRole(actorRole, target.role, role)) {
      return fail("forbidden", "You cannot make this change.");
    }
    if (target.role === "owner" && role !== "owner" && owners === 1) {
      return fail("conflict", "An organization needs at least one owner.");
    }
    await tx.update(memberships).set({ role }).where(inOrg(ctx, membershipId));
    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.role_changed",
      entityType: "membership",
      entityId: membershipId,
      metadata: { from: target.role, to: role },
      meta,
    });
    return ok(undefined);
  });
}

/** Removes a member. Anyone may remove themselves (leave), except the last owner. */
export async function removeMember(
  ctx: TenantContext,
  membershipId: string,
  meta: RequestMeta,
): Promise<Result> {
  const leaving = membershipId === ctx.membershipId;
  if (!leaving) assertCan(ctx, "members:manage");
  return db.transaction(async (tx) => {
    const { actorRole, target, owners } = await loadForChange(tx, ctx, membershipId);
    if (!target) return fail("not_found", "Member not found.");
    if (!leaving && !canChangeRole(actorRole, target.role, null)) {
      return fail("forbidden", "You cannot remove this member.");
    }
    if (target.role === "owner" && owners === 1) {
      return fail("conflict", "An organization needs at least one owner.");
    }
    const [removed] = await tx
      .delete(memberships)
      .where(inOrg(ctx, membershipId))
      .returning({ userId: memberships.userId });
    if (removed) {
      // Someone who has left cannot stay responsible for work.
      await tx
        .update(tasks)
        .set({ assigneeId: null, lastRemindedOn: null })
        .where(
          and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.assigneeId, removed.userId)),
        );
    }
    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.removed",
      entityType: "membership",
      entityId: membershipId,
      metadata: { role: target.role, self: leaving },
      meta,
    });
    return ok(undefined);
  });
}
