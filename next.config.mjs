// The site's public address, worked out the same way as SITE_URL in lib/site.ts.
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")).replace(/\/+$/, "");

/**
 * True only when the custom domain already answers from Vercel over HTTPS. Checked at build time, so a domain that is
 * set but not yet connected (DNS pending, no certificate) never gets traffic; the next deploy picks it up once it works.
 */
async function customDomainIsLive() {
  if (process.env.VERCEL_ENV !== "production" || !/^https:\/\/[^/]+$/.test(siteUrl) || siteUrl.endsWith(".vercel.app")) return false;
  try {
    const res = await fetch(`${siteUrl}/robots.txt`, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const onVercel = /vercel/i.test(res.headers.get("server") || "") || res.headers.has("x-vercel-id");
    return res.ok && onVercel;
  } catch {
    return false;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Inlined into browser code too, so share links built in client components use the same site address as the server.
  env: { VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL || "" },
  // Once urjobhub.com is connected and working, visits to the old *.vercel.app address are sent there for good,
  // so search engines index one address only. Preview deployments are left alone.
  async redirects() {
    if (!(await customDomainIsLive())) return [];
    return [{ source: "/:path*", has: [{ type: "host", value: ".+\\.vercel\\.app" }], destination: `${siteUrl}/:path*`, permanent: true }];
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
