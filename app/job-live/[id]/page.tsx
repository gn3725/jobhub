// The job page as Vercel serves it: /jobs/<id> is rewritten here (next.config.mjs), and visitors only ever see /jobs/<id>.
// Search engines open 500k+ different job pages, and saving each one in Vercel's page cache is billed per 8 KB written.
// Rendering is cheap (one row by id), so on Vercel the page is made when asked for and kept by the CDN for a day.
export { default, generateMetadata } from "../../jobs/[id]/page";
export const dynamic = "force-dynamic";
