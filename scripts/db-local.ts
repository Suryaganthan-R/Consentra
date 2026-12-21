import postgres from "postgres";
import { localUrl, startLocalPostgres } from "./pg";

const pg = await startLocalPostgres();
const sql = postgres(localUrl("dev", "postgres"), { max: 1 });
const found = await sql`select 1 from pg_database where datname = 'consentra'`;
if (found.length === 0) await sql`create database consentra`;
await sql.end();
console.log(`Local PostgreSQL is running: ${localUrl("dev", "consentra")}\nPress Ctrl+C to stop.`);

async function stop() {
  await pg.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
