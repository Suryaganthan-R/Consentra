import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import postgres from "postgres";
import { E2E_ENV } from "./env";

/**
 * Google sign-in cannot be automated, so tests create the session row Better Auth would have
 * created and set the signed cookie. The application has no test-only login path.
 */
export async function signIn(context: BrowserContext, name: string) {
  const sql = postgres(E2E_ENV.DATABASE_URL, { max: 1 });
  const user = {
    id: randomUUID(),
    name,
    email: `${name.toLowerCase()}-${randomUUID()}@example.test`,
  };
  const token = randomBytes(24).toString("base64url");
  await sql`insert into users (id, name, email, email_verified)
    values (${user.id}, ${user.name}, ${user.email}, true)`;
  await sql`insert into sessions (user_id, token, expires_at)
    values (${user.id}, ${token}, now() + interval '1 day')`;
  await sql.end();
  const signature = createHmac("sha256", E2E_ENV.BETTER_AUTH_SECRET).update(token).digest("base64");
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: encodeURIComponent(`${token}.${signature}`),
      url: E2E_ENV.APP_URL,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  return user;
}

export function watchConsole(page: Page, problems: string[]) {
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`${page.url()} ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
}

/** Fails any test that logs a console error or warning. */
export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      watchConsole(page, problems);
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export async function newPerson(browser: Browser, name: string, problems: string[]) {
  const context = await browser.newContext();
  const user = await signIn(context, name);
  const page = await context.newPage();
  watchConsole(page, problems);
  return { context, page, user };
}

export async function createOrg(page: Page, name: string) {
  await page.goto("/onboarding");
  await page.getByLabel("Organization name").fill(name);
  await page.getByLabel("Industry").selectOption("SaaS");
  await page.getByLabel("Team size").selectOption("1-10");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

export { expect };
