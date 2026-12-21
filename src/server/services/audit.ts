import "server-only";
import type { Tx, Db } from "@/server/db";
import { auditLogs } from "@/server/db/schema";
import type { RequestMeta } from "@/server/request-context";

export type AuditAction =
  | "auth.signed_in"
  | "auth.signed_out"
  | "organization.created"
  | "organization.updated"
  | "invitation.created"
  | "invitation.revoked"
  | "invitation.accepted"
  | "member.role_changed"
  | "member.removed";

export async function recordAudit(
  executor: Db | Tx,
  entry: {
    organizationId: string | null;
    actorId: string | null;
    action: AuditAction;
    entityType: "session" | "organization" | "invitation" | "membership";
    entityId?: string;
    metadata?: Record<string, unknown>;
    meta: RequestMeta;
  },
) {
  const { meta, ...rest } = entry;
  await executor.insert(auditLogs).values({ ...rest, ip: meta.ip, userAgent: meta.userAgent });
}
