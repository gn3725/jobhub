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
