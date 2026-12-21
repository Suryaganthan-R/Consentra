import "server-only";
import { and, eq } from "drizzle-orm";
import { can, type Permission, type Role } from "@/lib/roles";
import { db, type Db, type Tx } from "./db";
import { memberships, organizations } from "./db/schema";

declare const brand: unique symbol;

/**
 * Proof that the signed-in user belongs to an organization. It can only be built here,
 * from a database lookup, and every tenant service requires one.
 */
export type TenantContext = {
  readonly userId: string;
  readonly organizationId: string;
  readonly membershipId: string;
  readonly role: Role;
  readonly [brand]: true;
};

export type Organization = typeof organizations.$inferSelect;

export class TenantError extends Error {
  constructor(readonly code: "not_found" | "forbidden") {
    super(code);
    this.name = "TenantError";
  }
}

async function find(userId: string, where: ReturnType<typeof eq>, executor: Db | Tx) {
  const [row] = await executor
    .select({ membership: memberships, organization: organizations })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(and(eq(memberships.userId, userId), where))
    .limit(1);
  if (!row) return null;
  const ctx = {
    userId,
    organizationId: row.organization.id,
    membershipId: row.membership.id,
    role: row.membership.role,
  } as TenantContext;
  return { ctx, organization: row.organization };
}

export function findTenantBySlug(userId: string, slug: string, executor: Db | Tx = db) {
  return find(userId, eq(organizations.slug, slug), executor);
}

/** Non-members and unknown organizations get the same answer, so ids cannot be probed. */
export async function requireTenantBySlug(userId: string, slug: string, permission?: Permission) {
  const tenant = await findTenantBySlug(userId, slug);
  if (!tenant) throw new TenantError("not_found");
  if (permission) assertCan(tenant.ctx, permission);
  return tenant;
}

export function assertCan(ctx: TenantContext, permission: Permission) {
  if (!can(ctx.role, permission)) throw new TenantError("forbidden");
}
