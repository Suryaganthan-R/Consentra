import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { env } from "@/env";
import { db } from "@/server/db";
import * as schema from "@/server/db/schema";
import { requestMeta } from "@/server/request-context";
import { recordAudit } from "@/server/services/audit";

export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "Consentra",
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : {},
  account: { encryptOAuthTokens: true },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  // Rate limiting is applied in the route handler, shared with the rest of the app.
  rateLimit: { enabled: false },
  telemetry: { enabled: false },
  advanced: { database: { generateId: "uuid" } },
  databaseHooks: {
    session: {
      create: {
        after: async (session) => {
          await recordAudit(db, {
            organizationId: null,
            actorId: session.userId,
            action: "auth.signed_in",
            entityType: "session",
            meta: { ip: session.ipAddress ?? null, userAgent: session.userAgent ?? null },
          });
        },
      },
      delete: {
        after: async (session, context) => {
          await recordAudit(db, {
            organizationId: null,
            actorId: session.userId,
            action: "auth.signed_out",
            entityType: "session",
            meta: requestMeta(context?.headers ?? new Headers()),
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
