// The visitor's country and its biggest job cities and states, for the home page: /api/local?tz=Asia/Kolkata
// The country comes from a CDN country header when there is one, else from the browser's time zone.
import { countryFromHeaders, countryFromTimeZone, LOCAL_MIN_JOBS } from "@/lib/geo";
import { getOverview } from "@/lib/store";
import { landingIndex, regionWord, topCities, topRegions } from "@/lib/landing";
import { countryPath } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const tz = (new URL(req.url).searchParams.get("tz") || "").slice(0, 60);
  const country = countryFromHeaders(req.headers) ?? countryFromTimeZone(tz);
  // Only the visitor's own browser may keep this answer: it differs from person to person.
  const headers = { "Cache-Control": "private, max-age=3600", Vary: "*" };
  const count = country ? (await getOverview()).countries.find((c) => c.name === country)?.count ?? 0 : 0;
  if (!country || count < LOCAL_MIN_JOBS) return Response.json({ country: null }, { headers });
  const ix = await landingIndex();
  return Response.json(
    {
      country,
      count,
      href: countryPath(country),
      regionWord: regionWord(country, true),
      cities: topCities(ix, country, 10).map((l) => ({ ...l, name: l.name.replace(/^Jobs in /, "") })),
      regions: topRegions(ix, country, 8).map((l) => ({ ...l, name: l.name.replace(/^Jobs in /, "") })),
    },
    { headers },
  );
}
