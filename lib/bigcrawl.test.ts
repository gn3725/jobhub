import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchWorkday } from "./sources/ats";
import { mapJobTech } from "./sources/jobtech";
import { recordResults, type BoardEntry } from "./boards";

test("Workday boards are read past the second page (the total only comes with the first page)", async () => {
  const real = globalThis.fetch;
  const all = Array.from({ length: 45 }, (_, i) => ({ title: `Job ${i}`, externalPath: `/job/x/Job-${i}_R${i}`, locationsText: "Austin, TX", postedOn: "Posted Today" }));
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    const { offset, limit } = JSON.parse(init.body);
    return new Response(JSON.stringify({ total: offset === 0 ? 45 : 0, jobPostings: all.slice(offset, offset + limit) }));
  }) as unknown as typeof fetch;
  try {
    assert.equal((await fetchWorkday("acme.wd5/careers", "Acme")).length, 45);
    assert.equal((await fetchWorkday("acme.wd5/careers", "Acme", 20)).length, 20);
  } finally {
    globalThis.fetch = real;
  }
});

test("Swedish public job ads map to jobs that link to Platsbanken", () => {
  const j = mapJobTech({
    id: "29871234", headline: "Undersköterska", webpage_url: "https://arbetsformedlingen.se/platsbanken/annonser/29871234", publication_date: "2026-12-01T08:00:00",
    employer: { name: "Region Stockholm" }, workplace_address: { municipality: "Solna", region: "Stockholms län", country: "Sverige" },
    description: { text: "Vi söker en undersköterska. Erfarenhet av Excel är meriterande." }, working_hours_type: { label: "Heltid" },
  })!;
  assert.equal(j.id, "jobtech-29871234");
  assert.equal(j.country, "Sweden");
  assert.equal(j.city, "Solna");
  assert.equal(j.region, "Stockholm");
  assert.equal(j.company, "Region Stockholm");
  assert.ok(j.url.startsWith("https://arbetsformedlingen.se/"));
  assert.equal(mapJobTech({ id: "1", removed: true }), null);
});

test("recordResults updates many boards in one pass and drops ones that failed 3 times", () => {
  const reg: BoardEntry[] = [
    { kind: "greenhouse", id: "a", discoveredAt: "x" },
    { kind: "lever", id: "b", discoveredAt: "x", failures: 2 },
    { kind: "ashby", id: "c", discoveredAt: "x" },
  ];
  const out = recordResults(reg, [{ key: "greenhouse:a", ok: true, count: 900 }, { key: "lever:b", ok: false, count: 0 }], "2026-12-04T00:00:00Z");
  assert.deepEqual(out.map((b) => `${b.kind}:${b.id}:${b.lastCount ?? "-"}`), ["greenhouse:a:900", "ashby:c:-"]);
});

test("Germany's job search is split into smaller searches and paged through", async () => {
  const { fetchArbeitsagentur, mapBa } = await import("./sources/arbeitsagentur");
  const real = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (url: string, init: { headers: Record<string, string> }) => {
    assert.equal(init.headers["X-API-Key"], "jobboerse-jobsuche");
    const p = new URL(url).searchParams;
    seen.push(p.toString());
    const art = p.get("angebotsart");
    const n = !art ? 25000 : art === "1" ? 150 : 0;
    const page = Number(p.get("page"));
    const rows = art === "1" ? Array.from({ length: Math.max(0, Math.min(100, n - (page - 1) * 100)) }, (_, i) => ({ refnr: `10000-${page}${i}-S`, titel: "Pflegefachkraft (m/w/d)", arbeitgeber: "Klinik", aktuelleVeroeffentlichungsdatum: "2026-12-01", arbeitsort: { ort: "München", region: "Bayern", land: "Deutschland" } })) : [];
    return new Response(JSON.stringify({ maxErgebnisse: String(n), stellenangebote: rows }));
  }) as unknown as typeof fetch;
  const got: string[] = [];
  try {
    const total = await fetchArbeitsagentur(async (jobs) => void got.push(...jobs.map((j) => j.id)), { parallel: 2 });
    assert.equal(total, 150);
    assert.equal(new Set(got).size, 150);
    assert.ok(seen.some((s) => s.includes("angebotsart=34")));
  } finally {
    globalThis.fetch = real;
  }
  const j = mapBa({ refnr: "10000-1-S", titel: "Data Engineer", arbeitgeber: "ACME GmbH", arbeitsort: { ort: "München", region: "Bayern", land: "Deutschland" } })!;
  assert.equal(j.country, "Germany");
  assert.equal(j.region, "Bavaria");
  assert.equal(j.url, "https://www.arbeitsagentur.de/jobsuche/jobdetail/10000-1-S");
});
