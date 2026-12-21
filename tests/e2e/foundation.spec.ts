import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { createOrg, expect, newPerson, signIn, test } from "./fixtures";

async function expectAccessible(page: Page) {
  // Let entrance animations finish so contrast is measured on the final colours.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(
      (v) =>
        `${v.id} ${page.url()}: ${v.nodes.map((n) => n.html + " " + n.failureSummary).join(" | ")}`,
    ),
  ).toEqual([]);
}

test("protected pages require sign-in and send security headers", async ({ page }) => {
  const response = await page.goto("/o/anything");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fo%2Fanything/);
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("'nonce-");
  expect(headers["strict-transport-security"]).toContain("max-age=");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("camera=()");
  await expectAccessible(page);
});

test("the Google button starts the OAuth flow", async ({ page }) => {
  let target = "";
  await page.route("https://accounts.google.com/**", (route) => {
    target = route.request().url();
    return route.fulfill({ contentType: "text/html", body: "<title>Google</title>" });
  });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => target).toContain("client_id=e2e-client-id");
  expect(new URL(target).searchParams.get("redirect_uri")).toBe(
    "http://localhost:3100/api/auth/callback/google",
  );
});

test("onboard, edit the organization, invite a teammate and sign out", async ({
  page,
  context,
  browser,
  consoleProblems,
}) => {
  await signIn(context, "Asha");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/onboarding/);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByText("Choose an industry")).toBeVisible();

  await createOrg(page, "Flow Labs");
  await expect(page.getByText("1 of 4 steps done")).toBeVisible();
  await expectAccessible(page);

  // Keyboard shortcut, then the settings form.
  await page.keyboard.press("g");
  await page.keyboard.press("s");
  await expect(page.getByRole("heading", { name: "Organization" })).toBeVisible();
  await page.getByLabel("Website").fill("https://flowlabs.example");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Website")).toHaveValue("https://flowlabs.example");
  await expectAccessible(page);

  // Command palette.
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Type a command or search…").fill("Team");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Team", exact: true })).toBeVisible();
  await expect(page.getByText("No pending invitations")).toBeVisible();

  const guest = await newPerson(browser, "Ravi", consoleProblems);
  await page.getByLabel("Email").fill(guest.user.email);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  const link = await page.getByTestId("invite-link").innerText();
  await expectAccessible(page);

  await guest.page.goto(link);
  await guest.page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(guest.page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await guest.page.goto("/o/flow-labs/settings");
  await expect(guest.page.getByLabel("Organization name")).toBeDisabled();

  await page.reload();
  await expect(page.getByText(guest.user.email)).toBeVisible();
  await page.getByLabel("Role for Ravi").selectOption("viewer");
  await expect(page.getByText("Role updated")).toBeVisible();
  await guest.context.close();

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/o/flow-labs");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("another organization's pages cannot be opened", async ({ browser }) => {
  const problems: string[] = [];
  const owner = await newPerson(browser, "Owner", problems);
  await createOrg(owner.page, "Private Co");
  const outsider = await newPerson(browser, "Outsider", []);
  for (const path of ["", "/settings", "/settings/team"]) {
    await outsider.page.goto(`/o/private-co${path}`);
    await expect(outsider.page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(outsider.page.getByText("Private Co")).toHaveCount(0);
  }
  expect(problems).toEqual([]);
  await owner.context.close();
  await outsider.context.close();
});

for (const scheme of ["light", "dark"] as const) {
  test(`fits a 375px screen and is accessible in ${scheme} mode`, async ({ page, context }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await signIn(context, "Mobile");
    await createOrg(page, `Phone ${scheme}`);
    const base = `/o/phone-${scheme}`;
    for (const path of ["", "/settings", "/settings/team"]) {
      await page.goto(base + path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await expectAccessible(page);
    }
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
}
