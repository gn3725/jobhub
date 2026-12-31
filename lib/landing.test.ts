import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIndex, byRegion, byWhat, byWhere, canonCity, citySlug, countOf, facetDescription, facetFaq, facetHeading, facetPath, facetTitle, indexablePages, isCity, jobLinks, MIN_LANDING_JOBS, placeAt, regionOfCity, regionWord, topCities, topRegions } from "./landing";
import { matches } from "./store";
import type { PlaceRow } from "./store";

const row = (key: string, country: string, city: string, n: number, region: string | null = null): PlaceRow => ({ key, country, city, region, n });

const roles = [
  row("Engineering", "India", "Bengaluru", 30, "Karnataka"),
  row("Engineering", "India", "Bangalore", 12, "Karnataka"),
  row("Data & AI", "India", "Bengaluru", 6, "Karnataka"),
  row("Design", "India", "Pune", 2, "Maharashtra"),
  row("Engineering", "India", "Remote", 40),
  row("Engineering", "India", "Karnataka", 3, "Karnataka"),
  row("Other", "India", "Bengaluru", 9, "Karnataka"),
  row("Engineering", "—", "Almaty", 20),
  row("Engineering", "Germany", "München", 7, "Bavaria"),
];
const skills = [
  row("Python", "India", "Bengaluru", 8, "Karnataka"),
  row("Python", "India", "Bangalore", 3, "Karnataka"),
  row("Python", "India", "Pune", 1),
  row("Python", "Germany", "Munich", 4),
  row("Not a skill", "India", "Bengaluru", 50),
];
const ix = buildIndex(roles, skills);

test("city spellings merge into one page", () => {
  assert.equal(canonCity("Bangalore"), "Bengaluru");
  assert.equal(citySlug("Bangalore"), "bengaluru");
  assert.equal(citySlug("São Paulo"), "sao-paulo");
  assert.equal(citySlug("München"), "munich");
  const blr = ix.cityBy.get("india/bengaluru")!;
  assert.equal(blr.name, "Bengaluru");
  assert.deepEqual(blr.spellings, ["Bangalore", "Bengaluru"]);
  assert.equal(blr.count, 30 + 12 + 6 + 9);
  assert.equal(blr.region, "Karnataka");
});

test("remote, states, unknown countries and countries are not cities", () => {
  assert.equal(isCity("Remote", "India", null), false);
  assert.equal(isCity("Karnataka", "India", "Karnataka"), false);
  assert.equal(isCity("Almaty", "—", null), false);
  assert.equal(isCity("India", "India", null), false);
  assert.equal(isCity("Pune", "India", null), true);
  assert.equal(ix.cityBy.has("india/remote"), false);
  assert.equal(ix.cityBy.has("india/karnataka"), false);
});

test("combination counts", () => {
  const blr = ix.cityBy.get("india/bengaluru")!;
  assert.equal(countOf(ix, { role: "Engineering", country: "India", city: blr }), 42);
  assert.equal(countOf(ix, { role: "Engineering", country: "India" }), 30 + 12 + 40 + 3);
  assert.equal(countOf(ix, { skill: "Python", country: "India", city: blr }), 11);
  assert.equal(countOf(ix, { skill: "Python" }), 16);
  assert.equal(countOf(ix, { role: "Other", country: "India" }), 0, "the catch-all field gets no combo pages");
  assert.equal(countOf(ix, { skill: "Not a skill" }), 0);
});

test("only pages with enough jobs are indexable", () => {
  const paths = indexablePages(ix, MIN_LANDING_JOBS).map((p) => p.path);
  assert.ok(paths.includes("/jobs/in/india/bengaluru"));
  assert.ok(paths.includes("/jobs/role/engineering/in/india/bengaluru"));
  assert.ok(paths.includes("/jobs/role/data-ai/in/india/bengaluru"));
  assert.ok(paths.includes("/jobs/skill/python/in/india/bengaluru"));
  assert.ok(paths.includes("/jobs/skill/python"));
  assert.ok(paths.includes("/jobs/in/germany/munich"));
  assert.ok(!paths.includes("/jobs/in/india/pune"), "Pune has 2 jobs");
  assert.ok(!paths.includes("/jobs/skill/python/in/germany/munich"), "4 jobs");
  assert.ok(!paths.includes("/jobs/in/india"), "plain country pages are already in pages.xml");
  assert.ok(!paths.includes("/jobs/role/engineering"), "plain field pages are already in pages.xml");
  for (const p of indexablePages(ix, MIN_LANDING_JOBS)) assert.ok(p.count >= MIN_LANDING_JOBS);
});

