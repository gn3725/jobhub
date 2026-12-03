import { sitemapIndex } from "@/lib/sitemap";

// Built on each request (one quick count), not at build time, so it always lists every jobs file and a build never
// fails or bakes in the backup file's numbers when the database can't be reached from the build.
export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(await sitemapIndex(), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" },
  });
}
