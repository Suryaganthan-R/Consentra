import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { auth } from "@/server/auth/auth";
import { db, sqlClient } from "@/server/db";
import { accounts, auditLogs, sessions } from "@/server/db/schema";

afterAll(() => sqlClient.end());

// Drives Better Auth's own persistence, the same calls a Google callback makes.
describe("auth storage", () => {
  it("creates a user, account and database session, and audits sign-in and sign-out", async () => {
    const { internalAdapter } = await auth.$context;
    const email = `google-${randomUUID()}@example.test`;
    const { user } = await internalAdapter.createOAuthUser(
      { name: "Gita", email, emailVerified: true },
      { providerId: "google", accountId: randomUUID() },
    );
    expect(await db.select().from(accounts).where(eq(accounts.userId, user.id))).toHaveLength(1);

    const session = await internalAdapter.createSession(user.id);
    expect(await db.select().from(sessions).where(eq(sessions.userId, user.id))).toHaveLength(1);

    await internalAdapter.deleteSession(session.token);
    expect(await db.select().from(sessions).where(eq(sessions.userId, user.id))).toHaveLength(0);

    const actions = await db.select().from(auditLogs).where(eq(auditLogs.actorId, user.id));
    expect(actions.map((a) => a.action).sort()).toEqual(["auth.signed_in", "auth.signed_out"]);
  });
});
