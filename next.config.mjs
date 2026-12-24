import { fileURLToPath } from "node:url";
// The site's public address, worked out the same way as siteUrl() in lib/site.ts (www.urjobhub.com unless set).
const DOMAIN = "urjobhub.com"; // keep in step with BRAND.domain in lib/brand.ts
const siteUrl =
  [process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""]
    .map((u) => (u || "").trim().replace(/\/+$/, ""))
    .find((u) => /^https?:\/\/[^/]+$/.test(u) && !/\.vercel\.app$/i.test(u) && new URL(u).host !== DOMAIN) || `https://www.${DOMAIN}`;
const siteHost = new URL(siteUrl).host;
const bareHost = siteHost.replace(/^www\./, "");
const esc = (s) => s.replace(/[.]/g, "\\.");

/**
 * True only when the main address answers 200 over HTTPS (wherever it is hosted: AWS or Vercel). Checked at build
 * time, so the redirects below never send visitors to an address that doesn't work yet, and never fight a redirect
 * the web server (nginx) already does: if the main address itself redirects, this is false and nothing is added.
 */
async function mainAddressIsLive() {
  if (process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview" || !siteUrl.startsWith("https://")) return false;
  try {
    const res = await fetch(`${siteUrl}/robots.txt`, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    return res.status === 200;
  } catch {
    return false;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // scripts/deploy.sh builds into a separate folder and swaps it in, so the live site keeps running during a build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // On our own server, rendered pages are kept in memory with a size limit (cache-handler.cjs), not on disk: the disk
  // cache never deletes anything and filled 14 GB with job pages. Vercel has its own page cache, shared by all copies.
  ...(process.env.VERCEL ? {} : { cacheHandler: fileURLToPath(new URL("./cache-handler.cjs", import.meta.url)), cacheMaxMemorySize: 0 }),
  // Inlined into browser code too, so share links built in client components use the same site address as the server.
  env: { VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL || "" },
  // Search engines should index one address only. Visits to the other spelling of the domain (urjobhub.com vs
  // www.urjobhub.com) and to the old *.vercel.app address are sent to the main address for good.
  async redirects() {
    if (!(await mainAddressIsLive())) return [];
    const other = siteHost === bareHost ? `www.${bareHost}` : bareHost;
    return [
      { source: "/:path*", has: [{ type: "host", value: esc(other) }], destination: `${siteUrl}/:path*`, permanent: true },
      { source: "/:path*", has: [{ type: "host", value: ".+\\.vercel\\.app" }], destination: `${siteUrl}/:path*`, permanent: true },
    ];
  },
  // Vercel only: job pages are made on demand and kept by the CDN for a day (app/job-live/[id]/page.tsx says why).
  async rewrites() {
    return { beforeFiles: process.env.VERCEL ? [{ source: "/jobs/:id", destination: "/job-live/:id" }] : [] };
  },
  async headers() {
    if (!process.env.VERCEL) return [];
    return [{ source: "/jobs/:id", headers: [{ key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" }] }];
  },
  // Without a database, the search API reads data/jobs.json at request time.
  outputFileTracingIncludes: {
    "/api/jobs": ["./data/jobs.json"],
    "/sitemap.xml": ["./data/jobs.json"],
    "/sitemaps/[file]": ["./data/jobs.json"],
    "/llms.txt": ["./data/jobs.json"],
  },
  webpack: (config) => {
    // pdf.js optionally requires 'canvas' in Node; not needed in the browser.
    config.resolve.alias.canvas = false;
    return config;
  },
};
export default nextConfig;
