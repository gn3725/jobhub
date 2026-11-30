import { test } from "node:test";
import assert from "node:assert/strict";
import { mapHimalayas, mapJobicy, mapRemoteOK, mapWWR, parseRss } from "./sources/portals";

test("portal mappers", () => {
  const r = mapRemoteOK({ id: "1", position: "Senior React Developer", company: "Acme &amp; Co", location: "Worldwide", tags: ["react", "typescript"], date: "2026-11-29T10:00:00+00:00", url: "https://remoteOK.com/remote-jobs/1", salary_min: 80000, salary_max: 120000 });
  assert.deepEqual([r.company, r.mode, r.country, r.role, r.pay, r.source], ["Acme & Co", "Remote", "Worldwide", "Engineering", "USD 80,000–120,000", "Remote OK"]);
  assert.ok(r.skills.includes("React"));
  const j = mapJobicy({ id: 5, url: "https://jobicy.com/jobs/5", jobTitle: "Data Analyst", companyName: "B", jobType: ["full-time"], jobGeo: "India", pubDate: "2026-11-28 09:00:00", jobExcerpt: "SQL and Python" });
  assert.deepEqual([j.country, j.type, j.role, j.source], ["India", "Full Time", "Data & AI", "Jobicy"]);
  const h = mapHimalayas({ guid: "g1", title: "Product Designer", companyName: "C", pubDate: 1764400000, applicationLink: "https://himalayas.app/companies/c/jobs/x", locationRestrictions: ["India", "Singapore"] });
  assert.deepEqual([h.country, h.role, h.source], ["India, Singapore", "Design", "Himalayas"]);
});

test("We Work Remotely RSS", () => {
  const xml = `<rss><channel><item><title><![CDATA[Delta Inc: Backend Engineer (Go)]]></title><region>Anywhere in the World</region><category>Back-End Programming</category><link>https://weworkremotely.com/remote-jobs/delta-backend</link><pubDate>Fri, 28 Nov 2026 10:00:00 +0000</pubDate><description>&lt;p&gt;Golang and Kubernetes&lt;/p&gt;</description></item></channel></rss>`;
  const [item] = parseRss(xml);
  const w = mapWWR(item)!;
  assert.deepEqual([w.company, w.title, w.country, w.role, w.source], ["Delta Inc", "Backend Engineer (Go)", "Worldwide", "Engineering", "We Work Remotely"]);
  assert.ok(w.skills.includes("Go") && w.skills.includes("Kubernetes"));
});
