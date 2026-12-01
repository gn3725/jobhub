import { test } from "node:test";
import assert from "node:assert/strict";
import { findBoards, mapPinpoint, mapWorkday, parseTeamtailor, workdayPosted } from "./sources/ats";

test("findBoards spots Teamtailor, Pinpoint and Workday boards, and BambooHR home pages", () => {
  const b = findBoards(
    "https://acme.teamtailor.com/jobs/123 https://shopco.pinpointhq.com/en/postings/9 https://walmart.wd5.myworkdayjobs.com/en-US/WalmartExternal/job/Bentonville/X_R1 https://tiny.bamboohr.com/ https://www.teamtailor.com/",
  );
  const keys = b.map((x) => `${x.kind}:${x.id}`);
  for (const k of ["teamtailor:acme", "pinpoint:shopco", "workday:walmart.wd5/WalmartExternal", "bamboohr:tiny"]) assert.ok(keys.includes(k), k);
  assert.ok(!keys.includes("teamtailor:www"));
});

test("parseTeamtailor reads the RSS feed", () => {
  const xml = `<rss><channel><title>Acme Shop - Career</title><item><title>Ecommerce Manager</title><link>https://acme.teamtailor.com/jobs/1-ecommerce-manager</link><guid>1</guid><pubDate>Mon, 30 Nov 2026 10:00:00 +0000</pubDate><description><![CDATA[<h3>What you'll do</h3><ul><li>Grow online sales with SEO and Google Ads</li></ul>]]></description><tt:locations><tt:location><tt:city>Stockholm</tt:city><tt:country>Sweden</tt:country></tt:location></tt:locations></item></channel></rss>`;
  const [j] = parseTeamtailor(xml, "acme");
  assert.equal(j.company, "Acme Shop");
  assert.equal(j.country, "Sweden");
  assert.equal(j.city, "Stockholm");
  assert.ok(j.skills.includes("SEO"));
  assert.equal(j.details?.[0].kind, "Responsibilities");
});

test("mapPinpoint and mapWorkday", () => {
  const p = mapPinpoint({ id: 5, title: "Growth Marketer", url: "https://shopco.pinpointhq.com/postings/5", workplace_type: "remote", location: { country: "United Kingdom" }, compensation_minimum: 40000, compensation_maximum: 50000, compensation_currency: "GBP" }, "shopco");
  assert.equal(p.mode, "Remote");
  assert.equal(p.pay, "GBP 40,000–50,000");
  const w = mapWorkday({ title: "Data Analyst", externalPath: "/job/Bentonville-AR/Data-Analyst_R-123", locationsText: "Bentonville, AR", postedOn: "Posted 3 Days Ago", bulletFields: ["R-123"] }, "walmart.wd5/WalmartExternal", "Walmart");
  assert.equal(w.url, "https://walmart.wd5.myworkdayjobs.com/WalmartExternal/job/Bentonville-AR/Data-Analyst_R-123");
  assert.equal(w.country, "United States");
  assert.equal(w.id, "workday-walmart-R-123");
  const now = Date.parse("2026-12-01T00:00:00Z");
  assert.equal(workdayPosted("Posted 30+ Days Ago", now), "2026-11-01T00:00:00.000Z");
  assert.equal(workdayPosted("Posted Today", now), "2026-12-01T00:00:00.000Z");
});
