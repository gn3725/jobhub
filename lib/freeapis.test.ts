import { test } from "node:test";
import assert from "node:assert/strict";
import { mapMuse, parseDevIT } from "./sources/portals";

test("mapMuse maps a Muse posting with key points", () => {
  const j = mapMuse({
    id: 123, name: "Senior Data Engineer", contents: "<p><b>What you'll do:</b></p><ul><li>Build pipelines in Python and SQL</li></ul>",
    publication_date: "2026-11-30T10:00:00Z", locations: [{ name: "Flexible / Remote" }], levels: [{ name: "Senior Level" }],
    categories: [{ name: "Data and Analytics" }], company: { name: "Acme" }, refs: { landing_page: "https://www.themuse.com/jobs/acme/senior-data-engineer" },
  } as never)!;
  assert.equal(j.id, "muse-123");
  assert.equal(j.mode, "Remote");
  assert.equal(j.company, "Acme");
  assert.equal(j.source, "The Muse");
  assert.ok(j.skills.includes("Python"));
  assert.equal(j.details?.[0].kind, "Responsibilities");
  assert.equal(mapMuse({ id: 1, name: "x", refs: {} } as never), null);
});

test("parseDevIT reads the DevITjobs XML feed", () => {
  const xml = `<jobs><job id="1"><id>abc-123</id><title><![CDATA[React Developer]]></title><link>https://devitjobs.uk/jobs/acme-react</link>
  <company>Acme Ltd</company><location>London</location><city>London</city><salary>£50,000 - £65,000</salary><pubdate>28.11.2026</pubdate>
  <description><![CDATA[<p>Requirements:</p><ul><li>3 years of React and TypeScript</li></ul>]]></description></job>
  <job><id>2</id><title>No link</title></job></jobs>`;
  const jobs = parseDevIT(xml);
  assert.equal(jobs.length, 1);
  const [j] = jobs;
  assert.equal(j.title, "React Developer");
  assert.equal(j.company, "Acme Ltd");
  assert.equal(j.country, "United Kingdom");
  assert.equal(j.pay, "£50,000 - £65,000");
  assert.equal(j.postedAt.slice(0, 10), "2026-11-28");
  assert.ok(j.skills.includes("React"));
});

import { countCall, indianApiDue, mapIndianApi } from "./sources/portals";

test("mapIndianApi maps an IndianAPI job with key points", () => {
  const j = mapIndianApi({
    id: 7, title: "Software Engineer - Fresher", company: "TechCorp", location: "Bangalore", job_type: "Full Time",
    job_description: "Join our platform team.", role_and_responsibility: "Write Java services\nReview code",
    education_and_skills: "B.Tech in CS\nKnowledge of SQL", apply_link: "https://techcorp.com/careers/se", posted_date: "2026-11-27T02:15:00",
  })!;
  assert.equal(j.id, "inapi-7");
  assert.equal(j.country, "India");
  assert.equal(j.source, "IndianAPI");
  assert.deepEqual(j.details?.map((d) => d.kind), ["Responsibilities", "Requirements"]);
  assert.ok(j.skills.includes("Java"));
  assert.equal(mapIndianApi({ id: 1, title: "x" }), null);
});

test("IndianAPI budget never passes 8 calls a month, 3 days apart", () => {
  let u = null as ReturnType<typeof countCall> | null;
  let calls = 0;
  // Two runs a day for a whole month, plus a few manual runs.
  for (let d = 1; d <= 31; d++) for (const h of ["01:30", "13:30", "15:00"]) {
    const now = `2026-12-${String(d).padStart(2, "0")}T${h}:00.000Z`;
    if (indianApiDue(u, now)) { u = countCall(u, now); calls++; }
  }
  assert.ok(calls <= 8 && calls >= 7, `calls ${calls}`);
  assert.equal(indianApiDue(u, "2027-01-01T01:30:00.000Z"), true);
});

import { mapHimalayas } from "./sources/portals";

test("mapHimalayas copes with null categories and locations", () => {
  const j = mapHimalayas({ title: "Backend Engineer", companyName: "Acme", description: "<p>Node.js and Postgres</p>", categories: null, locationRestrictions: null, pubDate: 1764633600, applicationLink: "https://himalayas.app/companies/acme/jobs/backend" } as never);
  assert.equal(j.country, "Worldwide");
  assert.ok(j.skills.length > 0);
});

import { readCa } from "./db";

test("readCa falls back instead of throwing when the certificate can't be read", () => {
  assert.equal(readCa(undefined), undefined);
  assert.equal(readCa("/x.pem", () => "CERT"), "CERT");
  const err = console.error; console.error = () => {};
  try { assert.equal(readCa("/root/x.pem", () => { throw new Error("EACCES"); }), undefined); } finally { console.error = err; }
});
