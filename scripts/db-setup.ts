/**
 * Create the database tables and load the current data/jobs.json into them.
 *   DATABASE_URL=postgres://... npm run db:setup
 * Safe to run more than once. The weekly crawl also creates the tables if they are missing.
 * The backup file is loaded only into an empty table: it is older than the database, and must never overwrite it.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasDb, q, setupSchema, upsertJobs } from "../lib/db";
import type { Job } from "../lib/types";

async function main() {
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const root = path.resolve(__dirname, "..");
  await setupSchema(await readFile(path.join(root, "db/schema.sql"), "utf8"));
  const [{ have }] = await q<{ have: number }>("select count(*)::int as have from (select 1 from jobs limit 1) t");
  if (have) {
    console.log("Tables and indexes checked. The database already has jobs, so the backup file was not loaded.");
    return;
  }
  const data = JSON.parse(await readFile(path.join(root, "data/jobs.json"), "utf8")) as { updatedAt: string; jobs: Job[] };
  await upsertJobs(data.jobs.map((j) => ({ ...j, lastSeen: j.lastSeen ?? data.updatedAt, firstSeen: j.firstSeen ?? data.updatedAt })));
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from jobs");
  console.log(`Tables ready. ${n} jobs in the database.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
