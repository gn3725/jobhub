import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import Link from "next/link";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type Field, type SkillStats, type TrendRow } from "@/lib/skills";
import { growthLabel, monthName, pct } from "@/lib/skillfmt";
import { BRAND } from "@/lib/brand";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import GuideSearch from "@/components/GuideSearch";
import { guideIndex } from "@/lib/guideIndex";

export const metadata: Metadata = pageMeta({
  title: "Top in-demand skills employers want: trending job skills",
  description: "The most in-demand job skills right now, counted from real job postings: AI, Python, SQL, cloud, sales and more. See who is hiring, typical pay and free places to learn each skill.",
  path: "/skills",
  keywords: ["in-demand skills", "top skills employers want", "skills to learn", "free courses", "job market trends"],
});

export const revalidate = 3600;

const FIELDS: Field[] = ["Software", "Data & AI", "Cloud & DevOps", "Security", "Design", "Marketing", "Sales", "Business"];
const fieldId = (f: string) => "f-" + skillSlug(f);

function Change({ g }: { g: number | null }) {
  if (g === null) return <span className="muted">new</span>;
  return <span className={g > 0 ? "up" : g < 0 ? "down" : "muted"}>{g > 0 ? "▲" : g < 0 ? "▼" : "•"} {growthLabel(g)}</span>;
}

