import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchAdzuna } from "./sources/adzuna";

test("Adzuna company search keeps only that company's listings and maps India jobs", async () => {
  const seen: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    seen.push(url);
    const row = (id: string, company: string) => ({ id, title: "Java Developer", redirect_url: `https://www.adzuna.in/details/${id}`, created: "2026-11-29T08:00:00Z", description: "Java and Spring", company: { display_name: company }, location: { display_name: "Pune, Maharashtra", area: ["India", "Maharashtra", "Pune"] }, category: { label: "IT Jobs" } });
    return new Response(JSON.stringify({ results: [row("1", "Accenture"), row("2", "Accenture Solutions Pvt Ltd"), row("3", "Some Recruiter")] }));
  }) as typeof fetch;
  try {
    const jobs = await fetchAdzuna("in", { company: "Accenture" }, "id", "key");
    assert.deepEqual(jobs.map((j) => j.id), ["adzuna-in-1", "adzuna-in-2"]);
    assert.deepEqual([jobs[0].city, jobs[0].country, jobs[0].role, jobs[0].source], ["Pune", "India", "Engineering", "Adzuna"]);
    assert.match(seen[0], /\/jobs\/in\/search\/1\?.*company=Accenture/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
