// The site's public address, worked out the same way as SITE_URL in lib/site.ts.
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")).replace(/\/+$/, "");
const onCustomDomain = process.env.VERCEL_ENV === "production" && /^https:\/\/[^/]+$/.test(siteUrl) && !siteUrl.endsWith(".vercel.app");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Once the site has its own domain (urjobhub.com), visits to the old *.vercel.app address are sent there for good,
  // so search engines index one address only. Preview deployments are left alone.
  async redirects() {
    if (!onCustomDomain) return [];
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
