/**
 * Gives near-empty job pages real content. Some job lists come without a description, so those pages held one sentence
 * made from the title. This opens the job's own public page (the one our Apply button links to) and reads the schema.org
 * JobPosting data it publishes for search engines, then saves a short summary, key points, skills and pay, as for any
 * other job. Nothing is made up: a page that says little stays short, and stays out of Google (lib/quality.ts).
 *
 * Polite by design: robots.txt is read first for every site and obeyed, with one request a second at most per site.
 * A site that refuses us (403, 429), or whose pages carry no JobPosting data, is left alone for the rest of the run.
 */
import type { Job, JobSection } from "./types";
import { q } from "./db";
import { RICH_SQL } from "./quality";
import { parseRobots, type Robots } from "./robots";
import { findJobPosting, get, mapJobPosting } from "./sources/careersite";

/** Job id prefixes whose lists give no description, and how many different sites of each may be read at once. */
export const THIN_SOURCES: Record<string, number> = { sr: 1, workday: 4, ba: 1 };

export interface FilledJob {
  id: string;
  country: string;
  /** Empty when the page had nothing usable: remembered, so it isn't opened again next time. */
  details: JobSection[];
  summary?: string;
  skills?: string[];
  pay?: string | null;
}
type Pending = { id: string; country: string; company: string; url: string };
type Getter = (url: string) => Promise<{ status: number; body: string }>;

export interface FillOptions {
  minutes: number;
  /** Time between two requests to one site, in ms. */
  delayMs?: number;
  fetchPage?: Getter;
  log?: (m: string) => void;
}
export interface FillReport {
  filled: number;
  short: number;
  gone: number;
  blocked: string[];
}

/** What a job's own page says about it; null when the page has no JobPosting data. */
export function readPage(html: string, job: Pending): FilledJob | null {
  const posting = findJobPosting(html);
  const got: Job | null = posting && mapJobPosting(posting, job.url, job.company);
  if (!got) return null;
  return { id: job.id, country: job.country, details: got.details ?? [], ...(got.summary ? { summary: got.summary } : {}), skills: got.skills, pay: got.pay };
}

export async function saveFilled(rows: FilledJob[]) {
  if (!rows.length) return;
  await q(
    `update jobs j set details = n.details, summary = coalesce(n.summary, j.summary), pay = coalesce(j.pay, n.pay),
       skills = case when cardinality(n.skills) > 0 then n.skills else j.skills end
     from json_populate_recordset(null::jobs, $1::json) n where j.id = n.id and j.country = n.country`,
    [JSON.stringify(rows.map((r) => ({ ...r, skills: r.skills ?? [] })))],
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fillDetails(o: FillOptions): Promise<FillReport> {
  const delay = o.delayMs ?? 1000;
  const load = o.fetchPage ?? get;
  const log = o.log ?? (() => {});
  const deadline = Date.now() + o.minutes * 60000;
  const total: FillReport = { filled: 0, short: 0, gone: 0, blocked: [] };

  async function site(origin: string, jobs: Pending[], sum: FillReport) {
    let robots: Robots;
    try {
      const r = await load(`${origin}/robots.txt`);
      // Same reading of robots.txt as search engines: "not found" means no rules, a server error means stay away.
      if (r.status !== 200 && (r.status < 400 || r.status >= 500 || r.status === 429)) throw new Error(`robots.txt answered ${r.status}`);
      robots = parseRobots(r.status === 200 ? r.body : "");
    } catch (e) {
      sum.blocked.push(`${origin} (${e instanceof Error ? e.message : e})`);
      return;
    }
    const wait = Math.max(delay, robots.crawlDelayMs ?? 0);
    let batch: FilledJob[] = [], misses = 0, read = 0, errors = 0;
    try {
      for (const j of jobs) {
        if (Date.now() > deadline) break;
        const u = new URL(j.url);
        if (!robots.allowed(u.pathname + u.search)) {
          if (!read) {
            sum.blocked.push(`${origin} (robots.txt)`);
            break;
          }
          continue;
        }
        await sleep(wait);
        const r = await load(j.url).catch(() => ({ status: 0, body: "" }));
        if (r.status === 403 || r.status === 429) {
          sum.blocked.push(`${origin} (${r.status})`);
          break;
        }
        if (r.status === 404 || r.status === 410) {
          // Taken down. The weekly crawl closes it; no need to open it again.
          sum.gone++;
          batch.push({ id: j.id, country: j.country, details: [] });
        } else if (r.status !== 200) {
          if (++errors >= 10) {
            sum.blocked.push(`${origin} (keeps failing, last answer ${r.status})`);
            break;
          }
          continue;
        } else {
          const got = readPage(r.body, j);
          if (got) {
            read++;
            batch.push(got);
            if (got.details.length) sum.filled++;
            else sum.short++;
          } else if (++misses >= 10 && !read) {
            sum.blocked.push(`${origin} (no JobPosting data)`);
            break;
          }
        }
        errors = 0;
        if (batch.length >= 50) await saveFilled(batch.splice(0));
      }
    } finally {
      await saveFilled(batch);
    }
  }

  await Promise.all(
    Object.entries(THIN_SOURCES).map(async ([prefix, sites]) => {
      const sum: FillReport = { filled: 0, short: 0, gone: 0, blocked: [] };
      // More than one run can open is never needed. Newest first: those are the pages people and Google look at.
      const max = Math.ceil((o.minutes * 60000 * sites) / Math.max(delay, 1));
      const pending = await q<Pending>(
        `select id, country, company, url from jobs where expired_at is null and details is null and id like $1 and not (${RICH_SQL}) order by posted_at desc limit $2`,
        [`${prefix}-%`, Math.min(max, 60000)],
      );
      const bySite = new Map<string, Pending[]>();
      for (const j of pending) {
        if (!j.url.startsWith("https://")) continue;
        const { origin } = new URL(j.url);
        (bySite.get(origin) ?? bySite.set(origin, []).get(origin)!).push(j);
      }
      const queue = [...bySite];
      await Promise.all(Array.from({ length: sites }, async () => {
        for (let next; (next = queue.shift()) && Date.now() < deadline; ) {
          // One site's trouble doesn't stop the others.
          const [origin, jobs] = next;
          await site(origin, jobs, sum).catch((e) => sum.blocked.push(`${origin} (${e instanceof Error ? e.message : e})`));
        }
      }));
      log(`${prefix}: ${pending.length} waiting, ${sum.filled} pages filled, ${sum.short} had too little to say, ${sum.gone} taken down${sum.blocked.length ? `, stopped at ${sum.blocked.slice(0, 5).join("; ")}${sum.blocked.length > 5 ? ` and ${sum.blocked.length - 5} more` : ""}` : ""}`);
      total.filled += sum.filled;
      total.short += sum.short;
      total.gone += sum.gone;
      total.blocked.push(...sum.blocked);
    }),
  );
  return total;
}
