import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

export async function expectAccessible(page: Page) {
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
