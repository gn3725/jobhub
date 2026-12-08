// Search and filter openings: /api/jobs?q=&mode=&role=&country=&closed=1&sort=az&offset=&limit=
import { parseFilters, searchJobs } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const res = await searchJobs(parseFilters(new URL(req.url).searchParams));
    return Response.json(res, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  } catch {
    // The search ran out of time: the page shows "The search didn't load. Please try again."
    return Response.json({ error: "Search took too long" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
