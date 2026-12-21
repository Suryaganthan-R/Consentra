import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

const schema = z
  .object({
    APP_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.url(),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    UPSTASH_REDIS_REST_URL: optional,
    UPSTASH_REDIS_REST_TOKEN: optional,
    RESEND_API_KEY: optional,
    EMAIL_FROM: optional,
    SENTRY_DSN: optional,
    INNGEST_EVENT_KEY: optional,
    INNGEST_SIGNING_KEY: optional,
    // Publishes the privacy policy and terms; they need a real legal entity to name.
    LEGAL_ENTITY_NAME: optional,
    LEGAL_ADDRESS: optional,
    CONTACT_EMAIL: optional,
  })
  .superRefine((env, ctx) => {
    const pairs = [
      ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
      ["RESEND_API_KEY", "EMAIL_FROM"],
      ["INNGEST_EVENT_KEY", "INNGEST_SIGNING_KEY"],
    ] as const;
    for (const [a, b] of pairs) {
      if (Boolean(env[a]) !== Boolean(env[b])) {
        ctx.addIssue({ code: "custom", path: [env[a] ? b : a], message: `Set both ${a} and ${b}` });
      }
    }
    if (env.APP_ENV !== "production") return;
    for (const key of [...pairs.flat(), "SENTRY_DSN"] as const) {
      if (!env[key])
        ctx.addIssue({ code: "custom", path: [key], message: "Required in production" });
    }
  });

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse({
    ...source,
    // A Vercel production deployment always gets the strict rules.
    APP_ENV: source.VERCEL_ENV === "production" ? "production" : source.APP_ENV,
  });
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
