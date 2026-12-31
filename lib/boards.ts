// The registry of company job boards (data/boards.json): seeds from data/sources.json plus boards
// discovered automatically. Each run fetches every seed and a rotating batch of discovered boards.
import type { BoardKind } from "./sources/ats";

export interface BoardEntry {
  kind: BoardKind;
  id: string;
  company?: string;
  discoveredAt: string;
  lastFetched?: string;
  lastCount?: number;
  failures?: number;
}

/** Workday, Oracle and SmartRecruiters names are not case-sensitive, so "x.wd5/External" and "x.wd5/external" are one board. */
export const boardKey = (b: { kind: string; id: string }) => `${b.kind}:${["workday", "oracle", "smartrecruiters"].includes(b.kind) ? b.id.toLowerCase() : b.id}`;

/** Ids that were picked up from links but are not boards (robots.txt, a language code in place of the site name). */
export function isJunkBoard(b: { kind: string; id: string }): boolean {
  if (b.kind !== "workday" && b.kind !== "oracle") return false;
  const site = (b.id.split("/")[1] || "").toLowerCase();
  // Companies' own trial copies of their careers site ("eabc-test.fa...") hold made-up jobs.
  if (b.kind === "oracle" && /^[^.]*-(test|dev|stage|uat)/i.test(b.id)) return true;
  return !site || ["robots", "sitemap", "favicon", "wday", "jobs", "job"].includes(site) || /^[a-z]{2}-[a-z]{2}$/.test(site);
}

/** Drop junk ids and keep one entry per board (the first one, which has the longest history). */
export function cleanRegistry(reg: BoardEntry[]): { reg: BoardEntry[]; dropped: number } {
  const seen = new Set<string>();
  const out = reg.filter((b) => {
    const k = boardKey(b);
    if (isJunkBoard(b) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { reg: out, dropped: reg.length - out.length };
}

/** Add newly found boards; keep the registry bounded. */
export function addDiscovered(reg: BoardEntry[], found: { kind: BoardKind; id: string }[], now: string, max = 100000): { reg: BoardEntry[]; added: number } {
  const have = new Set(reg.map(boardKey));
  const fresh: BoardEntry[] = [];
  for (const b of found) {
    const k = boardKey(b);
    if (have.has(k) || isJunkBoard(b)) continue;
    have.add(k);
    fresh.push({ ...b, discoveredAt: now });
  }
  return { reg: [...reg, ...fresh].slice(0, max), added: fresh.length };
}

/**
 * Boards that had jobs last time and weren't checked for `refreshDays` come first (so their
 * jobs stay current and closed ones get marked), then never-fetched boards, then the rest by
 * how long ago they were fetched.
 */
export function pickBatch(reg: BoardEntry[], n: number, now = new Date().toISOString(), refreshDays = 5): BoardEntry[] {
  const cutoff = new Date(Date.parse(now) - refreshDays * 86400000).toISOString();
  const rank = (b: BoardEntry) => ((b.lastCount ?? 0) > 0 && (b.lastFetched ?? "") < cutoff ? 0 : !b.lastFetched ? 1 : 2);
  return [...reg].sort((a, b) => rank(a) - rank(b) || (a.lastFetched ?? "").localeCompare(b.lastFetched ?? "")).slice(0, n);
}

/** One board per line keeps the file small and the daily git diff readable. */
export function serializeBoards(updatedAt: string, boards: BoardEntry[]): string {
  return `{"updatedAt":${JSON.stringify(updatedAt)},"boards":[\n${boards.map((b) => JSON.stringify(b)).join(",\n")}\n]}\n`;
}

/** Record a fetch; drop boards that failed three runs in a row or have had no jobs for a long time. */
export function recordResult(reg: BoardEntry[], key: string, ok: boolean, count: number, now: string): BoardEntry[] {
  const i = reg.findIndex((b) => boardKey(b) === key);
  if (i < 0) return reg;
  const b = reg[i];
  const next = { ...b, lastFetched: now, lastCount: ok ? count : b.lastCount, failures: ok ? 0 : (b.failures ?? 0) + 1 };
  return next.failures >= 3 ? [...reg.slice(0, i), ...reg.slice(i + 1)] : Object.assign([...reg], { [i]: next });
}

/**
 * Record many fetches at once (one pass, so a big registry stays quick). Same rules as recordResult, except that a
 * board that only answered "too many requests" (`busy`) is still a real board: it is never dropped for that.
 */
export function recordResults(reg: BoardEntry[], results: { key: string; ok: boolean; count: number; busy?: boolean }[], now: string): BoardEntry[] {
  const by = new Map(results.map((r) => [r.key, r]));
  const out: BoardEntry[] = [];
  for (const b of reg) {
    const r = by.get(boardKey(b));
    if (!r) {
      out.push(b);
      continue;
    }
    const next = { ...b, lastFetched: now, lastCount: r.ok ? r.count : b.lastCount, failures: r.ok ? 0 : r.busy ? b.failures ?? 0 : (b.failures ?? 0) + 1 };
    if (r.busy || next.failures < 3) out.push(next);
  }
  return out;
}
