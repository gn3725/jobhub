import { test } from "node:test";
import assert from "node:assert/strict";
import { findBoards, mapBamboo, mapBreezy, parsePersonio } from "./sources/ats";
import { pickBatch, serializeBoards, recordResult, type BoardEntry } from "./boards";

test("findBoards spots Personio, Breezy and BambooHR links", () => {
  const got = findBoards("https://acme-gmbh.jobs.personio.de/job/12 https://pixel.breezy.hr/p/abc https://seoshop.bamboohr.com/careers/7").map((b) => `${b.kind}:${b.id}`);
  assert.deepEqual(got.sort(), ["bamboohr:seoshop", "breezy:pixel", "personio:acme-gmbh"]);
});

test("parsePersonio reads the XML feed", () => {
  const xml = `<workzag-jobs><position><id>123</id><office>Berlin</office><department>Marketing</department><name>SEO Manager</name><employmentType>permanent</employmentType><createdAt>2026-11-20T10:00:00+00:00</createdAt><jobDescriptions><jobDescription><name>Tasks</name><value><![CDATA[<p>Own our SEO &amp; content.</p>]]></value></jobDescription></jobDescriptions></position></workzag-jobs>`;
  const [j] = parsePersonio(xml, "acme");
  assert.equal(j.title, "SEO Manager");
  assert.equal(j.url, "https://acme.jobs.personio.de/job/123");
  assert.equal(j.city, "Berlin");
  assert.equal(j.role, "Marketing");
  assert.match(j.summary, /Own our SEO & content/);
});

test("Breezy and BambooHR map to jobs", () => {
  const b = mapBreezy({ id: "x1", name: "Frontend Developer", url: "https://pixel.breezy.hr/p/x1", location: { city: "Austin", country: { name: "United States" } } }, "pixel");
  assert.equal(b.country, "United States");
  const h = mapBamboo({ id: 7, jobOpeningName: "Content Writer", isRemote: true }, "seoshop");
  assert.equal(h.mode, "Remote");
  assert.equal(h.url, "https://seoshop.bamboohr.com/careers/7");
});

test("pickBatch refreshes boards with jobs first, then new ones", () => {
  const now = "2026-12-10T00:00:00.000Z";
  const reg: BoardEntry[] = [
    { kind: "lever", id: "old-empty", discoveredAt: now, lastFetched: "2026-11-01T00:00:00.000Z", lastCount: 0 },
    { kind: "lever", id: "new", discoveredAt: now },
    { kind: "lever", id: "has-jobs", discoveredAt: now, lastFetched: "2026-12-01T00:00:00.000Z", lastCount: 9 },
    { kind: "lever", id: "fresh-jobs", discoveredAt: now, lastFetched: "2026-12-09T00:00:00.000Z", lastCount: 9 },
  ];
  assert.deepEqual(pickBatch(reg, 4, now).map((b) => b.id), ["has-jobs", "new", "old-empty", "fresh-jobs"]);
});

test("recordResult drops a board after three failures; serializeBoards round-trips", () => {
  let reg: BoardEntry[] = [{ kind: "ashby", id: "a", discoveredAt: "x" }, { kind: "ashby", id: "b", discoveredAt: "x" }];
  for (let i = 0; i < 3; i++) reg = recordResult(reg, "ashby:a", false, 0, "t");
  assert.deepEqual(reg.map((b) => b.id), ["b"]);
  assert.deepEqual(JSON.parse(serializeBoards("t", reg)).boards, reg);
  assert.deepEqual(JSON.parse(serializeBoards("t", [])).boards, []);
});
