// Weekly job alerts by email: a visitor picks a listing (e.g. "Remote Python jobs"), confirms by email, and gets the new
// openings for it once a week. Only the address and the search are stored; unsubscribing deletes them.
// Sent with Resend (free plan: 100 emails a day, 3,000 a month), spread over the week by scripts/alerts.ts.
import { randomBytes } from "node:crypto";
import type { LiteJob } from "./lite";
import { abs } from "./site";
import { where } from "./format";
import { BRAND } from "./brand";
import { feedBoard, feedPhrase, feedTitle, FEED_KEYS, type FeedFilters } from "./rss";

/** Alerts per email address, so one address can't fill the table. */
export const MAX_ALERTS_PER_EMAIL = 5;
/** Jobs listed in one alert email; the rest are one click away on the site. */
export const JOBS_PER_EMAIL = 10;
/** Days between alert emails for one search. */
export const ALERT_EVERY_DAYS = 7;
/** Resend's free plan sends at most 100 emails a day. ALERTS_DAILY_LIMIT can change it. */
export const DEFAULT_DAILY_LIMIT = 90;

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;

/** Alerts are on once a sender address on a verified domain is set (Resend's shared test sender only reaches the account owner). */
export const alertsOn = (env: Record<string, string | undefined> = process.env) => !!(env.RESEND_API_KEY && env.ALERTS_FROM_EMAIL);

export const newToken = () => randomBytes(18).toString("base64url");
export const validToken = (t: string | null | undefined): t is string => !!t && /^[A-Za-z0-9_-]{20,40}$/.test(t);

export type AlertCheck = { ok: true; email: string; filters: FeedFilters } | { ok: false; error: string; spam?: boolean };

/** Check a sign-up: a real address, a search with at least one filter, and the bot traps (hidden field, too-fast form). */
export function checkAlert(raw: { email?: unknown; filters?: unknown; website?: unknown; t?: unknown }, now = Date.now()): AlertCheck {
  if (raw.website) return { ok: false, error: "Blocked.", spam: true };
  if (typeof raw.t !== "number" || now - raw.t < 2000) return { ok: false, error: "That was quick. Please wait a moment and try again.", spam: true };
  const email = String(raw.email ?? "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL.test(email)) return { ok: false, error: "Please enter a valid email address." };
  const f: FeedFilters = {};
  const src = (raw.filters && typeof raw.filters === "object" ? raw.filters : {}) as Record<string, unknown>;
  for (const k of FEED_KEYS) {
    const v = typeof src[k] === "string" ? (src[k] as string).trim().slice(0, 100) : "";
    if (v && v !== "All") f[k] = v;
  }
  if (!Object.keys(f).length) return { ok: false, error: "Pick a search first, for example a field, skill or country." };
  return { ok: true, email, filters: f };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const confirmUrl = (token: string) => abs(`/alerts/confirm?token=${token}`);
export const unsubscribeUrl = (token: string) => abs(`/alerts/unsubscribe?token=${token}`);
/** One-click unsubscribe for mail apps (RFC 8058): a POST to this address removes the alert. */
export const oneClickUrl = (token: string) => abs(`/api/alerts/unsubscribe?token=${token}`);

export interface Mail {
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

const shell = (body: string) =>
  `<!doctype html><html><body style="margin:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#0f1b33">` +
  `<div style="max-width:560px;margin:0 auto;padding:24px 16px">` +
  `<div style="font-size:20px;font-weight:bold;margin-bottom:16px"><span style="color:${BRAND.colors.g2}">${BRAND.wordmark[0]}</span>${BRAND.wordmark[1]}</div>` +
  `<div style="background:#fff;border-radius:12px;padding:20px">${body}</div></div></body></html>`;

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${BRAND.colors.g2};color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">${esc(label)}</a>`;

export function confirmMail(token: string, f: FeedFilters): Mail {
  const what = feedTitle(f);
  const url = confirmUrl(token);
  return {
    subject: `Confirm your weekly alert: ${what}`,
    html: shell(
      `<p style="margin-top:0">Please confirm that you want an email each week with new <b>${esc(feedPhrase(f))}</b> on ${BRAND.name}.</p>` +
        `<p>${button(url, "Yes, send me these jobs")}</p>` +
        `<p style="color:#5a6b86;font-size:13px">If you didn't ask for this, ignore this email and nothing will be sent.</p>`,
    ),
    text: `Please confirm that you want an email each week with new ${feedPhrase(f)} on ${BRAND.name}:\n${url}\n\nIf you didn't ask for this, ignore this email and nothing will be sent.`,
  };
}

export function digestMail(token: string, f: FeedFilters, jobs: LiteJob[], total: number): Mail {
  const what = feedTitle(f);
  const board = feedBoard(f);
  const unsub = unsubscribeUrl(token);
  const shown = jobs.slice(0, JOBS_PER_EMAIL);
  const line = (j: LiteJob) => [j.company, where(j), j.pay ?? ""].filter(Boolean).join(" · ");
  const rows = shown
    .map((j) => `<div style="padding:12px 0;border-top:1px solid #e6ebf3"><a href="${esc(abs(`/jobs/${encodeURIComponent(j.id)}`))}" style="color:#0f1b33;font-weight:bold;text-decoration:none">${esc(j.title)}</a><div style="color:#5a6b86;font-size:14px;margin-top:4px">${esc(line(j))}</div></div>`)
    .join("");
  const more = total > shown.length ? `See all ${total.toLocaleString("en")} new jobs` : "See them on the site";
  return {
    subject: `${total.toLocaleString("en")} new ${total === 1 ? "opening" : "openings"}: ${what}`,
    html: shell(
      `<p style="margin-top:0">New this week for <b>${esc(what)}</b>:</p>${rows}` +
        `<p style="margin-top:16px">${button(board, more)}</p>` +
        `<p style="color:#5a6b86;font-size:12px">You get this because you asked for weekly ${esc(feedPhrase(f))} on ${BRAND.name}. <a href="${esc(unsub)}" style="color:#5a6b86">Unsubscribe</a>.</p>`,
    ),
    text: [`New this week for ${what}:`, "", ...shown.map((j) => `${j.title}\n${line(j)}\n${abs(`/jobs/${encodeURIComponent(j.id)}`)}\n`), `${more}: ${board}`, "", `Unsubscribe: ${unsub}`].join("\n"),
    headers: { "List-Unsubscribe": `<${oneClickUrl(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** Send one email with Resend. Returns true when it was accepted. */
export async function sendMail(to: string, mail: Mail, env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!alertsOn(env)) return false;
  const res = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.ALERTS_FROM_EMAIL, to: [to], subject: mail.subject.slice(0, 180), html: mail.html, text: mail.text, ...(mail.headers ? { headers: mail.headers } : {}) }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  return !!res?.ok;
}
