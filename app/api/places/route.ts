// States/provinces and cities inside a country: /api/places?country=United%20States
import { getPlaces } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const country = (new URL(req.url).searchParams.get("country") || "").slice(0, 80);
  const res = country ? await getPlaces(country) : { regions: [], cities: [] };
  return Response.json(res, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
