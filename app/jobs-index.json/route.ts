// The whole job list in a compact, cacheable file. The jobs page loads it after first paint,
// so thousands of openings don't slow down the first view.
import { getJobData } from "@/lib/jobs";
import { toLite } from "@/lib/lite";

export const dynamic = "force-static";

export function GET() {
  return Response.json(getJobData().jobs.map(toLite), { headers: { "Cache-Control": "public, max-age=3600" } });
}
