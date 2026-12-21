import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { localUrl, startLocalPostgres } from "../scripts/pg";

/** A new, empty database with every migration applied. Returns a function that stops the server. */
export async function freshDatabase(instance: "test" | "e2e") {
  const pg = await startLocalPostgres(instance);
  const database = `consentra_${instance}`;
  const admin = postgres(localUrl(instance, "postgres"), { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${database} with (force)`);
  await admin.unsafe(`create database ${database}`);
  await admin.end();

  const url = localUrl(instance, database);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  await sql.end();
  return { url, stop: () => pg.stop() };
}
