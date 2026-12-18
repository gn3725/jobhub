// IndexNow: tells Bing (and through it Yahoo, DuckDuckGo, Copilot and ChatGPT search), Yandex, Seznam and Naver which
// pages changed, so new jobs are crawled within hours instead of weeks. Free, no account needed: the key below is public
// by design and is proven by the file public/<key>.txt, which holds the same text.
// Google does not use IndexNow; it reads the sitemaps and the JobPosting data on each job page.
import { abs } from "./site";

export const INDEXNOW_KEY = "d29fe18671ba22d2e642e3501743a55e";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** The protocol takes at most 10,000 addresses per request. */
export const INDEXNOW_BATCH = 10000;

/** Request bodies for a list of page paths on this site, 10,000 per body, duplicates dropped. */
export function indexNowBodies(paths: string[], batch = INDEXNOW_BATCH) {
  const urls = [...new Set(paths.map((p) => abs(p)))];
  const host = new URL(abs("/")).host;
  const keyLocation = abs(`/${INDEXNOW_KEY}.txt`);
  const out: { host: string; key: string; keyLocation: string; urlList: string[] }[] = [];
  for (let i = 0; i < urls.length; i += batch) out.push({ host, key: INDEXNOW_KEY, keyLocation, urlList: urls.slice(i, i + batch) });
  return out;
}

/** Send the pages; returns the HTTP status of each request (200 or 202 is success). Never throws. */
export async function submitIndexNow(paths: string[], fetcher: typeof fetch = fetch): Promise<number[]> {
  const statuses: number[] = [];
  for (const body of indexNowBodies(paths)) {
    try {
      const res = await fetcher(INDEXNOW_ENDPOINT, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      statuses.push(res.status);
    } catch (e) {
      console.warn("IndexNow request failed:", e instanceof Error ? e.message : e);
      statuses.push(0);
    }
  }
  return statuses;
}
