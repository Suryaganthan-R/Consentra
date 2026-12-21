import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { z } from "zod";
import { env } from "@/env";
import { fail, ok, type Result } from "@/lib/result";
import type { inviteSchema } from "@/lib/validation";
import { db } from "@/server/db";
import { invitations, memberships, organizations, users } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import { assertCan, type TenantContext } from "@/server/tenancy";
import { recordAudit } from "./audit";

export const INVITE_TTL_DAYS = 7;

const sign = (value: string) =>
  createHmac("sha256", env.BETTER_AUTH_SECRET).update(`invite:${value}`).digest("base64url");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export function createInviteToken() {
  const value = randomBytes(32).toString("base64url");
  return `${value}.${sign(value)}`;
}

export function isSignedToken(token: string) {
  const [value, signature, extra] = token.split(".");
  if (!value || !signature || extra !== undefined) return false;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(value));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const pending = (organizationId: string) =>
  and(
    eq(invitations.organizationId, organizationId),
    isNull(invitations.acceptedAt),
    isNull(invitations.revokedAt),
  );

export async function createInvitation(
  ctx: TenantContext,
  input: z.output<typeof inviteSchema>,
  meta: RequestMeta,
): Promise<Result<{ id: string; token: string; organizationName: string }>> {
  assertCan(ctx, "members:invite");
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.organizationId, ctx.organizationId), eq(users.email, input.email)));
    if (existing) return fail("conflict", "That person is already a member.");

    // A new invitation replaces any pending one for the same address.
    await tx
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(and(pending(ctx.organizationId), eq(invitations.email, input.email)));

    const token = createInviteToken();
    const [row] = await tx
      .insert(invitations)
      .values({
        organizationId: ctx.organizationId,
        email: input.email,
        role: input.role,
        tokenHash: hash(token),
        invitedBy: ctx.userId,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000),
      })
      .returning({ id: invitations.id });
    const [org] = await tx
      .select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, ctx.organizationId));
    if (!row || !org) throw new Error("Invitation insert failed");

    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "invitation.created",
      entityType: "invitation",
      entityId: row.id,
      metadata: { role: input.role },
      meta,
    });
    return ok({ id: row.id, token, organizationName: org.name });
  });
}

export async function listPendingInvitations(ctx: TenantContext) {
  assertCan(ctx, "members:invite");
  return db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .where(pending(ctx.organizationId))
    .orderBy(desc(invitations.createdAt));
}

export async function revokeInvitation(
  ctx: TenantContext,
  invitationId: string,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "members:invite");
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(and(pending(ctx.organizationId), eq(invitations.id, invitationId)))
      .returning({ id: invitations.id });
    if (!row) return fail("not_found", "Invitation not found.");
    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "invitation.revoked",
      entityType: "invitation",
      entityId: row.id,
      meta,
    });
    return ok(undefined);
  });
}

/** What the holder of a valid link may see before accepting. */
export async function getInvitationByToken(token: string) {
  if (!isSignedToken(token)) return null;
  const [row] = await db
    .select({
      email: invitations.email,
      role: invitations.role,
      organizationName: organizations.name,
    })
    .from(invitations)
    .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
    .where(
      and(
        eq(invitations.tokenHash, hash(token)),
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, new Date()),
      ),
    );
  return row ?? null;
}

export async function acceptInvitation(
  user: { id: string; email: string; emailVerified: boolean },
  token: string,
  meta: RequestMeta,
): Promise<Result<{ slug: string }>> {
  const invalid = fail("not_found", "This invitation is invalid or has expired.");
  if (!isSignedToken(token)) return invalid;

  return db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.tokenHash, hash(token)),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (!invite) return invalid;
    if (!user.emailVerified || user.email.toLowerCase() !== invite.email) {
      return fail("forbidden", "Sign in with the email address this invitation was sent to.");
    }

    await tx
      .update(invitations)
      .set({ acceptedAt: new Date() })
      .where(eq(invitations.id, invite.id));
    await tx
      .insert(memberships)
      .values({ userId: user.id, organizationId: invite.organizationId, role: invite.role })
      .onConflictDoNothing();
    await recordAudit(tx, {
      organizationId: invite.organizationId,
      actorId: user.id,
      action: "invitation.accepted",
      entityType: "invitation",
      entityId: invite.id,
      meta,
    });
    const [org] = await tx
      .select({ slug: organizations.slug })
      .from(organizations)
      .where(eq(organizations.id, invite.organizationId));
    if (!org) throw new Error("Organization missing");
    return ok({ slug: org.slug });
  });
}
