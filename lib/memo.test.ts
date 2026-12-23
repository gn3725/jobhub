import { test } from "node:test";
import assert from "node:assert/strict";
import { memo } from "./memo";

test("memo loads once, then serves the stored value", async () => {
  let n = 0;
  const get = memo(60_000, async () => ++n);
  assert.equal(await get(), 1);
  assert.equal(await get(), 1);
  assert.equal(n, 1);
});

test("memo shares one load between callers that arrive together", async () => {
  let n = 0;
  const get = memo(60_000, () => new Promise<number>((r) => setTimeout(() => r(++n), 10)));
  assert.deepEqual(await Promise.all([get(), get(), get()]), [1, 1, 1]);
  assert.equal(n, 1);
});

test("memo serves the old value while a stale one reloads, and keeps it if the reload fails", async () => {
  let n = 0;
  let fail = false;
  const get = memo(-1, async () => {
    if (fail) throw new Error("db down");
    return ++n;
  });
  assert.equal(await get(), 1);
  assert.equal(await get(), 1); // stale: served at once, reload starts
  await new Promise((r) => setTimeout(r, 5));
  fail = true;
  assert.equal(await get(), 2); // the reload this starts fails

  await new Promise((r) => setTimeout(r, 5));
  assert.equal(await get(), 2);
});

test("memo does not store a refused result", async () => {
  let n = 0;
  const get = memo(60_000, async () => ++n, (v) => v > 1);
  assert.equal(await get(), 1);
  assert.equal(await get(), 2);
  assert.equal(await get(), 2);
});

test("memoKeyed keeps one value per key, drops the least recently used, refuses unkept values", async () => {
  const { memoKeyed } = await import("./memo");
  let calls = 0;
  const get = memoKeyed(60_000, 2, async (k: { q: string }) => `${k.q}${++calls}`, (v) => !v.startsWith("bad"));
  assert.equal(await get({ q: "a" }), "a1");
  assert.equal(await get({ q: "a" }), "a1");
  assert.equal(await get({ q: "b" }), "b2");
  assert.equal(await get({ q: "a" }), "a1"); // a is now the most recently used
  assert.equal(await get({ q: "c" }), "c3"); // drops b
  assert.equal(await get({ q: "b" }), "b4");
  assert.equal(await get({ q: "bad" }), "bad5");
  assert.equal(await get({ q: "bad" }), "bad6");
});

test("memo with a version loads again in the background when the version changes", async () => {
  let n = 0, v = "a";
  const get = memo(60_000, async () => ++n, undefined, async () => v);
  assert.equal(await get(), 1);
  assert.equal(await get(), 1);
  v = "b";
  assert.equal(await get(), 1); // old value served at once, new load started
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(await get(), 2);
  assert.equal(await get(), 2);
});
