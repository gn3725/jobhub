import type { Job } from "./types";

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
