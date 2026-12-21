import "server-only";
import * as Sentry from "@sentry/nextjs";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { fail, type Result } from "@/lib/result";
import { getSession } from "./auth/session";
import { checkRateLimit, type LimitName } from "./rate-limit";
import { requestMeta, type RequestMeta } from "./request-context";
import { TenantError } from "./tenancy";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>["user"];

/** Shared front door for Server Actions: authenticate, rate-limit, validate, run, hide internals. */
export async function runAction<S extends z.ZodType, T>(
  options: { schema: S; limit?: LimitName },
  input: unknown,
  handler: (data: z.output<S>, user: SessionUser, meta: RequestMeta) => Promise<Result<T>>,
): Promise<Result<T>> {
  try {
    const session = await getSession();
    if (!session) return fail("unauthenticated", "Please sign in again.");
    if (!(await checkRateLimit(options.limit ?? "mutation", session.user.id))) {
      return fail("rate_limited", "Too many requests. Wait a little and try again.");
    }
    const parsed = options.schema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        code: "invalid",
        message: "Check the highlighted fields.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
      };
    }
    return await handler(parsed.data, session.user, requestMeta(await headers()));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof TenantError) {
      return error.code === "forbidden"
        ? fail("forbidden", "You do not have permission to do that.")
        : fail("not_found", "Not found.");
    }
    Sentry.captureException(error);
    console.error(error);
    return fail("unexpected", "Something went wrong. Please try again.");
  }
}
