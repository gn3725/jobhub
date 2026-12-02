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
