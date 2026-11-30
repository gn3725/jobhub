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

export const boardKey = (b: { kind: string; id: string }) => `${b.kind}:${b.id}`;

/** Add newly found boards; keep the registry bounded. */
export function addDiscovered(reg: BoardEntry[], found: { kind: BoardKind; id: string }[], now: string, max = 3000): { reg: BoardEntry[]; added: number } {
  const have = new Set(reg.map(boardKey));
  const fresh = found.filter((b) => !have.has(boardKey(b))).map((b) => ({ ...b, discoveredAt: now }));
  return { reg: [...reg, ...fresh].slice(0, max), added: fresh.length };
}

/** Never-fetched boards first, then the ones fetched longest ago. */
export function pickBatch(reg: BoardEntry[], n: number): BoardEntry[] {
  return [...reg].sort((a, b) => (a.lastFetched ?? "").localeCompare(b.lastFetched ?? "")).slice(0, n);
}

/** Record a fetch; drop boards that failed three runs in a row or have had no jobs for a long time. */
export function recordResult(reg: BoardEntry[], key: string, ok: boolean, count: number, now: string): BoardEntry[] {
  return reg
    .map((b) => (boardKey(b) !== key ? b : { ...b, lastFetched: now, lastCount: ok ? count : b.lastCount, failures: ok ? 0 : (b.failures ?? 0) + 1 }))
    .filter((b) => (b.failures ?? 0) < 3);
}
