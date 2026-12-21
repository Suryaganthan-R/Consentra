import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { env } from "@/env";

export const emailEnabled = Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

/** Returns false when email is not configured or the provider rejected the message. */
export async function sendEmail(message: { to: string; subject: string; react: ReactElement }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const { error } = await new Resend(env.RESEND_API_KEY).emails.send({
    from: env.EMAIL_FROM,
    ...message,
  });
  if (error) Sentry.captureMessage(`Email send failed: ${error.name}`);
  return !error;
}
