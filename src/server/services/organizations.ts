import "server-only";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { fail, ok, type Result } from "@/lib/result";
import type { z } from "zod";
import type { createOrgSchema, updateOrgSchema } from "@/lib/validation";
import { db } from "@/server/db";
import { invitations, memberships, organizations } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import { assertCan, type TenantContext } from "@/server/tenancy";
import { recordAudit } from "./audit";

const RESERVED_SLUGS = new Set(["admin", "api", "app", "portal", "trust", "www", "consentra"]);
const MAX_OWNED_ORGS = 10;

export async function createOrganization(
  userId: string,
  input: z.output<typeof createOrgSchema>,
  meta: RequestMeta,
): Promise<Result<{ slug: string }>> {
  if (RESERVED_SLUGS.has(input.slug)) return fail("conflict", "That address is reserved.");

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ n: count() })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.role, "owner")));
    if ((owned?.n ?? 0) >= MAX_OWNED_ORGS) {
      return fail("conflict", `You can own at most ${MAX_OWNED_ORGS} organizations.`);
    }

    const [org] = await tx
      .insert(organizations)
      .values({ ...input, website: input.website || null })
      .onConflictDoNothing({ target: organizations.slug })
      .returning();
    if (!org) return fail("conflict", "That address is already taken.");

    await tx.insert(memberships).values({ userId, organizationId: org.id, role: "owner" });
    await recordAudit(tx, {
      organizationId: org.id,
      actorId: userId,
      action: "organization.created",
      entityType: "organization",
      entityId: org.id,
      metadata: { slug: org.slug },
      meta,
    });
    return ok({ slug: org.slug });
  });
}

export async function updateOrganization(
  ctx: TenantContext,
  input: z.output<typeof updateOrgSchema>,
  meta: RequestMeta,
): Promise<Result> {
  assertCan(ctx, "org:update");
  return db.transaction(async (tx) => {
    await tx
      .update(organizations)
      .set({ ...input, website: input.website || null, brandColor: input.brandColor || null })
      .where(eq(organizations.id, ctx.organizationId));
    await recordAudit(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "organization.updated",
      entityType: "organization",
      entityId: ctx.organizationId,
      metadata: { fields: Object.keys(input) },
      meta,
    });
    return ok(undefined);
  });
}

export async function listOrganizationsForUser(userId: string) {
  return db
    .select({ name: organizations.name, slug: organizations.slug, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(eq(memberships.userId, userId))
    .orderBy(asc(memberships.createdAt));
}

/** Facts for the first-run checklist, all read from the database. */
export async function getSetupProgress(ctx: TenantContext) {
  const [[members], [pending], [org]] = await Promise.all([
    db
      .select({ n: count() })
      .from(memberships)
      .where(eq(memberships.organizationId, ctx.organizationId)),
    db
      .select({ n: count() })
      .from(invitations)
      .where(
        and(
          eq(invitations.organizationId, ctx.organizationId),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
        ),
      ),
    db.select().from(organizations).where(eq(organizations.id, ctx.organizationId)),
  ]);
  return {
    hasWebsite: Boolean(org?.website),
    hasBrandColor: Boolean(org?.brandColor),
    hasTeammate: (members?.n ?? 0) > 1 || (pending?.n ?? 0) > 0,
  };
}
