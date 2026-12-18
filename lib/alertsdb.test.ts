// Runs against a real Postgres when TEST_DATABASE_URL is set; skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("job alerts in the database: sign up, repeat, limit, confirm, due, sent, unsubscribe", { skip: !url }, async () => {
  const { q, setupSchema } = await import("./db");
  const { addAlert, confirmAlert, dropStale, dueAlerts, getAlert, markSent, removeAlert } = await import("./alertsdb");
  await q("drop table if exists alerts");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));

  const a = await addAlert("me@example.com", { mode: "Remote", skill: "Python" });
  assert.equal(a.status, "new");
  assert.deepEqual(await addAlert("ME@example.com", { mode: "Remote", skill: "Python" }), { token: a.token, status: "unconfirmed" });
  assert.equal((await dueAlerts(10)).length, 0, "unconfirmed alerts are never sent");

  for (const c of ["India", "Germany", "Brazil", "Japan"]) assert.equal((await addAlert("me@example.com", { country: c })).status, "new");
  assert.equal((await addAlert("me@example.com", { country: "Spain" })).status, "full");

  assert.ok((await confirmAlert(a.token))?.confirmed_at);
  assert.equal((await addAlert("me@example.com", { mode: "Remote", skill: "Python" })).status, "exists");
  const due = await dueAlerts(10);
  assert.deepEqual(due.map((d) => d.token), [a.token]);
  assert.deepEqual(due[0].filters, { mode: "Remote", skill: "Python" });

  await markSent(a.token);
  assert.equal((await dueAlerts(10)).length, 0, "sent this week");
  assert.equal((await dueAlerts(10, new Date(Date.now() + 7 * 86400_000))).length, 1, "due again a week later");

  // Unconfirmed sign-ups are dropped after a week.
  await dropStale(new Date(Date.now() + 8 * 86400_000));
  assert.equal((await q<{ n: number }>("select count(*)::int as n from alerts"))[0].n, 1);

  assert.equal(await removeAlert(a.token), true);
  assert.equal(await getAlert(a.token), undefined);
  assert.equal(await removeAlert(a.token), false);
  (await import("./db")).db().end();
});
