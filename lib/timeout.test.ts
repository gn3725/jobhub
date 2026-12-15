import { test } from "node:test";
import assert from "node:assert/strict";
import { withTimeout } from "./timeout";

test("withTimeout passes through a step that finishes in time", async () => {
  assert.equal(await withTimeout(Promise.resolve(7), 1000, "quick"), 7);
});

test("withTimeout gives up on a step that never finishes", async () => {
  const never = new Promise<number>(() => {});
  await assert.rejects(withTimeout(never, 20, "stuck board"), /gave up on stuck board after 0s/);
});

test("withTimeout keeps the step's own error", async () => {
  await assert.rejects(withTimeout(Promise.reject(new Error("403")), 1000, "x"), /403/);
});