test("links between pages", () => {
  const blr = ix.cityBy.get("india/bengaluru")!;
  assert.deepEqual(topCities(ix, "India").map((c) => c.href), ["/jobs/in/india/bengaluru"]);
  assert.deepEqual(byWhat(ix, "role", { country: "India", city: blr }).map((l) => l.name), ["Engineering jobs in Bengaluru", "Data & AI jobs in Bengaluru"]);
  assert.deepEqual(byWhere(ix, { role: "Engineering" }).map((l) => l.href), ["/jobs/role/engineering/in/india", "/jobs/role/engineering/in/germany"]);
  assert.deepEqual(byWhere(ix, { skill: "Python" }, "India").map((l) => l.href), ["/jobs/skill/python/in/india/bengaluru"]);
});

test("a job page links to the landing pages it belongs to", () => {
  const job = { role: "Engineering", skills: ["Python", "Go"], city: "Bangalore", country: "India", region: "Karnataka" };
  assert.deepEqual(jobLinks(ix, job).map((l) => l.href), [
    "/jobs/role/engineering/in/india/bengaluru",
    "/jobs/in/india/bengaluru",
    "/jobs/in/india/karnataka",
    "/jobs/role/engineering/in/india",
    "/jobs/skill/python/in/india/bengaluru",
    "/jobs/skill/python/in/india",
  ]);
  assert.deepEqual(jobLinks(ix, { ...job, city: "Pune", region: "Maharashtra" }).map((l) => l.href), ["/jobs/role/engineering/in/india", "/jobs/skill/python/in/india"]);
  assert.deepEqual(jobLinks(ix, { ...job, country: "—" }), []);
});

test("titles, descriptions and questions use the page's own numbers", () => {
  const blr = ix.cityBy.get("india/bengaluru")!;
  const f = { skill: "Python", country: "India", city: blr };
  assert.equal(facetPath(f), "/jobs/skill/python/in/india/bengaluru");
  assert.equal(facetHeading(f), "Python jobs in Bengaluru");
  const dec = new Date("2026-12-25T00:00:00Z");
  assert.equal(facetTitle(f, 11, dec), "Python jobs in Bengaluru, India: 11 openings (December 2026)");
  assert.equal(facetTitle({ country: "India", city: blr }, 1, dec), "Jobs in Bengaluru, India: 1 opening (December 2026)");
  const stats = { companies: [{ name: "Acme", count: 5 }, { name: "Globex", count: 4 }, { name: "Initech", count: 2 }], modes: { Onsite: 6, Hybrid: 3, Remote: 2 }, skills: [{ name: "Python", count: 11 }, { name: "SQL", count: 4 }], withPay: 3 };
  assert.equal(facetDescription(f, 11, stats), "11 open Python jobs in Bengaluru, India at Acme, Globex and Initech. 45% remote or hybrid. Updated weekly. Apply directly with the employer.");
  const faq = facetFaq(f, 11, stats);
  assert.equal(faq[0].q, "How many Python jobs are open in Bengaluru?");
  assert.match(faq[1].a, /^Acme \(5\), Globex \(4\) and Initech \(2\)/);
  assert.equal(faq.find((x) => x.q.startsWith("What skills"))!.a, "The skills named most often are SQL.");
});

