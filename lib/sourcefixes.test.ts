import { test } from "node:test";
import assert from "node:assert/strict";
import { findBoards } from "./sources/ats";
import { addDiscovered, boardKey, cleanRegistry, type BoardEntry } from "./boards";
import { fetchOracle, fetchRippling, mapOracle } from "./sources/bigats";
import { getJSON } from "./sources/http";
import { BA_PATHS, fetchArbeitsagentur, mapBa } from "./sources/arbeitsagentur";

const realFetch = globalThis.fetch;
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

test("findBoards: Oracle and Rippling boards; no robots.txt or language codes as Workday sites", () => {
  const keys = findBoards(
    "https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/210 https://ats.rippling.com/acme-inc/jobs/abc " +
      "https://intel.wd1.myworkdayjobs.com/robots.txt https://intel.wd1.myworkdayjobs.com/en-us/External/job/x https://intel.wd1.myworkdayjobs.com/external",
  ).map(boardKey);
  assert.deepEqual(keys.sort(), ["oracle:jpmc.fa.oraclecloud.com/cx_1001", "rippling:acme-inc", "workday:intel.wd1/external"]);
});

test("cleanRegistry drops junk Workday ids and case duplicates; addDiscovered won't add them back", () => {
  const e = (kind: BoardEntry["kind"], id: string): BoardEntry => ({ kind, id, discoveredAt: "2026-12-01" });
  const { reg, dropped } = cleanRegistry([e("workday", "hp.wd5/ExternalCareerSite"), e("workday", "hp.wd5/externalcareersite"), e("workday", "hp.wd5/robots"), e("workday", "intel.wd1/en-us"), e("greenhouse", "Acme"), e("greenhouse", "acme")]);
  assert.equal(dropped, 3);
  assert.deepEqual(reg.map((b) => b.id), ["hp.wd5/ExternalCareerSite", "Acme", "acme"]);
  const add = addDiscovered(reg, [{ kind: "workday", id: "hp.wd5/EXTERNALCAREERSITE" }, { kind: "workday", id: "x.wd1/robots" }, { kind: "oracle", id: "a.fa.oraclecloud.com/CX_1" }], "2026-12-15");
  assert.equal(add.added, 1);
});

