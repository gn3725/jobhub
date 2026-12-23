import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isLevel, LEVEL_SQL, levelDescription, levelHeading, levelPath, levelTitle } from "./level";
import { buildLevelIndex, levelFind, levelLinks } from "./levelpages";
import { matches } from "./store";
import type { Job } from "./types";

test("a job's level comes from whole words in its title", () => {
  assert.ok(isLevel("Software Engineering Intern (Summer 2027)", "intern"));
  assert.ok(isLevel("Werkstudent Marketing", "intern"));
  assert.ok(!isLevel("Internal Auditor", "intern"));
  assert.ok(!isLevel("International Sales Manager", "intern"));
  assert.ok(isLevel("Graduate Trainee - Finance", "entry"));
  assert.ok(isLevel("Jr. Data Analyst", "entry"));
  assert.ok(isLevel("Entry-Level Support Specialist", "entry"));
  assert.ok(isLevel("Freshers - Customer Care", "entry"));
  assert.ok(!isLevel("Senior Engineer", "entry"));
  assert.ok(!isLevel("Postgraduate Research Lead", "entry"));
});

test("the partial indexes in db/schema.sql use exactly the page queries, so Postgres can use them", () => {
  const schema = readFileSync("db/schema.sql", "utf8");
  for (const sql of Object.values(LEVEL_SQL)) assert.ok(schema.includes(`where expired_at is null and ${sql};`), sql);
});

test("the level filter works on the backup file too", () => {
  const j = { title: "Summer Intern", expiredAt: undefined, mode: "Onsite", role: "Engineering", country: "India", city: "Pune", skills: [], company: "Acme" } as unknown as Job;
  assert.ok(matches(j, { level: "intern" }));
  assert.ok(!matches(j, { level: "entry" }));
});

test("pages: one worldwide per level plus real countries; India says fresher", () => {
  const ix = buildLevelIndex([
    { level: "entry", country: "India", n: 40 },
    { level: "entry", country: "Worldwide", n: 7 },
    { level: "entry", country: "United States", n: 3 },
    { level: "intern", country: "Germany", n: 12 },
  ]);
  assert.deepEqual(ix.map((p) => `${p.level}:${p.country ?? "*"}:${p.slug}:${p.count}`), ["entry:*::50", "intern:*::12", "entry:India:in-india:40", "intern:Germany:in-germany:12", "entry:United States:in-united-states:3"]);
  const india = levelFind(ix, "entry", "in-india")!;
  assert.equal(levelPath(india), "/entry-level-jobs/in-india");
  assert.equal(levelPath(levelFind(ix, "intern")!), "/internships");
  assert.equal(levelHeading("entry", "India"), "Fresher jobs in India");
  assert.equal(levelHeading("entry", "United States"), "Entry-level jobs in the United States");
  assert.equal(levelHeading("intern", "Germany"), "Internships in Germany");
  assert.equal(levelTitle("entry", 40, "December 2026", "India"), "Fresher jobs in India: 40 openings, entry level (December 2026)");
  assert.equal(levelTitle("intern", 12, "December 2026", "Germany"), "Internships in Germany: 12 openings (December 2026)");
  assert.equal(levelDescription("intern", 12, ["Acme"], "Germany"), "12 open internships and apprenticeships in Germany at Acme. Updated weekly. Apply directly with the employer.");
  // Small pages (under 5) are not linked.
  assert.deepEqual(levelLinks(ix, { level: "entry" }).map((l) => l.href), ["/entry-level-jobs/in-india"]);
  assert.deepEqual(levelLinks(ix, { country: "Germany" }).map((l) => l.name), ["Internships in Germany"]);
  assert.deepEqual(levelLinks(ix, { worldwide: true }).map((l) => l.name), ["Entry-level and fresher jobs", "Internships worldwide"]);
});
