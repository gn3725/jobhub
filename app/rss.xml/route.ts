import { searchJobs } from "@/lib/store";
import { feedSearch, parseFeed, rssXml } from "@/lib/rss";

// One feed per search, kept for an hour so readers that poll often don't query the database each time.
export const dynamic = "force-dynamic";
const cache = new Map<string, { at: number; xml: string }>();
const TTL = 3600_000;
const MAX_CACHED = 500;

export async function GET(req: Request) {
  const f = parseFeed(new URL(req.url).searchParams);
  const key = JSON.stringify(f);
  let hit = cache.get(key);
  if (!hit || Date.now() - hit.at > TTL) {
    const { jobs } = await searchJobs(feedSearch(f));
    hit = { at: Date.now(), xml: rssXml(f, jobs) };
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
    cache.set(key, hit);
  }
  return new Response(hit.xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" },
  });
}