test("getJSON waits and retries after 429 Too Many Requests", async () => {
  let calls = 0;
  globalThis.fetch = (async () => (++calls === 1 ? json({}, 429, { "retry-after": "0.01" }) : json({ ok: 1 }))) as typeof fetch;
  try {
    assert.deepEqual(await getJSON("https://acme.wd5.myworkdayjobs.com/x"), { ok: 1 });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Oracle Recruiting Cloud: pages by what came back, maps place, mode and link", async () => {
  const req = (i: number) => ({ Id: 100 + i, Title: `Analyst ${i}`, PostedDate: "2026-12-10", PrimaryLocation: "Mumbai, Maharashtra, India", PrimaryLocationCountry: "IN", WorkplaceTypeCode: i % 2 ? "ORA_HYBRID" : "ORA_ONSITE" });
  const urls: string[] = [];
  globalThis.fetch = (async (u: string) => {
    urls.push(String(u));
    const off = Number(String(u).match(/offset=(\d+)/)?.[1]);
    const n = Math.max(0, Math.min(10, 30 - off));
    return json({ items: [{ TotalJobsCount: 30, requisitionList: Array.from({ length: n }, (_, i) => req(off + i)) }] });
  }) as typeof fetch;
  try {
    const jobs = await fetchOracle("jpmc.fa.oraclecloud.com/CX_1001", "JPMorgan Chase");
    assert.equal(jobs.length, 30);
    assert.equal(urls.length, 3);
    assert.match(urls[0], /recruitingCEJobRequisitions\?.*finder=findReqs;siteNumber=CX_1001,limit=25,offset=0/);
    const j = jobs[1];
    assert.equal(j.url, "https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/101");
    assert.equal(j.mode, "Hybrid");
    assert.equal(j.company, "JPMorgan Chase");
    assert.equal(j.country, "India");
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(mapOracle({ Id: 1 }, "a.fa.oraclecloud.com/X", "A"), null);
});

test("Rippling board list", async () => {
  globalThis.fetch = (async () => json([{ uuid: "u1", name: "Backend Engineer", url: "https://ats.rippling.com/acme/jobs/u1", department: { label: "Engineering" }, workLocation: { label: "Remote (United States)" } }, { uuid: "u2" }])) as typeof fetch;
  try {
    const jobs = await fetchRippling("acme");
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].id, "rippling-u1");
    assert.equal(jobs[0].mode, "Remote");
    assert.equal(jobs[0].source, "Acme careers (Rippling)");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Bundesagentur: moves to the next search path when one answers 403, and reads v6 job places", async () => {
  const paths: string[] = [];
  globalThis.fetch = (async (u: string) => {
    const p = new URL(String(u)).pathname;
    paths.push(p);
    if (!p.endsWith(BA_PATHS[1])) return new Response("No match found for request", { status: 403 });
    return json({ maxErgebnisse: 1, stellenangebote: [{ referenznummer: "10000-1-S", titel: "Koch (m/w/d)", arbeitgeber: "Hotel X", arbeitsorte: [{ ort: "München", region: "Bayern", land: "Deutschland" }] }] });
  }) as typeof fetch;
  try {
    const got: string[] = [];
    const n = await fetchArbeitsagentur(async (jobs) => void got.push(...jobs.map((j) => `${j.title}|${j.city}|${j.region}`)), { parallel: 1 });
    assert.equal(n, 1);
    assert.deepEqual(got, ["Koch (m/w/d)|München|Bavaria"]);
    assert.ok(paths[0].endsWith(BA_PATHS[0]));
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(mapBa({ refnr: "1", titel: "X", arbeitsort: { ort: "Berlin" } })?.city, "Berlin");
});

test("Bundesagentur v6 search results (Dec 2026 shape)", () => {
  const j = mapBa({
    referenznummer: "10000-1209044962-S", hauptberuf: "Hausmeister/in", firma: "TSL Hausmeister & Gartendienst", datumErsteVeroeffentlichung: "2026-12-15",
    stellenlokationen: [{ adresse: { ort: "Bad Kreuznach", region: "RHEINLAND_PFALZ", land: "DEUTSCHLAND" } }],
  });
  assert.equal(j?.title, "Hausmeister/in");
  assert.equal(j?.company, "TSL Hausmeister & Gartendienst");
  assert.equal(j?.city, "Bad Kreuznach");
  assert.equal(j?.region, "Rhineland-Palatinate");
  assert.equal(j?.country, "Germany");
  assert.equal(j?.postedAt.slice(0, 10), "2026-12-15");
  const t = mapBa({ referenznummer: "1", stellenangebotsTitel: "Pflegefachkraft (m/w/d)", hauptberuf: "Pflege", stellenlokationen: [{ adresse: { ort: "Erfurt", region: "THUERINGEN", land: "DEUTSCHLAND" } }] });
  assert.equal(t?.title, "Pflegefachkraft (m/w/d)");
  assert.equal(t?.region, "Thuringia");
});

test("A Workday board bigger than Workday lets us page through is marked partial, so its other jobs aren't closed", async () => {
  const { fetchWorkday, isPartial } = await import("./sources/ats");
  globalThis.fetch = (async (_u: string, init: RequestInit) => {
    const off = JSON.parse(String(init.body)).offset;
    return json({ total: off === 0 ? 5000 : 0, jobPostings: Array.from({ length: 20 }, (_, i) => ({ title: `Job ${off + i}`, externalPath: `/job/x_${off + i}`, bulletFields: [`R${off + i}`] })) });
  }) as typeof fetch;
  try {
    const big = await fetchWorkday("acme.wd5/careers", "Acme", 100);
    assert.equal(big.length, 100);
    assert.ok(isPartial(big));
  } finally {
    globalThis.fetch = realFetch;
  }
});
