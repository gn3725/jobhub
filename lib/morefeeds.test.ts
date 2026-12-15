import { test } from "node:test";
import assert from "node:assert/strict";
import { gobMode, mapGetOnBoard, mapWorkingNomads } from "./sources/morefeeds";
import { DEVIT_SITES, parseDevIT } from "./sources/portals";

test("mapWorkingNomads maps a remote job and skips ones without a link", () => {
  const j = mapWorkingNomads({
    url: "https://www.workingnomads.com/job/go/2087212/", title: "Senior Vue Developer", company_name: "Acme",
    category_name: "Development", tags: "vuejs,typescript,javascript", location: "Anywhere", pub_date: "2026-12-10T08:12:10-05:00",
    description: "<p>Requirements:</p><ul><li>5 years of TypeScript and Vue</li></ul>",
  })!;
  assert.equal(j.id, "wn-2087212");
  assert.equal(j.source, "Working Nomads");
  assert.equal(j.mode, "Remote");
  assert.equal(j.country, "Worldwide");
  assert.equal(j.role, "Engineering");
  assert.equal(j.postedAt, "2026-12-10T13:12:10.000Z");
  assert.ok(j.skills.includes("TypeScript"));
  assert.equal(mapWorkingNomads({ url: "", title: "x" }), null);
});

test("mapGetOnBoard reads a job, its company and salary", () => {
  const j = mapGetOnBoard({
    id: "senior-backend-acme-santiago",
    attributes: {
      title: "Senior Backend Developer", description: "<p>We build payments.</p>", functions: "<ul><li>Design APIs in Python</li></ul>",
      remote: false, remote_modality: "hybrid", countries: ["Chile"], min_salary: 3000, max_salary: 4000, published_at: 1784217402,
      category_name: "Programming", company: { data: { id: 264, type: "company" } },
    },
    links: { public_url: "https://www.getonbrd.com/jobs/programming/senior-backend-acme-santiago" },
  }, new Map([["264", "Acme"]]))!;
  assert.equal(j.id, "gob-senior-backend-acme-santiago");
  assert.equal(j.company, "Acme");
  assert.equal(j.mode, "Hybrid");
  assert.equal(j.country, "Chile");
  assert.equal(j.pay, "USD 3,000–4,000 a month");
  assert.equal(j.source, "Get on Board");
  assert.equal(j.postedAt, new Date(1784217402 * 1000).toISOString());
  assert.equal(mapGetOnBoard({ id: "x", attributes: { title: "x" }, links: {} }), null);
});

test("gobMode reads Get on Board's remote settings", () => {
  assert.equal(gobMode(true, "fully_remote"), "Remote");
  assert.equal(gobMode(false, "no_remote"), "Onsite");
  assert.equal(gobMode(false, "hybrid"), "Hybrid");
  assert.equal(gobMode(true, ""), "Remote");
});

test("parseDevIT names each sister site and its country", () => {
  const xml = `<jobs><job id="1"><id>abc-123</id><title><![CDATA[Java Entwickler]]></title><link>https://germantechjobs.de/jobs/acme-java</link>
  <company>Acme GmbH</company><city>Berlin</city><pubdate>28.11.2026</pubdate><description><![CDATA[<p>Java</p>]]></description></job></jobs>`;
  const [j] = parseDevIT(xml, DEVIT_SITES[1]);
  assert.equal(j.source, "GermanTechJobs");
  assert.equal(j.country, "Germany");
  assert.ok(j.id.startsWith("gtj-"));
  assert.equal(parseDevIT(xml)[0].source, "DevITjobs UK");
});
