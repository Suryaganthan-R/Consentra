import { defineConfig, devices } from "@playwright/test";
import { E2E_ENV, E2E_PORT } from "./tests/e2e/env";

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${E2E_PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm exec next build && pnpm exec tsx tests/e2e/server.ts",
    url: `http://localhost:${E2E_PORT}/sign-in`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: E2E_ENV,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
