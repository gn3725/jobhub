// Collects links to company job boards seen while importing (job URLs and descriptions),
// so the board list grows by itself from small and medium companies and agencies.
import { findBoards, type BoardKind } from "./ats";

const seen = new Map<string, { kind: BoardKind; id: string }>();

export function noteBoards(...texts: (string | undefined | null)[]) {
  for (const t of texts) if (t) for (const b of findBoards(t)) seen.set(`${b.kind}:${b.id}`, b);
}

export function discoveredBoards() {
  return [...seen.values()];
}
