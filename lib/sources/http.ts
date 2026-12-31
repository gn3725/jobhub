export const UA = "UrJobHubBot/0.1 (+https://urjobhub.com; job aggregator, links back to original postings)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Some job systems (Workday, Workable, Personio, Recruitee) serve thousands of companies from one place and answer
 * "429 Too Many Requests" when we read many of their boards at once. Requests to those places share a small gate,
 * so only a few run at a time no matter how many boards are being read in parallel.
 */
const GATES: [RegExp, number][] = [
  [/\.myworkdayjobs\.com$/i, 4],
  [/^apply\.workable\.com$/i, 1], // 3 at a time got "429 Too Many Requests" on about half of the boards
  [/\.jobs\.personio\.(de|com)$/i, 4],
  [/\.recruitee\.com$/i, 4],
  [/\.oraclecloud\.com$/i, 4],
  [/^api\.rippling\.com$/i, 3],
  [/\.keka\.com$/i, 3],
];
/** The shortest time between two requests to a place, in ms. */
const PACE: Record<string, number> = { [/^apply\.workable\.com$/i.source]: 700 };
const gates = new Map<string, { busy: number; waiting: (() => void)[]; next?: number }>();
function gateFor(host: string): { key: string; n: number } | null {
  for (const [re, n] of GATES) if (re.test(host)) return { key: re.source, n };
  return null;
}
export async function gated<T>(url: string, fn: () => Promise<T>): Promise<T> {
  const g = gateFor(new URL(url).hostname);
  if (!g) return fn();
  let s = gates.get(g.key);
  if (!s) gates.set(g.key, (s = { busy: 0, waiting: [] }));
  const st = s;
  while (st.busy >= g.n) await new Promise<void>((r) => st.waiting.push(r));
  st.busy++;
  try {
    // Slow down for places with a pace, and hold everyone back while the place has asked us to wait (see pause()).
    for (let wait; (wait = (st.next ?? 0) - Date.now()) > 0; ) await sleep(wait);
    if (PACE[g.key]) st.next = Date.now() + PACE[g.key];
    return await fn();
  } finally {
    st.busy--;
    st.waiting.shift()?.();
  }
}

/** A place answered "too many requests": no request goes to it until the wait it asked for is over. */
function pause(url: string, ms: number) {
  const g = gateFor(new URL(url).hostname);
  const st = g && PACE[g.key] ? gates.get(g.key) : undefined;
  if (st) st.next = Math.max(st.next ?? 0, Date.now() + ms);
}

/** How long to wait before retrying: the site's Retry-After (capped at 60 s), else 3 s, 6 s, 12 s. */
export function retryDelay(res: { headers: { get(name: string): string | null } }, attempt: number): number {
  const ra = Number(res.headers.get("retry-after"));
  return Number.isFinite(ra) && ra > 0 ? Math.min(ra, 60) * 1000 : 3000 * 2 ** attempt;
}

/** fetch() that waits its turn at a shared gate and retries "too many requests" and brief outages a few times. */
export async function politeFetch(url: string, init: RequestInit & { timeoutMs?: number } = {}, tries = 3): Promise<Response> {
  const { timeoutMs = 20000, ...rest } = init;
  for (let i = 0; ; i++) {
    const res = await gated(url, () => fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) }));
    if (i >= tries || ![429, 502, 503, 504].includes(res.status)) return res;
    await res.body?.cancel().catch(() => {});
    const ms = retryDelay(res, i);
    if (res.status === 429) pause(url, ms);
    await sleep(ms);
  }
}

export async function getJSON<T>(url: string, timeoutMs = 20000): Promise<T> {
  const res = await politeFetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, timeoutMs });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return (await res.json()) as T;
}

export async function getText(url: string, timeoutMs = 20000, accept = "*/*"): Promise<string> {
  const res = await politeFetch(url, { headers: { "User-Agent": UA, Accept: accept }, timeoutMs });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.text();
}
