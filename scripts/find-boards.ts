// Find which public job-board system a company uses: tries likely board names on each system and prints the ones
// that answer with jobs. Usage: npx tsx scripts/find-boards.ts "Company A" "Company B" ...  (or COMPANIES env, |-separated)
import { UA } from "../lib/sources/http";

type Probe = { kind: string; url: (s: string) => string; count: (d: any) => number };
const PROBES: Probe[] = [
  { kind: "greenhouse", url: (s) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`, count: (d) => d.jobs?.length ?? 0 },
  { kind: "lever", url: (s) => `https://api.lever.co/v0/postings/${s}?mode=json`, count: (d) => (Array.isArray(d) ? d.length : 0) },
  { kind: "ashby", url: (s) => `https://api.ashbyhq.com/posting-api/job-board/${s}`, count: (d) => d.jobs?.length ?? 0 },
  { kind: "workable", url: (s) => `https://apply.workable.com/api/v1/widget/accounts/${s}`, count: (d) => d.jobs?.length ?? 0 },
  { kind: "smartrecruiters", url: (s) => `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=1`, count: (d) => d.totalFound ?? 0 },
  { kind: "recruitee", url: (s) => `https://${s}.recruitee.com/api/offers/`, count: (d) => d.offers?.length ?? 0 },
  { kind: "personio", url: (s) => `https://${s}.jobs.personio.de/xml`, count: (d) => d },
  { kind: "teamtailor", url: (s) => `https://${s}.teamtailor.com/jobs.rss`, count: (d) => d },
  { kind: "breezy", url: (s) => `https://${s}.breezy.hr/json`, count: (d) => (Array.isArray(d) ? d.length : 0) },
  { kind: "pinpoint", url: (s) => `https://${s}.pinpointhq.com/postings.json`, count: (d) => d.data?.length ?? 0 },
  { kind: "bamboohr", url: (s) => `https://${s}.bamboohr.com/careers/list`, count: (d) => d.result?.length ?? 0 },
  { kind: "rippling", url: (s) => `https://api.rippling.com/platform/api/ats/v1/board/${s}/jobs`, count: (d) => (Array.isArray(d) ? d.length : 0) },
];
const slugs = (name: string) => {
  const base = name.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  const joined = base.replace(/ /g, "");
  const dashed = base.replace(/ /g, "-");
  return [...new Set([joined, dashed, base.split(" ")[0], `${joined}hq`, `${joined}inc`, `${joined}jobs`, `${joined}careers`, `${joined}app`, `${joined}io`, `${joined}labs`])].filter(Boolean);
};
async function hit(p: Probe, s: string): Promise<number> {
  try {
    const r = await fetch(p.url(s), { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return -r.status;
    const t = await r.text();
    // XML/RSS feeds (Personio, Teamtailor): count the job entries.
    if (p.kind === "personio") return (t.match(/<position>/g) || []).length;
    if (p.kind === "teamtailor") return (t.match(/<item>/g) || []).length;
    return p.count(JSON.parse(t));
  } catch {
    return -1;
  }
}
async function main() {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : (process.env.COMPANIES || "").split("|").map((s) => s.trim()).filter(Boolean);
  for (const n of names) {
    const found: string[] = [];
    await Promise.all(PROBES.flatMap((p) => slugs(n).map(async (s) => {
      const c = await hit(p, s);
      if (c > 0) found.push(`${p.kind}:${s}=${c}`);
    })));
    console.log(`${n} => ${found.sort().join(" ") || "none"}`);
  }
  // Workday sites given as WORKDAY="tenant.wdN/site ..." are checked directly.
  for (const b of (process.env.WORKDAY || "").split(/\s+/).filter(Boolean)) {
    const [host, site] = b.split("/");
    const r = await fetch(`https://${host}.myworkdayjobs.com/wday/cxs/${host.split(".")[0]}/${site}/jobs`, { method: "POST", headers: { "User-Agent": UA, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "" }) }).catch(() => null);
    console.log(`workday:${b} => ${r ? r.status : "fetch failed"} ${r?.ok ? (await r.json()).total : ""}`);
  }
}
main();
