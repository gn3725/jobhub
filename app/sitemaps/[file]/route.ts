import { jobsSitemap, landingSitemap, pagesSitemap } from "@/lib/sitemap";

// Rebuilt every 6 hours at most (jobs change weekly).
export const revalidate = 21600;
export async function generateStaticParams() {
  return [];
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = (await params).file;
  const m = /^jobs-(\d{1,4})\.xml$/.exec(file);
  const body = file === "pages.xml" ? await pagesSitemap() : file === "landing.xml" ? await landingSitemap() : m ? await jobsSitemap(Number(m[1])) : null;
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
