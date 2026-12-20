import { test } from "node:test";
import assert from "node:assert/strict";
import { feedBoard, feedItem, feedPath, feedTitle, parseFeed, rssXml } from "./rss";
import { abs } from "./site";
import type { LiteJob } from "./lite";

const job = {
  id: "greenhouse-1", title: "Data <Engineer>", company: "Acme & Co", city: "Bengaluru", region: "Karnataka", country: "India", mode: "Hybrid",
  role: "Data & AI", type: "Full-time", pay: "INR 20L", postedAt: "2026-12-15T00:00:00.000Z", source: "Greenhouse", url: "https://x", skills: ["Python", "SQL"],
} as unknown as LiteJob;

test("feed addresses keep known filters in one order and drop All", () => {
  assert.equal(feedPath({ country: "India", mode: "Remote", skill: "Python" }), "/rss.xml?mode=Remote&skill=Python&country=India");
  assert.equal(feedPath({ role: "All" }), "/rss.xml");
  assert.deepEqual(parseFeed(new URLSearchParams("country=India&role=All&evil=1&q=%20nurse%20")), { q: "nurse", country: "India" });
});

test("feed titles read like the page", () => {
  assert.equal(feedTitle({ mode: "Remote", skill: "Python" }), "Remote Python jobs");
  assert.equal(feedTitle({ role: "Engineering", place: "Bengaluru", country: "India" }), "Engineering jobs in Bengaluru, India");
  assert.equal(feedTitle({ q: "nurse" }), "Jobs matching “nurse”");
  assert.equal(feedBoard({ skill: "Python", mode: "Remote" }), abs("/?q=Python&mode=Remote"));
});

test("feed items are escaped, link the job page, and never name the source site", () => {
  const item = feedItem(job);
  assert.match(item, /<title>Data &lt;Engineer&gt; at Acme &amp; Co<\/title>/);
  assert.ok(item.includes(`<link>${abs("/jobs/greenhouse-1")}</link>`));
  assert.ok(item.includes("Bengaluru, Karnataka, India · Hybrid · Full-time · INR 20L · Python, SQL"));
  assert.ok(!/greenhouse/i.test(item.replace(/\/jobs\/greenhouse-1/g, "")));
  const xml = rssXml({ country: "India" }, [job], new Date("2026-12-18T00:00:00Z"));
  assert.match(xml, /^<\?xml/);
  assert.ok(xml.includes(`<atom:link href="${abs("/rss.xml?country=India")}" rel="self"`));
  assert.equal(xml.match(/<item>/g)?.length, 1);
});
