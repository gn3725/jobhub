import type { Job } from "./types";

/** Real company names that end in a digit, so their digit is kept. */
const DIGIT_NAMES = new Set(["action1", "xenon7", "3m", "4imprint", "7-eleven", "i3", "ey1"]);

/**
 * A company name as people write it. Career-site board ids are often used as names ("boschgroup", "aecom2", "Ramboll3"):
 * the board's trailing number goes, and an all-lowercase id gets a capital letter. Real names with spaces are left alone.
 */
export function companyName(raw: string): string {
  let s = (raw || "").replace(/\s+/g, " ").trim();
  if (!s || s.includes(" ")) return s;
  if (!DIGIT_NAMES.has(s.toLowerCase())) s = s.replace(/(?<=[A-Za-z]{4,})\d{1,2}$/, "");
  if (s === s.toLowerCase() && /^[a-z]/.test(s)) s = s[0].toUpperCase() + s.slice(1);
  return s;
}

/** "USD 28.85–28.85" reads as "USD 28.85". */
export function tidyPay(pay: string | null): string | null {
  if (!pay) return pay;
  return pay.replace(/(\d[\d.,]*[kK]?)\s*[–-]\s*\1\b/, "$1");
}

export function daysAgo(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 86400000));
}

export function ago(iso: string, now = Date.now()): string {
  const d = daysAgo(iso, now);
  return d === 0 ? "Today" : d === 1 ? "1 day ago" : `${d} days ago`;
}

export function where(j: Pick<Job, "city" | "country" | "region">): string {
  if (j.city === "Remote") return `Remote · ${j.region ? `${j.region}, ` : ""}${j.country}`;
  if (j.country === "—") return j.city;
  const parts = [j.city, j.region, j.country].filter((p, i, a) => p && p !== "—" && a.indexOf(p) === i);
  return parts.join(", ");
}

export function brandColor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 42%)`;
}
