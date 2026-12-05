// Not part of the site: checks memory and time of the database crawl steps at a given number of jobs,
// using copies of the jobs in data/jobs.json. Usage: DATABASE_URL=postgres://… N=1000000 npx tsx scripts/scale-check.ts
import { readFileSync } from "node:fs";
import type { Job } from "../lib/types";
import { q, setupSchema } from "../lib/db";
import { closeMissing, prune, retidy, saveSeen, skillMonthFromDb, startCrawl, newestJobs, dbSizeMb } from "../lib/ingestdb";
import { tidyPlace } from "../lib/places";
import { refreshSkills } from "../lib/normalize";

const N = Number(process.env.N || 100000);
let peak = 0;
const mem = () => (peak = Math.max(peak, process.memoryUsage().rss));
setInterval(mem, 200).unref();
const step = async <T>(name: string, fn: () => Promise<T>) => {
  const t = Date.now();
  const r = await fn();
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)} s, rss peak ${Math.round(peak / 1048576)} MB`, typeof r === "object" && r && !Array.isArray(r) ? JSON.stringify(r).slice(0, 200) : "");
  return r;
};

async function main() {
  const base: Job[] = JSON.parse(readFileSync("data/jobs.json", "utf8")).jobs;
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  const now = new Date().toISOString();
  await startCrawl();
  await step(`save ${N} jobs`, async () => {
    for (let i = 0; i < N; i += 2000) {
      const batch = Array.from({ length: Math.min(2000, N - i) }, (_, k) => {
        const b = base[(i + k) % base.length];
        return { ...b, id: `${b.id}-${i + k}`, title: `${b.title} ${(i + k) % 997}`, feed: `feed${(i + k) % 5000}`, postedAt: new Date(Date.now() - ((i + k) % 80) * 86400000).toISOString() };
      });
      await saveSeen(batch, now);
    }
  });
  console.log(`db size ${await dbSizeMb()} MB`);
  await q("vacuum analyze jobs");
  // Next crawl sees 70%.
  const later = new Date(Date.now() + 3600000).toISOString();
  await startCrawl();
  await step("mark 70% seen", () => q("insert into ingest_seen select id from jobs where abs(hashtext(id)) % 10 < 7"));
  await step("close missing", () => closeMissing(Array.from({ length: 500 }, (_, i) => `feed${i}`), later, 21, 600).then((c) => ({ ...c, toVerify: c.toVerify.length })));
  await step("retidy", () => retidy("x" + Date.now(), (j) => ({ ...tidyPlace(j), skills: refreshSkills(j) })));
  await step("prune", () => prune(later, { maxAgeDays: 90, keepExpiredDays: 30, max: N }));
  await step("vacuum", () => q("vacuum (analyze) jobs"));
  await step("skill month", () => skillMonthFromDb().then((m) => ({ jobs: m.jobs, skills: Object.keys(m.skills).length })));
  await step("newest 3000", () => newestJobs(3000).then((j) => j.length));
  for (const sql of [
    "select count(*) from jobs where expired_at is null",
    "select id from jobs where expired_at is null or expired_at > now() - interval '30 days' order by posted_at desc, id limit 10000 offset " + Math.max(0, N - 10000),
    "select count(*) from jobs where expired_at is null and fts @@ (to_tsquery('english', 'ruby:*ABC') || to_tsquery('simple', 'ruby:*ABC'))",
    "select country, count(*) from jobs where expired_at is null group by country",
  ]) await step(sql.slice(0, 70), () => q(sql).then((r) => r.length));
  console.log(`db size ${await dbSizeMb()} MB; table+indexes`, (await q("select pg_size_pretty(pg_total_relation_size('jobs')) as t, pg_size_pretty(pg_relation_size('jobs')) as heap"))[0]);
}
main();
