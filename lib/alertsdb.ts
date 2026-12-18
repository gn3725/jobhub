// Job alert rows in Postgres (table "alerts", db/schema.sql).
import { q } from "./db";
import type { FeedFilters } from "./rss";
import { ALERT_EVERY_DAYS, MAX_ALERTS_PER_EMAIL, newToken } from "./alerts";

export interface AlertRow {
  token: string;
  email: string;
  filters: FeedFilters;
  confirmed_at: Date | null;
  last_sent_at: Date | null;
}

/** Store a new, unconfirmed alert. "exists" when this address already has it, "full" at the per-address limit. */
export async function addAlert(email: string, filters: FeedFilters): Promise<{ token: string; status: "new" | "unconfirmed" | "exists" | "full" }> {
  const json = JSON.stringify(filters);
  const [old] = await q<AlertRow>("select token, confirmed_at from alerts where lower(email) = lower($1) and filters = $2::jsonb", [email, json]);
  if (old) return { token: old.token, status: old.confirmed_at ? "exists" : "unconfirmed" };
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from alerts where lower(email) = lower($1)", [email]);
  if (n >= MAX_ALERTS_PER_EMAIL) return { token: "", status: "full" };
  const token = newToken();
  await q("insert into alerts (token, email, filters) values ($1, $2, $3::jsonb) on conflict do nothing", [token, email, json]);
  return { token, status: "new" };
}

export async function getAlert(token: string): Promise<AlertRow | undefined> {
  return (await q<AlertRow>("select token, email, filters, confirmed_at, last_sent_at from alerts where token = $1", [token]))[0];
}

/** Mark confirmed. The first email goes out with the next send, so it holds the past week's jobs. */
export async function confirmAlert(token: string): Promise<AlertRow | undefined> {
  return (await q<AlertRow>("update alerts set confirmed_at = coalesce(confirmed_at, now()) where token = $1 returning token, email, filters, confirmed_at, last_sent_at", [token]))[0];
}

/** Unsubscribe: the row is deleted, so nothing about the person is kept. */
export async function removeAlert(token: string): Promise<boolean> {
  return (await q("delete from alerts where token = $1 returning token", [token])).length > 0;
}

/** Confirmed alerts whose last email is a week old (or that never had one), oldest first. */
export async function dueAlerts(limit: number, now = new Date()): Promise<AlertRow[]> {
  // A few hours' slack so an alert sent late one week isn't skipped the next.
  const before = new Date(now.getTime() - (ALERT_EVERY_DAYS * 24 - 6) * 3600_000);
  return q<AlertRow>(
    "select token, email, filters, confirmed_at, last_sent_at from alerts where confirmed_at is not null and (last_sent_at is null or last_sent_at < $1) order by last_sent_at nulls first, confirmed_at limit $2",
    [before.toISOString(), limit],
  );
}

export async function markSent(token: string, at = new Date()) {
  await q("update alerts set last_sent_at = $2 where token = $1", [token, at.toISOString()]);
}

/** Unconfirmed sign-ups older than a week are dropped. */
export async function dropStale(now = new Date()) {
  await q("delete from alerts where confirmed_at is null and created_at < $1", [new Date(now.getTime() - 7 * 86400_000).toISOString()]);
}
