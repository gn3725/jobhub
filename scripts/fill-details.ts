// Reads real descriptions for near-empty job pages (lib/filldetails.ts), then refreshes the list of job pages in the
// sitemap. Runs every night from .github/workflows/fill-details.yml:   MINUTES=150 npm run fill-details
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasDb, q, setupSchema } from "../lib/db";
import { fillDetails } from "../lib/filldetails";
import { saveRichStarts } from "../lib/store";

async function main() {
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const minutes = Number(process.env.MINUTES) || 150;
  // Makes the sitemap's index if the weekly crawl hasn't yet.
  await setupSchema(await readFile(path.resolve(__dirname, "../db/schema.sql"), "utf8"));
  const r = await fillDetails({ minutes, log: (m) => console.log(`• ${m}`) });
  const cur = (await q<{ value: string }>("select value from ingest_meta where key = 'data_version'"))[0]?.value;
  if (cur) console.log(`• Sitemap files with described jobs: ${await saveRichStarts(cur)}`);
  console.log(`Filled ${r.filled} job pages`);
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