test("search filters for a city match every spelling, and skills", () => {
  const job = { title: "Dev", company: "A", city: "Bangalore", country: "India", role: "Engineering", skills: ["Python"], mode: "Onsite" } as never;
  assert.equal(matches(job, { cities: ["Bangalore", "Bengaluru"], skill: "Python" }), true);
  assert.equal(matches(job, { cities: ["Pune"] }), false);
  assert.equal(matches(job, { skill: "Go" }), false);
});

test("states get pages next to cities, without clashing with city names", () => {
  const ka = ix.regionBy.get("india/karnataka")!;
  assert.equal(ka.name, "Karnataka");
  assert.equal(ka.count, 30 + 12 + 6 + 9 + 3, "every job in the state, including ones with no city");
  assert.equal(facetPath({ country: "India", region: ka }), "/jobs/in/india/karnataka");
  assert.equal(facetTitle({ country: "India", region: ka }, 60, new Date("2026-12-25T00:00:00Z")), "Jobs in Karnataka, India: 60 openings (December 2026)");
  assert.equal(countOf(ix, { role: "Engineering", country: "India", region: ka }), 45);
  assert.equal(countOf(ix, { skill: "Python", country: "India", region: ka }), 11);
  assert.deepEqual(placeAt(ix, "India", "karnataka"), { region: ka });
  assert.equal(placeAt(ix, "India", "bengaluru")!.city!.name, "Bengaluru");
  assert.equal(regionOfCity(ix, ix.cityBy.get("india/bengaluru")!), ka);
  assert.deepEqual(topRegions(ix, "India").map((l) => l.href), ["/jobs/in/india/karnataka", "/jobs/in/germany/bavaria"].slice(0, 1));
  const paths = indexablePages(ix, MIN_LANDING_JOBS).map((p) => p.path);
  assert.ok(paths.includes("/jobs/in/india/karnataka"));
  assert.ok(paths.includes("/jobs/role/engineering/in/india/karnataka"));
  assert.ok(paths.includes("/jobs/skill/python/in/india/karnataka"));
  assert.ok(paths.includes("/jobs/in/germany/bavaria"));
  assert.ok(!paths.includes("/jobs/in/india/maharashtra"), "2 jobs");
  assert.deepEqual(topCities(ix, "India", 24, "Karnataka").map((l) => l.href), ["/jobs/in/india/bengaluru"]);
  assert.equal(regionWord("Canada"), "province");
  assert.equal(regionWord("India", true), "states");
});

test("a state named like a city", () => {
  const ix2 = buildIndex(
    [
      // "New York, NY" and plain "NY" both come out as city = state = New York: one state page holds them.
      row("Engineering", "United States", "New York", 20, "New York"),
      row("Engineering", "United States", "Albany", 15, "New York"),
      // Washington DC (a city) and Washington state: the state moves to /washington-state.
      row("Engineering", "United States", "Washington", 12, "District of Columbia"),
      row("Engineering", "United States", "Seattle", 40, "Washington"),
      // A city with most of a same-named state's jobs: only the city page.
      row("Engineering", "Mexico", "Puebla", 9, "Puebla"),
      row("Engineering", "Mexico", "Cholula", 1, "Puebla"),
    ],
    [],
  );
  assert.equal(ix2.regionBy.get("united-states/new-york")?.count, 35);
  assert.equal(ix2.cityBy.has("united-states/new-york"), false);
  assert.equal(ix2.cityBy.get("united-states/washington")?.count, 12);
  assert.equal(ix2.regionBy.get("united-states/washington-state")?.count, 40);
  assert.deepEqual(byRegion(ix2, { role: "Engineering" }, "United States").map((l) => l.href), [
    "/jobs/role/engineering/in/united-states/washington-state",
    "/jobs/role/engineering/in/united-states/new-york",
    "/jobs/role/engineering/in/united-states/district-of-columbia",
  ]);
});

test("the state filter matches the state only", () => {
  const job = { title: "Dev", company: "A", city: "Mysuru", region: "Karnataka", country: "India", role: "Engineering", skills: [], mode: "Onsite" } as never;
  assert.equal(matches(job, { region: "Karnataka" }), true);
  assert.equal(matches(job, { region: "Kerala" }), false);
});
