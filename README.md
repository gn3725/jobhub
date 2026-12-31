# Jobhub

A job hub that gathers openings from company career pages and job boards worldwide, plus trending skills with places to learn them, and a free resume redesigner.

- **Jobs** (`/`): live board of the newest openings, search, and filters for Remote / Hybrid / Onsite, role and location. Each opening has its own page (`/jobs/<id>`) with an Apply button that goes to the original posting. We never take applications ourselves.
- **Trending skills** (`/skills`): in-demand skills, how many current openings ask for each, and free or low-cost courses.
- **Resume builder** (`/resume`): upload a PDF, Word (.docx) or text resume, or paste it, then pick one of four designs (Monolith, Swiss grid, Editorial, Blueprint) and download an A4 PDF. Everything runs in the browser; nothing is uploaded to a server.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run ingest     # fetch real jobs into data/jobs.json (otherwise sample jobs are shown)
npm test           # unit tests for parsing and source mapping
npm run build
```

## Where jobs come from

`npm run ingest` (and the weekly **Update jobs** GitHub Action) reads `data/sources.json` and pulls from official APIs and public feeds only:

| Source | What | Notes |
| --- | --- | --- |
| [Remotive](https://remotive.com/api-documentation) | Remote jobs | Credit Remotive and link back; a few requests a day at most |
| Remote OK, Jobicy, Himalayas, We Work Remotely | Remote job portals with free public feeds (`portals`) | Credit the portal and link back to its job page |
| Ashby, Workable, Recruitee (public job-board APIs) | Small and medium companies and agencies | Seeds under `boards` in `data/sources.json`; more found automatically (below) |
| [Arbeitnow](https://www.arbeitnow.com/api/job-board-api) | Europe, many remote | Public, no key |
| [Greenhouse Job Board API](https://developers.greenhouse.io/job-board.html) | One company per board token | Add companies under `greenhouse` |
| [Lever Postings API](https://github.com/lever/postings-api) | One company per site name | Add companies under `lever` |
| [SmartRecruiters Posting API](https://developers.smartrecruiters.com/docs/posting-api) | Companies hiring through SmartRecruiters (Visa, Bosch, Ubisoft) | Public, no key |
| Company career sites | About 45 big employers (Accenture, Wipro, Infosys, TCS, IBM, Adobe, Amazon, SAP…) under `careerSites`; add one with just its careers site address | Reads the site's sitemap and the schema.org `JobPosting` data each job page publishes for search engines. Obeys robots.txt and Crawl-delay, at most one request a second, 60 jobs per site per run, stops on 403/429. Sites without JobPosting data are skipped |
| [Adzuna](https://developer.adzuna.com/) | Country search incl. India | Optional; needs `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` |

**Auto-discovery.** While importing, the ingest notes every link to a company job board (Greenhouse, Lever, Ashby, Workable, Recruitee, SmartRecruiters) that appears in a job's URL, description or career page. New boards go into `data/boards.json`; each run fetches the seeds plus 300 discovered boards (never-fetched first, then oldest), 25 newest jobs each, and drops boards that fail three runs in a row. The site keeps the newest 6,000 openings (`maxJobs`).

Rules we follow: show the source on every listing, store a short summary instead of the full description, always send people to the original posting, and do not scrape sites whose terms forbid it (LinkedIn, Indeed, Naukri, Glassdoor, Monster/foundit, Shine).

Each source maps into one `Job` shape (`lib/types.ts`); duplicates across sources and postings older than 45 days are dropped (`lib/dedupe.ts`).

## Layout

```
app/                 pages (Next.js App Router)
components/          JobsBoard, JobCard, ResumeBuilder, Header
lib/sources/         one file per job source
lib/normalize.ts     role, workplace, location and skill detection
lib/resume.ts        resume parser and the four designs
lib/resumeIO.ts      PDF / Word reading and PDF export (browser only)
scripts/ingest.ts    fetch, normalise, dedupe, write data/jobs.json
data/sources.json    which sources and companies to import
```

## Database (optional, recommended past ~12,000 jobs)

Code lives in GitHub; jobs can live in any Postgres database (AWS RDS, Neon, …), reached with the standard `pg` driver over SSL.
Both sides use one secret, `DATABASE_URL`:

1. Vercel → jobhub → Storage → Create Database → Neon (free) → connect to the project. Vercel sets `DATABASE_URL` for the site.
2. Copy that value into GitHub → Settings → Secrets and variables → Actions → `DATABASE_URL`, so the weekly run can write jobs.

The weekly run creates the tables itself (`db/schema.sql`). To load the current `data/jobs.json` straight away: `DATABASE_URL=... npm run db:setup`.
Without `DATABASE_URL` everything keeps working from `data/jobs.json`.
To split the jobs table by country, run [db/split-by-country.sql](db/split-by-country.sql); its first lines say how.

## Deploying

**The live site (AWS).** Every merge to `main` goes live by itself: once CI passes, `.github/workflows/deploy.yml` runs `scripts/deploy.sh` on the EC2 server through its GitHub runner. The build needs no database. Before switching, the new version is tried privately on the server; if the build fails or the main pages don't load (for example because the database is too slow), the live site stays as it was; if the new version doesn't answer, the previous build is put back. Deploy by hand with **Actions → Deploy to AWS → Run workflow**, or `cd /data/jobhub && bash scripts/deploy.sh` on the server. A deploy waits for a running crawl to finish. Pause it with **Actions → Deploy to AWS → ⋯ → Disable workflow**.

Any other Next.js host works too. With Vercel, import the repo; every push (including the weekly jobs commit) redeploys the site.

## Ads and search engines

**Which pages carry ads and go in Google.** AdSense rejects sites with many near-empty pages, so `lib/quality.ts` decides which job pages have a real description; the others stay on the site but are `noindex`, left out of the sitemaps and load no ad code. Landing pages need 20 open jobs (`MIN_INDEX_JOBS`). The AdSense script comes from `<AdSlot>`, so a page without one has no ads.

**Google AdSense and Tag Manager.** The publisher id (`ca-pub-8540238221594550`) and GTM container (`GTM-W8DZ2ZTW`) are built in (`lib/site.ts`); env vars `NEXT_PUBLIC_ADSENSE_CLIENT` / `NEXT_PUBLIC_GTM_ID` override them. Set these in Vercel (Project → Settings → Environment Variables), then redeploy:

| Variable | What |
| --- | --- |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Your publisher id, `ca-pub-…` or `pub-…`. Loads the AdSense script, adds the `google-adsense-account` tag and fills `/ads.txt`. |
| `NEXT_PUBLIC_ADSENSE_SLOT_FEED` | Ad unit under job lists (home, /jobs, browse pages). |
| `NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE` | Ad unit below a job's details, and on skill pages. |
| `NEXT_PUBLIC_ADSENSE_SLOT_SIDE` | Ad unit in the job page sidebar, below the resume card. |

Ad units are labelled "Advertisement", never next to Apply buttons, and not shown on closed jobs, the resume builder or error pages. Without slot ids you can still turn on Auto ads in AdSense.

**SEO and AI crawlers.** `/robots.txt` welcomes search engines and AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others). `/sitemap.xml` is an index of `/sitemaps/pages.xml` and `/sitemaps/jobs-N.xml` (every open job, plus jobs closed in the last 30 days). Every job page has Google for Jobs `JobPosting` data; closed jobs get a past `validThrough` and `noindex`. `/llms.txt` summarises the site for AI assistants. Browse pages: `/jobs`, `/jobs/role/<field>`, `/jobs/in/<country>`, `/remote-jobs`. Set `NEXT_PUBLIC_SITE_URL` when you move to your own domain, and submit `/sitemap.xml` in Google Search Console (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` adds its verification tag).

## Contact form, Privacy Policy and Terms

`/privacy`, `/terms` and `/contact` are linked in the footer. Their "last updated" date and governing-law country are in `lib/legal.ts`.

The contact form posts to `/api/contact`, which emails the message through [Resend](https://resend.com) (free plan, 3,000 emails a month) with **Reply-To** set to the sender, so you can answer straight from your inbox. Spam protection: a hidden honeypot field, a minimum fill time, a link limit, and at most 3 messages per visitor every 10 minutes. Setup:

1. Sign up at resend.com with the email address that should receive messages.
2. API Keys → Create API key (Sending access) and copy it.
3. In Vercel → Settings → Environment Variables add `RESEND_API_KEY` (the key) and `CONTACT_TO_EMAIL` (the same address as your Resend account), tick Production, then redeploy (Deployments → ⋯ → Redeploy). New env vars only apply to deploys made after they were added.

The address is read only on the server, so it never appears in page source. Until both are set, the form shows "isn't switched on yet". Without a verified domain, Resend only delivers to the address you signed up with; once you have your own domain, verify it in Resend and set `CONTACT_FROM_EMAIL`.
