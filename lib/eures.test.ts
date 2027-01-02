import { test } from "node:test";
import assert from "node:assert/strict";
import { euresPlan, fetchEures, mapEures, nutsPlace, type EuresJob } from "./sources/eures";
import { mapKeka } from "./sources/bigats";
import { findBoards } from "./sources/ats";
import { tidyPlace } from "./places";
import sources from "../data/sources.json";

const ad = (over: Partial<EuresJob> = {}): EuresJob => ({
  id: "NzQ1MjQ3MiAxMDI", title: "CAMIONERO", description: "Conducci&oacute;n de cami&oacute;n. Excel.", creationDate: Date.parse("2026-12-05"), locationMap: { ES: ["ES620"] },
  positionScheduleCodes: [], positionOfferingCode: "temporary", employer: { name: "SARAMA SA" }, ...over,
});

test("EURES ads map to a clean place, link to EURES and name the source", () => {
  const j = mapEures(ad(), "es")!;
  assert.equal(j.country, "Spain");
  assert.equal(j.city, "Murcia");
  assert.equal(j.company, "SARAMA SA");
  assert.equal(j.type, "Contract");
  assert.equal(j.url, "https://europa.eu/eures/portal/jv-se/jv-details/NzQ1MjQ3MiAxMDI?lang=en");
  assert.match(j.source, /European Labour Authority/);
  assert.equal(nutsPlace("ITC4C"), "Lombardy");
  assert.equal(nutsPlace(null), undefined);
  assert.equal(mapEures(ad({ locationMap: { EL: [null] } }), "el")!.country, "Greece");
  assert.equal(mapEures(ad({ employer: null }), "es")!.company, "Confidential employer");
  assert.equal(mapEures(ad({ locationMap: { DE: [null], AT: [null], CH: [null], ES: [null] } }), "es"), null, "ads for everywhere are left out");
  for (const [code, cc, country] of [["ES521", "es", "Spain"], ["ES523", "es", "Spain"], ["ES413", "es", "Spain"], ["ES613", "es", "Spain"], ["CH013", "ch", "Switzerland"], ["CH055", "ch", "Switzerland"], ["ITH5", "it", "Italy"], ["BE10", "be", "Belgium"], ["ES424", "es", "Spain"]] as const) {
    const m = mapEures(ad({ locationMap: { [cc.toUpperCase()]: [code] } }), cc)!;
    const t = tidyPlace(m);
    assert.deepEqual([t.city, t.country], [m.city, country], code);
  }
});

test("EURES is read page by page per country, once per job, and stops at the time limit", async () => {
  const real = globalThis.fetch;
  const asked: string[] = [];
  globalThis.fetch = (async (_u: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    asked.push(`${b.locationCodes[0]}${b.page}`);
    const n = b.locationCodes[0] === "ch" ? 70 : 200;
    const jvs = Array.from({ length: Math.max(0, Math.min(50, n - (b.page - 1) * 50)) }, (_, i) => ad({ id: `${b.locationCodes[0]}-${(b.page - 1) * 50 + i}`, locationMap: { [b.locationCodes[0].toUpperCase()]: [null] } }));
    return new Response(JSON.stringify({ jvs }));
  }) as unknown as typeof fetch;
  try {
    let n = 0;
    for await (const part of fetchEures({ countries: [["ch", 5000], ["it", 100]], paceMs: 0 })) n += part.length;
    assert.equal(n, 170);
    assert.deepEqual(asked, ["ch1", "ch2", "it1", "it2"]);
    for await (const _ of fetchEures({ countries: [["ch", 5000]], deadline: Date.now() - 1, paceMs: 0 })) assert.fail("no time left");
  } finally {
    globalThis.fetch = real;
  }
});

test("EURES: the countries missed on Jan 1 2027 go first on Jan 8, and the groups take turns", () => {
  const cfg = sources.eures as unknown as Parameters<typeof euresPlan>[0];
  const order = (d: string) => euresPlan(cfg, Date.parse(d)).map(([c]) => c);
  assert.deepEqual(order("2027-01-08T14:30:00Z").slice(0, 14), ["cz", "fi", "bg", "hr", "lt", "sk", "lu", "lv", "ee", "si", "nl", "ch", "it", "es"]);
  assert.deepEqual(order("2027-01-15T14:30:00Z").slice(0, 12), ["pt", "ie", "el", "dk", "hu", "be", "pl", "no", "ro", "ch", "it", "es"]);
  assert.deepEqual(order("2027-01-22T14:30:00Z"), order("2027-01-08T14:30:00Z"));
  assert.equal(new Set(order("2027-01-08T14:30:00Z")).size, 23);
  assert.deepEqual(euresPlan({ countries: [["ch", 5]] }, 0), [["ch", 5]]);
});

test("Keka careers pages are found in links and map to jobs", () => {
  assert.deepEqual(findBoards("see https://spyneai.keka.com/careers/jobdetails/168551"), [{ kind: "keka", id: "spyneai" }]);
  const j = mapKeka({
    id: 168551, title: "Principal Solution Engineer", description: "<p>Python and SQL</p>", jobLocations: [{ name: "Gurgaon, Haryana", city: "Gurgaon", state: "HR", countryCode: "IN", countryName: "India" }],
    salaryRange: { minimum: 3500000, maximum: 4500000, currency: "INR" }, publishedOn: "2026-10-30T08:17:09.217Z",
  }, "spyneai", "Spyne")!;
  assert.equal(j.country, "India");
  assert.equal(j.region, "Haryana");
  assert.equal(j.pay, "INR 3,500,000–4,500,000");
  assert.ok(j.skills.includes("Python"));
  assert.equal(j.url, "https://spyneai.keka.com/careers/jobdetails/168551");
});

test("Oracle careers sites show the employer's real name, never the code in the address", async () => {
  const { oracleSiteName } = await import("./sources/bigats");
  const { isJunkBoard } = await import("./boards");
  const page = (n: string) => `<meta property="og:site_name" content="${n}"/>`;
  assert.equal(oracleSiteName(page("CIMB Group Malaysia")), "CIMB Group Malaysia");
  assert.equal(oracleSiteName(page("Careers at Findex -")), "Findex");
  assert.equal(oracleSiteName(page("CIMIC Careers")), "CIMIC");
  assert.equal(oracleSiteName(page("Marks &amp; Spencer - Career Site")), "Marks & Spencer");
  assert.equal(oracleSiteName(page("Careers")), undefined);
  assert.equal(oracleSiteName("<html></html>"), undefined);
  assert.ok(isJunkBoard({ kind: "oracle", id: "eabc-test.fa.em2.oraclecloud.com/CX_1" }));
  assert.ok(!isJunkBoard({ kind: "oracle", id: "ejox.fa.ap1.oraclecloud.com/CX_1" }));
});
