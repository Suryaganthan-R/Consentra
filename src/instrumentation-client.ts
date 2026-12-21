import * as Sentry from "@sentry/nextjs";
import { NO_PERSONAL_DATA, scrubEvent } from "./lib/sentry-scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) Sentry.init({ dsn, dataCollection: NO_PERSONAL_DATA, beforeSend: scrubEvent });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