export default function SkillsPage() {
  const st = stats as unknown as SkillStats;
  const t = trends(st);
  const info = (t.month && st.months[t.month].info) || {};
  const max = Math.max(1, ...t.rows.map((r) => r.jobs));
  const top = t.rows.slice(0, 20);
  const rising = t.previous ? t.rows.filter((r) => r.growth !== null && r.growth > 0 && r.jobs >= Math.max(20, t.total / 500)).sort((a, b) => b.growth! - a.growth!).slice(0, 6) : [];
  const byField = FIELDS.map((f) => ({ f, rows: t.rows.filter((r) => r.field === f) })).filter((x) => x.rows.length);
  const fieldTotals = byField.map((x) => ({ f: x.f, n: x.rows.reduce((a, r) => a + r.jobs, 0) })).sort((a, b) => b.n - a.n);
  const lead = t.rows[0];
  const index = guideIndex();
  // Before anything is typed, suggest the top skills themselves.
  const popular = top.slice(0, 8).map((r) => index.find((d) => d.kind === "skill" && d.title === r.name)).filter((d): d is NonNullable<typeof d> => !!d);
  const remotePct = (r: TrendRow) => (info[r.name] ? Math.round((100 * info[r.name].remote) / Math.max(1, info[r.name].n ?? r.jobs)) : null);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Trending skills", path: "/skills" }])) }} />
      <section className="ohero wrap">
        <div className="in">
          <h1>Skills employers want right now</h1>
          <p>
            Counted from every open job on {BRAND.name} in {monthName(t.month)}. Updated weekly, compared month to month. Pick a skill to see what it is, who is hiring for it, how to learn it for free and what interviewers ask.
          </p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">

          <div className="tiles">
            <div className="tile"><b>{t.total.toLocaleString("en")}</b><span>open jobs analysed</span></div>
            <div className="tile"><b>{t.rows.length}</b><span>skills tracked across 8 fields</span></div>
            {lead && <div className="tile"><b>{lead.name}</b><span>most requested, in {pct(lead.share)} of jobs</span></div>}
            {fieldTotals[0] && <div className="tile"><b>{fieldTotals[0].f}</b><span>field with the most skill mentions</span></div>}
          </div>

          <GuideSearch index={index} popular={popular} variant="flat" label="Search skills and interview questions" placeholder="Search a skill or role, e.g. SEO, Python, customer support" />

          <nav className="chips" aria-label="Jump to a field">
            <a className="chip on" href="#top">Top 20</a>
            {rising.length > 0 && <a className="chip" href="#rising">Rising</a>}
            {byField.map(({ f }) => <a key={f} className="chip" href={`#${fieldId(f)}`}>{f}</a>)}
          </nav>

          <h2 className="sk-h" id="top">Top 20 skills this month</h2>
          <div className="sktable" role="table" aria-label="Top 20 skills">
            <div className="skrow skhead" role="row">
              <span role="columnheader">#</span><span role="columnheader">Skill</span><span role="columnheader" className="hide-sm">Field</span>
              <span role="columnheader">Open jobs</span><span role="columnheader">Change</span><span role="columnheader" className="hide-sm">Remote</span><span role="columnheader" className="hide-sm">Hired most as</span>
            </div>
            {top.map((r, i) => (
              <div className="skrow" role="row" key={r.name}>
                <span className="rank">{i + 1}</span>
                <span><Link href={`/skills/${skillSlug(r.name)}`} className="skname">{r.name}</Link></span>
                <span className="hide-sm muted">{r.field}</span>
                <span className="skjobs">
                  <span>{r.jobs.toLocaleString("en")} <em>· {pct(r.share)}</em></span>
                  <span className="bar"><i style={{ width: `${Math.max(3, (100 * r.jobs) / max)}%` }} /></span>
                </span>
                <span>{t.previous ? <Change g={r.growth} /> : <span className="muted">–</span>}</span>
                <span className="hide-sm">{remotePct(r) ?? "–"}{remotePct(r) !== null ? "%" : ""}</span>
                <span className="hide-sm muted">{info[r.name]?.roles[0]?.[0] ?? "–"}</span>
              </div>
            ))}
          </div>
          <p className="note">
            Open jobs = openings that mention the skill. Change = how its share of all openings moved since {t.previous ? monthName(t.previous) : "last month"}
            {t.previous ? "" : " (shown once two similar months have been counted)"}. Remote = share of those openings that are remote.
          </p>

          {rising.length > 0 && (
            <>
              <h2 className="sk-h" id="rising">Rising fastest since {monthName(t.previous)}</h2>
              <div className="rise">
                {rising.map((r) => (
                  <Link key={r.name} href={`/skills/${skillSlug(r.name)}`} className="risecard">
                    <b>{r.name}</b>
                    <span className="up">▲ {growthLabel(r.growth)}</span>
                    <small>{r.jobs.toLocaleString("en")} jobs · {r.field}</small>
                  </Link>
                ))}
              </div>
            </>
          )}

          <h2 className="sk-h">By field</h2>
          <div className="fields">
            {byField.map(({ f, rows }) => (
              <div className="fld" key={f} id={fieldId(f)}>
                <h3>{f}</h3>
                <ol>
                  {rows.slice(0, 8).map((r) => (
                    <li key={r.name}>
                      <Link href={`/skills/${skillSlug(r.name)}`}>{r.name}</Link>
                      <span>{r.jobs.toLocaleString("en")} jobs{r.growth !== null ? ` · ${growthLabel(r.growth)}` : ""}</span>
                    </li>
                  ))}
                </ol>
                {rows.length > 8 && <small className="muted">+{rows.length - 8} more: {rows.slice(8, 14).map((r, i) => <span key={r.name}>{i ? ", " : ""}<Link href={`/skills/${skillSlug(r.name)}`}>{r.name}</Link></span>)}</small>}
              </div>
            ))}
          </div>

          <div className="how">
            <h2>How we count</h2>
            <ul>
              <li>Every week we read each open job on {BRAND.name} and note which of about 100 known skills it mentions, in the title, description or the employer&apos;s own tags.</li>
              <li>A skill&apos;s share is the percentage of all open jobs that mention it, so months with more or fewer jobs compare fairly.</li>
              <li>Learning links go to free or low-cost courses on other sites; we aren&apos;t paid for them.</li>
            </ul>
          </div>
        </div>
      </section>
      <div className="wrap"><AdSlot slot={AD_SLOTS.article} /></div>
    </>
  );
}
