// Works out the website's site-wide counts (totals, per field, per place, sitemap starts) and saves them in
// ingest_meta, the same step the weekly crawl runs at its end. For a run between crawls, e.g. right after a deploy:
// the "Save site counts" workflow (Actions tab, Run workflow). Changes no jobs.
import { hasDb, q } from "../lib/db";
import { saveSiteStats } from "../lib/store";

async function main() {
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const started = Date.now();
  const cur = (await q<{ value: string }>("select value from ingest_meta where key = 'data_version'"))[0]?.value;
  const version = cur || new Date().toISOString();
  const st = await saveSiteStats(version, process.env.RECOUNT !== "true");
  if (!cur) await q("insert into ingest_meta (key, value) values ('data_version', $1) on conflict (key) do nothing", [version]);
  console.log(`Saved site counts for ${version} in ${Math.round((Date.now() - started) / 1000)} s: ${st.saved.join(", ")}`);
  if (st.failed.length) throw new Error(`Could not save: ${st.failed.join(", ")}`);
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
