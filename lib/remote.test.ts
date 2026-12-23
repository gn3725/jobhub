import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRemoteIndex, remoteDescription, remoteFind, remoteFor, remoteIndexable, remoteLinks, remotePath, remoteTitle } from "./remote";

const ix = buildRemoteIndex({
  roles: [{ key: "Data & AI", n: 40 }, { key: "Other", n: 99 }, { key: "Sales", n: 3 }],
  skills: [{ key: "Python", n: 120 }, { key: "Not a skill", n: 500 }, { key: "Sales", n: 50 }],
});

test("remote pages: fields and known skills, biggest first, Other and unknown skills left out", () => {
  assert.deepEqual(ix.map((p) => `${p.kind}:${p.name}:${p.slug}`), ["skill:Python:python", "role:Data & AI:data-ai", "role:Sales:sales"]);
});

test("a skill whose address is taken by a field is dropped, so each address means one thing", () => {
  assert.equal(remoteFind(ix, "sales")?.kind, "role");
  assert.equal(remoteFor(ix, "skill", "Sales"), undefined);
});

test("small remote pages open but are not linked or indexed", () => {
  assert.deepEqual(remoteIndexable(ix).map((p) => p.name), ["Python", "Data & AI"]);
  assert.deepEqual(remoteLinks(ix), [
    { name: "Remote Python jobs", href: "/remote-jobs/python", count: 120 },
    { name: "Remote Data & AI jobs", href: "/remote-jobs/data-ai", count: 40 },
  ]);
  assert.equal(remotePath(ix[1]), "/remote-jobs/data-ai");
});

test("remote titles and descriptions come from the page's own numbers", () => {
  assert.equal(remoteTitle({ name: "Python" }, 1204, "Dec 2026"), "Remote Python jobs: 1,204 work from home openings (Dec 2026)");
  assert.equal(
    remoteDescription({ kind: "skill", name: "Python" }, 120, ["Acme", "Globex", "Initech", "Umbrella"]),
    "120 remote and work-from-home jobs that ask for Python at Acme, Globex and Initech and more. Updated weekly. Apply directly with the employer.",
  );
  assert.equal(remoteDescription({ kind: "role", name: "Sales" }, 7, []), "7 remote and work-from-home Sales jobs. Updated weekly. Apply directly with the employer.");
});

test("work from home pages per country: real countries only, with their own addresses and words", () => {
  const ix2 = buildRemoteIndex({ roles: [], skills: [], countries: [{ key: "India", n: 312 }, { key: "Worldwide", n: 90 }, { key: "United States", n: 4 }] });
  assert.deepEqual(ix2.map((p) => `${p.kind}:${p.name}:${p.slug}`), ["country:India:in-india", "country:United States:in-united-states"]);
  const india = remoteFind(ix2, "in-india")!;
  assert.equal(remoteFor(ix2, "country", "India"), india);
  assert.equal(remotePath(india), "/remote-jobs/in-india");
  assert.equal(remoteTitle(india, 312, "December 2026"), "Work from home jobs in India: 312 remote openings (December 2026)");
  assert.equal(remoteDescription(india, 312, ["Acme"]), "312 remote and work-from-home jobs in India at Acme. Updated weekly. Apply directly with the employer.");
  assert.deepEqual(remoteLinks(ix2), [{ name: "Work from home jobs in India", href: "/remote-jobs/in-india", count: 312 }]);
});

test("country names read naturally", () => {
  const us = buildRemoteIndex({ roles: [], skills: [], countries: [{ key: "United States", n: 9 }] })[0];
  assert.equal(remoteLinks([us])[0].name, "Work from home jobs in the United States");
});
