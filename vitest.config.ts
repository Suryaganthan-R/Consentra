import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": path("./src"), "server-only": path("./tests/empty.ts") },
  },
  test: {
    include: ["tests/{unit,integration}/**/*.test.ts"],
    globalSetup: "./tests/global-db.ts",
    fileParallelism: false,
    env: {
      APP_ENV: "test",
      APP_URL: "http://localhost:3100",
      BETTER_AUTH_SECRET: "test-only-secret-not-used-anywhere-else-000",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54330/consentra_test",
    },
  },
});
