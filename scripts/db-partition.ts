/**
 * Split the jobs table by country, one step at a time (see docs/split-jobs-by-country.md):
 *   DATABASE_URL=postgres://<the crawler's login>... npm run db:partition -- check | copy | swap | undo | reset | cleanup
 * Easiest from GitHub: Actions > "Split jobs by country" > Run workflow. Never run it while a crawl is running.
 */
import { db, hasDb } from "../lib/db";
import { check, cleanup, copy, reset, swap, undo, type Run } from "../lib/partition";

async function main() {
  const step = process.argv[2];
  const steps = { copy, swap, undo, reset, cleanup };
  if (step !== "check" && !(step in steps)) throw new Error("Say which step: check, copy, swap, undo, reset or cleanup.");
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const client = await db().connect();
  const run: Run = async (text, params = []) => (await client.query(text, params)).rows;
  const log = (m: string) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`);
  try {
    // One at a time, even when started from two places.
    if (!(await run<{ ok: boolean }>("select pg_try_advisory_lock(727001) as ok"))[0].ok) throw new Error("Another run of this script is still going.");
    if (step === "check" || step === "copy") {
      const stop = await check(run, log);
      if (stop.length) throw new Error(stop.join("\n"));
      if (step === "check") return log("Nothing stands in the way of the copy step.");
    }
    await steps[step as keyof typeof steps](run, log);
  } finally {
    client.release(true);
  }
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message.replace(/postgres(ql)?:\/\/\S+/g, "postgres://…") : e);
    process.exit(1);
  },
);
