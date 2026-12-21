import { existsSync } from "node:fs";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const LOCAL_PG = { user: "postgres", password: "postgres" };
// Separate ports so tests can run while the development database is up.
export const PORTS = { dev: 54329, test: 54330, e2e: 54331 } as const;
export type Instance = keyof typeof PORTS;

export function localUrl(instance: Instance, database: string) {
  const { user, password } = LOCAL_PG;
  return `postgresql://${user}:${password}@127.0.0.1:${PORTS[instance]}/${database}`;
}

/** Starts a real PostgreSQL 17 server with its data under .local/ (no system install needed). */
export async function startLocalPostgres(name: Instance = "dev") {
  const databaseDir = join(process.cwd(), ".local", `postgres-${name}`);
  const pg = new EmbeddedPostgres({
    ...LOCAL_PG,
    port: PORTS[name],
    databaseDir,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
  });
  if (!existsSync(join(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  return pg;
}
