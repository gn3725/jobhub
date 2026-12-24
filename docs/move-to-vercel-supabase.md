# Moving UrJobHub to Vercel and Supabase

The live site (EC2) and its database (AWS RDS) stay as they are until step 6. ZytraAds data in the same RDS is never read or touched.

## What it costs a month (prices read on 24 Dec 2026)

| | Plan | Cost |
| --- | --- | --- |
| Supabase | Pro $25, with Small compute (2 GB memory, $15, less the $10 credit) | about $30 |
| Supabase, if it feels slow | Same with Medium compute (4 GB, $60) | about $75 |
| Vercel | Pro, $20, which includes $20 of usage | about $20 to $50 |

- Free Supabase holds 500 MB. The jobs database is about 1.9 GB.
- Vercel's free plan is for personal, non-commercial use only. The site runs ads, so plan on Pro.
- The Vercel range is an estimate from how fast search engines filled the old page cache (about 2 million job pages a month). Set a spending limit in Vercel.
- AWS doesn't go away: the weekly crawl runs on the EC2 server, and ZytraAds uses the RDS.

## Steps

**1. Supabase (gopi).** Create a project on the Pro plan, region **East US (North Virginia)**, compute **Small**. Turn the Data API off if asked. Keep the database password safe.

**2. GitHub secrets (gopi).** [Add two](https://github.com/gn3725/jobhub/settings/secrets/actions). Leave the existing `DATABASE_URL` alone.

| Secret | Value |
| --- | --- |
| `SUPABASE_DB_URL` | Supabase > Connect > **Session pooler** (port 5432), with the database password filled in |
| `SUPABASE_SITE_PASSWORD` | A new long password, letters and numbers only, 16+ characters. It becomes the website's read-only login |

**3. Copy the jobs (Claude).** Run the "Copy jobs to Supabase" workflow with `check`, then `copy`. It reads RDS, rebuilds jobhub's tables in Supabase, and compares both sides. It can be run again any time before the switch.

**4. Vercel (gopi).** Move the team to Pro. In jobhub > Settings > Environment Variables, add these for **Preview** only:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Supabase > Connect > **Transaction pooler** (port 6543), with user `jobhub_site.<project ref>` and the password from `SUPABASE_SITE_PASSWORD` |
| `USE_DB_ON_VERCEL` | `1` |
| Everything else in the server's `.env` | Same values, except `DATABASE_URL`, `DB_*` and `PAGE_CACHE_MB` |

**5. Test (Claude and gopi).** Open the preview: home, search, a job, a city page, sitemap, contact form, ads.

**6. Switch (needs gopi's go-ahead).** Not on a Friday evening, when the crawl runs.
1. Lower the domain's DNS TTL to 5 minutes the day before.
2. Run the copy once more.
3. Set the GitHub variable `JOBS_DB` to `supabase`: the weekly crawl now writes there.
4. Give the Vercel variables to **Production** too, and redeploy.
5. Add `www.urjobhub.com` and `urjobhub.com` in Vercel > Domains (the second redirects to `www`), then change the DNS records to the values Vercel shows.

## Going back

Point DNS at the EC2 server again and delete the `JOBS_DB` variable. The old site and database are still there, with jobs as of the switch; the next crawl refreshes them. Keep both for at least two weekly crawls.

## What changes in the code

- `lib/db.ts`: 4 connections per copy of the site on Vercel, closed when idle; no per-session settings, which Supabase's transaction pooler doesn't keep; crawler connections lift Supabase's 2-minute query limit.
- `next.config.mjs`, `app/job-live`: on Vercel, job pages are made on demand and kept by the CDN for a day, because saving 500k+ pages in Vercel's page cache is billed per 8 KB. The memory page cache is for EC2 only.
- `scripts/copy-db.ts`: the copy, and the website's read-only login with its 25 s query limit.
- Workflows: `JOBS_DB` picks the database the crawl writes to.
