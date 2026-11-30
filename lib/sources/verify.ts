import { UA } from "./http";

/**
 * Is this posting gone from the source? true = removed (404/410, or the board redirected away
 * from the job), false = still there, null = couldn't tell (network error, blocked, timeout).
 */
export async function isGone(url: string, timeoutMs = 10000): Promise<boolean | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
    res.body?.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) return true;
    if (!res.ok) return null;
    return redirectedAway(url, res.url);
  } catch {
    return null;
  }
}

/** Closed jobs on hosted boards usually redirect to the board's front page or an error page. */
export function redirectedAway(from: string, to: string): boolean {
  if (!to || to === from) return false;
  try {
    const a = new URL(from), b = new URL(to);
    if (/[?&](error|gh_err)=|\/(404|not-?found|job-not-found|expired)\b/i.test(b.pathname + b.search)) return true;
    const depth = (u: URL) => u.pathname.split("/").filter(Boolean).length;
    return a.host === b.host && depth(b) < depth(a) && depth(b) <= 1;
  } catch {
    return false;
  }
}
