import * as Sentry from "@sentry/nextjs";
import { NO_PERSONAL_DATA, scrubEvent } from "./lib/sentry-scrub";

export async function register() {
  // Fails fast at startup when the environment is invalid.
  const { env } = await import("./env");
  if (env.SENTRY_DSN) {
    Sentry.init({ dsn: env.SENTRY_DSN, dataCollection: NO_PERSONAL_DATA, beforeSend: scrubEvent });
  }
}

export const onRequestError = Sentry.captureRequestError;
