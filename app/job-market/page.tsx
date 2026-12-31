import type { Metadata } from "next";
import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import { pageMeta } from "@/lib/meta";
import { AD_SLOTS } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { breadcrumbLd, countryPath, ldJson, rolePath } from "@/lib/seo";
import { getOverview } from "@/lib/store";
import { countryCounts, roleCounts } from "@/lib/browse";
import { remoteIndex } from "@/lib/remote";
import { levelIndex } from "@/lib/levelpages";
import { theCountry } from "@/lib/level";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { monthName, pct, usd } from "@/lib/skillfmt";
import { buildReport, MIN_COUNTRY, MIN_PAY_JOBS, REPORT_PATH, type PlaceRow } from "@/lib/report";

export const metadata: Metadata = pageMeta({
  title: "Job market report: where the open jobs are, remote share, skills and pay",
  description: "Our own count of open jobs this week: which countries and fields hire most, how many jobs are remote or entry-level, and which skills come with the highest listed pay.",
  path: REPORT_PATH,
  keywords: ["job market report", "hiring trends", "remote job statistics", "highest paying skills", "jobs by country"],
});

// Every count here is saved by the weekly crawl, so this page doesn't read the jobs table.
export const revalidate = 21600;

const n = (x: number) => x.toLocaleString("en");
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function Table({ rows, first, href, early }: { rows: PlaceRow[]; first: string; href: (name: string) => string; early?: boolean }) {
  return (
    <div className="report-scroll">
      <table className="report">
        <thead>
          <tr><th scope="col">{first}</th><th scope="col">Open jobs</th><th scope="col">Share of all</th><th scope="col">Remote</th>{early && <th scope="col">Internship or entry-level</th>}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row"><Link href={href(r.name)}>{r.name}</Link></th>
              <td>{n(r.count)}</td>
              <td>{pct(r.share)}</td>
              <td>{pct(r.remote)}</td>
              {early && <td>{r.early ? n(r.early) : "–"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function JobMarketPage() {
  const st = stats as unknown as SkillStats;
  const [o, countries, roles, remote, levels] = await Promise.all([getOverview(), countryCounts(), roleCounts(), remoteIndex(), levelIndex()]);
  const r = buildReport({ open: o.open, countries, roles, remote, levels, stats: st });
  const skills = trends(st).rows.slice(0, 10);
  const updated = o.updatedAt ? new Date(o.updatedAt).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null;
  const top3 = r.countries.slice(0, 3);
  const early = r.countries.some((c) => c.early > 0);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Jobs", path: "/jobs" }, { name: "Job market report", path: REPORT_PATH }])) }} />
      <section className="ohero wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/jobs">Jobs</Link></nav>
          <h1>Job market report</h1>
          <p>Where the open jobs are, how many you can do from home, and which skills come with the best listed pay. Counted from the jobs on {BRAND.name}.</p>
          {updated && <p className="ohero-sub">Jobs last checked {updated}</p>}
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <div className="tiles">
            <div className="tile"><b>{n(o.open)}</b><span>open jobs counted</span></div>
            <div className="tile"><b>{o.countryCount}</b><span>countries</span></div>
            <div className="tile"><b>{o.remotePct}%</b><span>fully remote</span></div>
            {r.pay[0] && <div className="tile"><b>{r.pay[0].name}</b><span>highest listed US pay, {usd(r.pay[0].median)} a year</span></div>}
          </div>

          {top3.length === 3 && (
            <>
              <h2 className="browse-h">Which countries have the most open jobs</h2>
              <p className="report-p">
                {list(top3.map((c) => theCountry(c.name))).replace(/^the /, "The ")} together hold {pct(top3.reduce((a, c) => a + c.share, 0))} of the jobs we list.
                {r.mostRemoteCountries.length > 1 && <> Size and flexibility don&apos;t go together: among countries with at least {n(MIN_COUNTRY)} openings, the largest remote shares are in {list(r.mostRemoteCountries.slice(0, 3).map((c) => `${theCountry(c.name)} (${pct(c.remote)})`))}.</>}
              </p>
              <Table rows={r.countries.slice(0, 15)} first="Country" href={countryPath} early={early} />
            </>
          )}

          <h2 className="browse-h">Which fields are hiring</h2>
          <p className="report-p">
            {r.fields[0] && <>{r.fields[0].name} has the most openings of the fields we track, {n(r.fields[0].count)} of them. </>}
            {r.mostRemoteFields[0] && <>If working from home matters most to you, {r.mostRemoteFields[0].name} is the better place to look: {pct(r.mostRemoteFields[0].remote)} of its jobs are fully remote. </>}
            {r.otherShare >= 1 && <>Another {pct(r.otherShare)} of jobs, such as care, trades, transport and hospitality, fall outside these fields.</>}
          </p>
          <Table rows={r.fields} first="Field" href={rolePath} />

          <AdSlot slot={AD_SLOTS.article} />

          {skills.length > 0 && (
            <>
              <h2 className="browse-h">The ten skills employers name most</h2>
              <p className="report-p">
                From {n(r.skillJobs)} jobs counted in {monthName(r.month)}. The share looks small because it is taken from every job, including the many that give no skills at all.
              </p>
              <ul className="browse-grid">
                {skills.map((s) => <li key={s.name}><Link href={`/skills/${skillSlug(s.name)}`}>{s.name}<em>{n(s.jobs)} · {pct(s.share)}</em></Link></li>)}
              </ul>
            </>
          )}

          {r.pay.length > 0 && (
            <>
              <h2 className="browse-h">Skills with the highest listed pay</h2>
              <p className="report-p">
                The middle value of yearly US-dollar pay ranges in job posts that name the skill. We only show skills with at least {n(MIN_PAY_JOBS)} such posts. These are mostly jobs in the United States, so use the order as a guide, not the amounts, if you work elsewhere.
              </p>
              <div className="report-scroll">
                <table className="report">
                  <thead><tr><th scope="col">Skill</th><th scope="col">Middle listed pay</th><th scope="col">Jobs with pay</th></tr></thead>
                  <tbody>
                    {r.pay.slice(0, 12).map((p) => (
                      <tr key={p.name}><th scope="row"><Link href={`/skills/${skillSlug(p.name)}`}>{p.name}</Link></th><td>{usd(p.median)}</td><td>{n(p.jobs)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {r.remoteSkills.length > 0 && (
            <>
              <h2 className="browse-h">Skills that most often mean remote work</h2>
              <ul className="browse-grid">
                {r.remoteSkills.map((s) => <li key={s.name}><Link href={`/skills/${skillSlug(s.name)}`}>{s.name}<em>{pct(s.remote)} remote</em></Link></li>)}
              </ul>
            </>
          )}

          <div className="how">
            <h2>How we count, and what to keep in mind</h2>
            <ul>
              <li>We count every job that was open on {BRAND.name} at the last weekly check. The same opening found twice is counted once.</li>
              <li>This is a count of the jobs we list, not of the whole job market. Countries whose employers publish jobs openly online, such as Germany, look bigger here than they are.</li>
              <li>Remote means the post says the job is fully remote. Hybrid jobs are not included.</li>
              <li>Internship and entry-level jobs are found by words in the job title, such as intern, graduate, junior or fresher, so some are missed.</li>
              <li>Many posts give no pay and few details. Skills and pay come only from the posts that do.</li>
            </ul>
            <p>You may quote these figures with a link to this page. See <Link href="/about">how {BRAND.name} works</Link> or <Link href="/contact">tell us about a mistake</Link>.</p>
          </div>
        </div>
      </section>
    </>
  );
}
