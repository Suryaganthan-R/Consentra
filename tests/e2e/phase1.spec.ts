import type { Page } from "@playwright/test";
import { expectAccessible } from "./accessibility";
import { createOrg, expect, signIn, test } from "./fixtures";

async function noSideScroll(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

/** Scrolls through the page so everything that appears on scroll has appeared. */
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(30);
  }
}

async function answerEverything(page: Page, choice: string) {
  const topics = page.getByRole("navigation", { name: "Topics" }).getByRole("button");
  const total = await topics.count();
  for (let t = 0; t < total; t++) {
    await topics.nth(t).click();
    for (let i = 0; i < (await page.locator("fieldset").count()); i++) {
      const field = page.locator("fieldset").nth(i);
      // Scope questions only offer Yes and No.
      const option = (await field.getByText(choice, { exact: true }).count()) ? choice : "Yes";
      await field.getByText(option, { exact: true }).click();
    }
  }
}

test("assess, resume, see the score, work the tasks and retake", async ({ page, context }) => {
  test.setTimeout(180_000);
  await signIn(context, "Meera");
  await createOrg(page, "Phase One");
  await expect(page.getByText("No score yet")).toBeVisible();
  await expectAccessible(page);

  await page.keyboard.press("g");
  await page.keyboard.press("a");
  await page.getByRole("button", { name: "Start assessment" }).click();
  await expect(page.getByText(/^0 of \d+ answered$/)).toBeVisible();
  // Keyboard: focus the first answer and choose it with Space.
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(/^1 of \d+ answered$/)).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^1 of \d+ answered$/)).toBeVisible();
  await expectAccessible(page);

  await answerEverything(page, "No");
  await page.getByRole("button", { name: "Finish and see score" }).click();
  await expect(page.getByRole("heading", { name: "Assessment result" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Readiness score \d+ out of 100/ })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Open task plan" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "New task" }).click();
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText("Enter at least 3 characters")).toBeVisible();
  await page.getByLabel("Title").fill("Brief the team");
  await page.getByLabel("Assignee").last().selectOption({ label: "Meera" });
  await page.getByLabel("Due date").fill("2020-01-01");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("link", { name: "Brief the team" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search tasks" }).fill("brief");
  await expect(page.getByRole("row")).toHaveCount(2);
  await expect(page.getByText(/Overdue:/)).toBeVisible();

  await page.getByRole("button", { name: "Board" }).click();
  await page.getByLabel("Status of Brief the team").selectOption("in_progress");
  await expect(
    page.getByRole("region", { name: "In progress" }).getByText("Brief the team"),
  ).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Brief the team" }).click();
  await page.getByLabel("New comment").fill("Booked for Friday");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(page.getByText("Booked for Friday")).toBeVisible();
  await page.getByLabel("Status").selectOption("done");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("This task is done")).toBeVisible();
  await expect(page.getByText("Meera completed this task")).toBeVisible();
  await expectAccessible(page);

  await page.goto("/o/phase-one/assessment");
  await page.getByRole("button", { name: "Retake" }).click();
  await expect(page.getByRole("button", { name: "Finish and see score" })).toBeEnabled();
  await answerEverything(page, "Yes");
  await page.getByRole("button", { name: "Finish and see score" }).click();
  await expect(page.getByRole("img", { name: "Readiness score 100 out of 100" })).toBeVisible();

  await page.goto("/o/phase-one");
  await expect(page.getByRole("heading", { name: "Score history" })).toBeVisible();
  await expect(page.locator(".recharts-line-curve")).toBeVisible();
  await expect(page.getByText("0 open · 0 overdue")).toBeVisible();
  await expectAccessible(page);

  await page.goto("/o/phase-one/settings");
  const reminders = page.getByLabel("Email me about my tasks that are due soon or overdue");
  await reminders.uncheck();
  await expect(page.getByText("Reminders off")).toBeVisible();
  await page.reload();
  await expect(reminders).not.toBeChecked();

  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["", "/assessment", "/tasks", "/settings"]) {
      await page.goto(`/o/phase-one${path}`);
      await noSideScroll(page);
    }
  }
});

test("public pages are accessible and fit small screens", async ({ page }) => {
  test.setTimeout(180_000);
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/pricing", "/security", "/privacy", "/terms"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await scrollThrough(page);
      await noSideScroll(page);
    }
  }
  await page.goto("/");
  await expect(page.getByText("₹2,999")).toBeVisible();
  await expect(page.getByText("13 May 2027")).toBeVisible();
  await page.getByRole("link", { name: "Start free assessment" }).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("reduced motion shows everything without scroll effects", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Prove" })).toBeVisible();
  await scrollThrough(page);
  await expectAccessible(page);
  await page.goto("/security");
  await expectAccessible(page);
});
