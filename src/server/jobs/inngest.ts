import "server-only";
import { createElement } from "react";
import { cron, Inngest } from "inngest";
import { env } from "@/env";
import TaskReminderEmail from "@/emails/task-reminder";
import { emailEnabled, sendEmail } from "@/server/email/send";
import { sendTaskReminders, type Digest } from "@/server/services/reminders";

export const inngest = new Inngest({
  id: "consentra",
  // Unsigned requests are accepted only by `next dev`, never by a deployed build.
  isDev: process.env.NODE_ENV === "development",
  eventKey: env.INNGEST_EVENT_KEY,
  signingKey: env.INNGEST_SIGNING_KEY,
});

function deliver(digest: Digest) {
  const count = digest.tasks.length;
  return sendEmail({
    to: digest.to,
    subject: `${count} ${count === 1 ? "task needs" : "tasks need"} attention in ${digest.organizationName}`,
    react: createElement(TaskReminderEmail, { ...digest, appUrl: env.APP_URL }),
  });
}

const taskReminders = inngest.createFunction(
  { id: "task-reminders", triggers: [cron("TZ=Asia/Kolkata 0 9 * * *")] },
  async ({ step }) => {
    // Without email configured nothing is marked as reminded.
    if (!emailEnabled) return { skipped: "email is not configured" };
    return step.run("send", () => sendTaskReminders(deliver));
  },
);

export const functions = [taskReminders];
