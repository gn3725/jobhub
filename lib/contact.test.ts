import { test } from "node:test";
import assert from "node:assert/strict";
import { checkContact, rateLimiter } from "./contact";

const now = 1_000_000;
const good = { name: "Asha", email: "asha@example.com", topic: "General question", message: "Hello, I have a question about a job.", t: now - 10_000 };

test("accepts a normal message", () => {
  const r = checkContact(good, now);
  assert.equal(r.ok, true);
});

test("blocks the honeypot and instant posts as spam", () => {
  assert.deepEqual(checkContact({ ...good, website: "http://spam" }, now).ok, false);
  const fast = checkContact({ ...good, t: now - 500 }, now);
  assert.equal(fast.ok, false);
  assert.equal(!fast.ok && fast.spam, true);
});

test("checks email, length and links, and strips newlines from the name", () => {
  assert.equal(checkContact({ ...good, email: "nope" }, now).ok, false);
  assert.equal(checkContact({ ...good, message: "hi" }, now).ok, false);
  assert.equal(checkContact({ ...good, message: "x https://a https://b https://c https://d https://e https://f" }, now).ok, false);
  const r = checkContact({ ...good, name: "Asha\r\nBcc: x@y.z", topic: "made up" }, now);
  assert.ok(r.ok && r.name === "Asha Bcc: x@y.z" && r.topic === "General question");
});

test("rate limit allows 3 per window per visitor", () => {
  const allow = rateLimiter(3, 1000);
  assert.deepEqual([allow("a", 0), allow("a", 1), allow("a", 2), allow("a", 3), allow("b", 3), allow("a", 1500)], [true, true, true, false, true, true]);
});
