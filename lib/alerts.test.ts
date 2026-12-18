import { test } from "node:test";
import assert from "node:assert/strict";
import { alertsOn, checkAlert, confirmMail, digestMail, newToken, sendMail, validToken } from "./alerts";
import { abs } from "./site";
import type { LiteJob } from "./lite";

const now = 1_800_000_000_000;
const job = (id: string, title = "Data Engineer") =>
  ({ id, title, company: "Acme", city: "Remote", region: null, country: "India", mode: "Remote", role: "Data & AI", type: "Full-time", pay: "INR 20L", postedAt: "2026-12-15T00:00:00.000Z", source: "Greenhouse", url: "https://x", skills: ["Python"] }) as unknown as LiteJob;

test("alerts stay off until a key and a sender on a verified domain are set", () => {
  assert.equal(alertsOn({}), false);
  assert.equal(alertsOn({ RESEND_API_KEY: "k" }), false);
  assert.equal(alertsOn({ RESEND_API_KEY: "k", ALERTS_FROM_EMAIL: "UrJobHub <alerts@urjobhub.com>" }), true);
});

test("tokens are long, random and url-safe", () => {
  const a = newToken(), b = newToken();
  assert.notEqual(a, b);
  assert.ok(validToken(a));
  assert.equal(validToken("short"), false);
  assert.equal(validToken("x'; drop table alerts;--aaaaaaaaaaaa"), false);
});

test("sign-ups need a real address and a search, and catch bots", () => {
  assert.deepEqual(checkAlert({ email: " Me@Example.com ", filters: { mode: "Remote", skill: "Python", role: "All", evil: "x" }, t: now - 5000 }, now), {
    ok: true, email: "me@example.com", filters: { mode: "Remote", skill: "Python" },
  });
  assert.equal(checkAlert({ email: "nope", filters: { mode: "Remote" }, t: now - 5000 }, now).ok, false);
  assert.equal(checkAlert({ email: "a@b.co", filters: {}, t: now - 5000 }, now).ok, false);
  assert.deepEqual(checkAlert({ email: "a@b.co", filters: { mode: "Remote" }, website: "spam", t: now - 5000 }, now), { ok: false, error: "Blocked.", spam: true });
  assert.equal((checkAlert({ email: "a@b.co", filters: { mode: "Remote" }, t: now - 100 }, now) as { spam?: boolean }).spam, true);
});

test("confirm email links the confirm page and says what the alert is", () => {
  const m = confirmMail("tok_tok_tok_tok_tok_tok", { mode: "Remote", skill: "Python" });
  assert.equal(m.subject, "Confirm your weekly alert: Remote Python jobs");
  assert.ok(m.text.includes(abs("/alerts/confirm?token=tok_tok_tok_tok_tok_tok")));
  assert.ok(m.html.includes("remote Python jobs"));
});

test("weekly email: escaped jobs, a link to all of them, unsubscribe link and one-click header, no source names", () => {
  const m = digestMail("tok_tok_tok_tok_tok_tok", { country: "India" }, [job("greenhouse-1", "<b>Lead</b>"), job("lever-2")], 2);
  assert.equal(m.subject, "2 new openings: Jobs in India");
  assert.ok(m.html.includes("&lt;b&gt;Lead&lt;/b&gt;"));
  assert.ok(m.html.includes(abs("/jobs/greenhouse-1")));
  assert.ok(m.text.includes(abs("/alerts/unsubscribe?token=tok_tok_tok_tok_tok_tok")));
  assert.equal(m.headers?.["List-Unsubscribe"], `<${abs("/api/alerts/unsubscribe?token=tok_tok_tok_tok_tok_tok")}>`);
  assert.equal(m.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.ok(!/Greenhouse|Lever/.test(m.html));
});

test("sending goes to Resend with the sender from settings, and does nothing when off", async () => {
  let body: Record<string, unknown> = {};
  const fetcher = (async (_u: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    return new Response("{}", { status: 200 });
  }) as unknown as typeof fetch;
  const env = { RESEND_API_KEY: "k", ALERTS_FROM_EMAIL: "UrJobHub <alerts@urjobhub.com>" };
  assert.equal(await sendMail("me@example.com", { subject: "s", html: "h", text: "t" }, env, fetcher), true);
  assert.equal(body.from, env.ALERTS_FROM_EMAIL);
  assert.deepEqual(body.to, ["me@example.com"]);
  assert.equal(await sendMail("me@example.com", { subject: "s", html: "h", text: "t" }, {}, fetcher), false);
});
