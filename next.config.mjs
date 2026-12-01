/** @type {import('next').NextConfig} */
const nextConfig = {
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
