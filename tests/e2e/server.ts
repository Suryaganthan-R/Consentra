import { spawn } from "node:child_process";
import { freshDatabase } from "../test-db";
import { E2E_ENV, E2E_PORT } from "./env";

const { stop } = await freshDatabase("e2e");
const server = spawn(`pnpm exec next start --port ${E2E_PORT}`, {
  shell: true,
  stdio: "inherit",
  env: { ...process.env, ...E2E_ENV },
});
server.on("exit", async (code) => {
  await stop();
  process.exit(code ?? 0);
});
