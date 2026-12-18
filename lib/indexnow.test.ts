import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INDEXNOW_KEY, indexNowBodies, submitIndexNow } from "./indexnow";
import { abs } from "./site";

test("the IndexNow key file is served from public/ with the same key", () => {
  assert.match(INDEXNOW_KEY, /^[a-f0-9]{32}$/);
  assert.equal(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8").trim(), INDEXNOW_KEY);
});

test("IndexNow bodies: full addresses, no duplicates, at most the batch size each", () => {
  const bodies = indexNowBodies(["/", "/jobs/a", "/jobs/a", "/jobs/b", "/remote-jobs"], 2);
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[0].urlList, [abs("/"), abs("/jobs/a")]);
  assert.deepEqual(bodies[1].urlList, [abs("/jobs/b"), abs("/remote-jobs")]);
  assert.equal(bodies[0].host, new URL(abs("/")).host);
  assert.equal(bodies[0].keyLocation, abs(`/${INDEXNOW_KEY}.txt`));
});

test("a failed IndexNow request is reported, not thrown", async () => {
  const ok = await submitIndexNow(["/"], (async () => new Response(null, { status: 202 })) as typeof fetch);
  assert.deepEqual(ok, [202]);
  const bad = await submitIndexNow(["/"], (async () => { throw new Error("offline"); }) as typeof fetch);
  assert.deepEqual(bad, [0]);
});
