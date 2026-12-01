import type { Metadata } from "next";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import Link from "next/link";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type Field, type SkillStats, type TrendRow } from "@/lib/skills";
import { growthLabel, monthName, pct } from "@/lib/skillfmt";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Trending skills",
  description: "The skills employers ask for most this month, counted from real job postings, with who is hiring and free places to learn them.",
  alternates: { canonical: "/skills" },
};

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
  const remotePct = (r: TrendRow) => (info[r.name] ? Math.round((100 * info[r.name].remote) / Math.max(1, info[r.name].n ?? r.jobs)) : null);
  return (
    <>
      <section className="ohero wrap">
        <div className="in">
          <h1>Skills employers want right now</h1>
          <p>
            Counted from every open job on {BRAND.name} in {monthName(t.month)}. Updated daily, compared month to month. Pick a skill to see who is hiring for it, where, what it pays and where to learn it for free.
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
                <span><Change g={r.growth} /></span>
                <span className="hide-sm">{remotePct(r) ?? "–"}{remotePct(r) !== null ? "%" : ""}</span>
                <span className="hide-sm muted">{info[r.name]?.roles[0]?.[0] ?? "–"}</span>
              </div>
            ))}
          </div>
          <p className="note">
            Open jobs = openings that mention the skill. Change = how its share of all openings moved since {t.previous ? monthName(t.previous) : "last month"}
            {t.previous ? "" : " (shown from next month)"}. Remote = share of those openings that are remote.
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
              <li>Every day we read each open job on {BRAND.name} and note which of about 100 known skills it mentions, in the title, description or the employer&apos;s own tags.</li>
              <li>A skill&apos;s share is the percentage of all open jobs that mention it, so months with more or fewer jobs compare fairly.</li>
              <li>Learning links go to free or low-cost courses on other sites; we aren&apos;t paid for them.</li>
            </ul>
          </div>
        </div>
      </section>
      <div className="wrap"><AdSlot slot={AD_SLOTS.article} /></div>
      <section className="src wrap">
        <div className="in">
          <h2>Where our jobs come from</h2>
          <p style={{ color: "var(--muted)", margin: 0, maxWidth: "70ch" }}>
            We only use official APIs and public job-board feeds, follow each source&apos;s terms, show the source on every listing, and always send you to the original posting.
          </p>
          <div className="srcg">
            <div><h3>Company career sites</h3><ul><li>Greenhouse and Lever job boards</li><li>Career pages such as Accenture, Wipro, IBM and Adobe, read from the job data they publish for search engines</li></ul></div>
            <div><h3>Job board APIs</h3><ul><li>Remotive, Remote OK, Jobicy, Himalayas and We Work Remotely (remote jobs)</li><li>Arbeitnow (Europe)</li></ul></div>
            <div><h3>What we don&apos;t do</h3><ul><li>Scrape sites whose terms forbid it</li><li>Copy full job descriptions; we summarise and link</li></ul></div>
          </div>
        </div>
      </section>
    </>
  );
}
