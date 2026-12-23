// Runs against a real Postgres when TEST_DATABASE_URL is set; skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("level pages stay off (no table scan) until their indexes exist", { skip: !url }, async () => {
  const { q, setupSchema, db } = await import("./db");
  const { levelRows, recheckLevelIndexes } = await import("./store");
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  await q(
    "insert into jobs (id,title,company,city,country,mode,role,type,posted_at,source,url) values ('a','Summer Intern','A','Pune','India','Onsite','Engineering','Full Time',now(),'s','u'), ('b','Graduate Trainee','A','Pune','India','Onsite','Finance','Full Time',now(),'s','u'), ('c','Senior Engineer','A','Pune','India','Onsite','Engineering','Full Time',now(),'s','u')",
  );
  await q("drop index jobs_level_intern");
  recheckLevelIndexes();
  assert.deepEqual(await levelRows(), [], "no counts while an index is missing");

  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  recheckLevelIndexes();
  const rows = (await levelRows()).map((r) => `${r.level}:${r.country}:${r.n}`).sort();
  assert.deepEqual(rows, ["entry:India:1", "intern:India:1"]);
  await db().end();
});
