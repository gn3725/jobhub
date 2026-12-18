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
