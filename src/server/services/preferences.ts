import "server-only";
import { and, eq } from "drizzle-orm";
import { ok } from "@/lib/result";
import { db } from "@/server/db";
import { memberships } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";
import type { TenantContext } from "@/server/tenancy";
import { recordAudit } from "./audit";

const mine = (ctx: TenantContext) =>
  and(eq(memberships.id, ctx.membershipId), eq(memberships.organizationId, ctx.organizationId));

export async function getPreferences(ctx: TenantContext) {
  const [row] = await db
    .select({ emailReminders: memberships.emailReminders })
    .from(memberships)
    .where(mine(ctx));
  return { emailReminders: row?.emailReminders ?? true };
}

export async function setEmailReminders(ctx: TenantContext, enabled: boolean, meta: RequestMeta) {
  await db.update(memberships).set({ emailReminders: enabled }).where(mine(ctx));
  await recordAudit(db, {
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "preferences.updated",
    entityType: "membership",
    entityId: ctx.membershipId,
    metadata: { emailReminders: enabled },
    meta,
  });
  return ok(undefined);
}
