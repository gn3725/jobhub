import { test } from "node:test";
import assert from "node:assert/strict";
import { shareLinks, shareText, sharedUrl } from "./share";
import { SITE_URL } from "./site";

test("share text names the place, or Remote", () => {
  assert.equal(shareText({ title: "Data Engineer", company: "Acme", mode: "Remote", place: "Germany" }), "Data Engineer at Acme (Remote)");
  assert.equal(shareText({ title: "Designer", company: "Acme", mode: "Onsite", place: "Pune, India" }), "Designer at Acme, Pune, India");
  assert.equal(shareText({ title: "Designer", company: "Acme", mode: "Onsite", place: "—" }), "Designer at Acme");
});

test("shared urls carry utm tags", () => {
  assert.equal(sharedUrl("/jobs/abc", "x"), `${SITE_URL}/jobs/abc?utm_source=x&utm_medium=share`);
});

test("share links use each network's plain share url", () => {
  const [wa, li, x] = shareLinks("/jobs/a%20b", "Dev at A&B");
  assert.equal(wa.network, "whatsapp");
  assert.ok(wa.href.startsWith("https://wa.me/?text="));
  assert.equal(new URL(wa.href).searchParams.get("text"), `Dev at A&B\n${SITE_URL}/jobs/a%20b?utm_source=whatsapp&utm_medium=share`);
  assert.equal(new URL(li.href).origin + new URL(li.href).pathname, "https://www.linkedin.com/sharing/share-offsite/");
  assert.equal(new URL(li.href).searchParams.get("url"), `${SITE_URL}/jobs/a%20b?utm_source=linkedin&utm_medium=share`);
  const xu = new URL(x.href);
  assert.equal(xu.searchParams.get("text"), "Dev at A&B");
  assert.equal(xu.searchParams.get("url"), `${SITE_URL}/jobs/a%20b?utm_source=x&utm_medium=share`);
});
