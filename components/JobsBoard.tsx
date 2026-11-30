"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { LiteJob } from "@/lib/lite";
import JobCard from "./JobCard";

type Stats = { total: number; expired: number; countries: number; remotePct: number };
import { daysAgo } from "@/lib/format";

type Filters = { q: string; mode: string; role: string; country: string; sort: "new" | "az"; closed: boolean };
const EMPTY: Filters = { q: "", mode: "All", role: "All", country: "All", sort: "new", closed: false };
const MODE_CLASS: Record<string, string> = { Remote: "st-r", Hybrid: "st-h", Onsite: "st-o" };
const PAGE = 60;

export default function JobsBoard({ initialJobs, stats }: { initialJobs: LiteJob[]; stats: Stats }) {
  const [jobs, setJobs] = useState<LiteJob[]>(initialJobs);
  const [loadingAll, setLoadingAll] = useState(initialJobs.length < stats.total + stats.expired);
  const [f, setF] = useState<Filters>(EMPTY);
  const [offset, setOffset] = useState(0);
  const [shown, setShown] = useState(PAGE);

  // Filters live in the URL so a filtered list can be shared (and the Skills page can link to it).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setF({ q: p.get("q") || "", mode: p.get("mode") || "All", role: p.get("role") || "All", country: p.get("country") || "All", sort: p.get("sort") === "az" ? "az" : "new", closed: p.get("closed") === "1" });
  }, []);
  useEffect(() => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.mode !== "All") p.set("mode", f.mode);
    if (f.role !== "All") p.set("role", f.role);
    if (f.country !== "All") p.set("country", f.country);
    if (f.sort !== "new") p.set("sort", f.sort);
    if (f.closed) p.set("closed", "1");
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
    setShown(PAGE);
  }, [f]);

  useEffect(() => {
    if (initialJobs.length >= stats.total + stats.expired) return;
    fetch("/jobs-index.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((all: LiteJob[]) => setJobs(all))
      .catch(() => {})
      .finally(() => setLoadingAll(false));
  }, [initialJobs.length, stats.total, stats.expired]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setOffset((o) => o + 1), 4000);
    return () => clearInterval(t);
  }, []);

  const open = useMemo(() => jobs.filter((j) => !j.expiredAt), [jobs]);
  const closedCount = jobs.length - open.length;
  const roles = useMemo(() => [...new Set(jobs.map((j) => j.role))].sort(), [jobs]);
  const countries = useMemo(() => [...new Set(jobs.map((j) => j.country))].filter((c) => c !== "—").sort(), [jobs]);

  const results = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const r = jobs.filter(
      (j) =>
        (f.closed || !j.expiredAt) &&
        (f.mode === "All" || j.mode === f.mode) &&
        (f.role === "All" || j.role === f.role) &&
        (f.country === "All" || j.country === f.country) &&
        (!q || [j.title, j.company, j.city, j.country, j.role, ...j.skills].join(" ").toLowerCase().includes(q)),
    );
    return f.sort === "az" ? [...r].sort((a, b) => a.title.localeCompare(b.title)) : r;
  }, [jobs, f]);

  const newest = open.slice(0, Math.min(open.length, 30));
  const boardRows = newest.length ? Array.from({ length: Math.min(6, newest.length) }, (_, i) => newest[(offset + i) % newest.length]) : [];
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));

  return (
    <>
      <section className="hero wrap">
        <div className="in">
          <div className="hero-head">
            <div>
              <h1>Every opening, one board.</h1>
              <p>Jobs gathered from company career pages and job boards around the world. Pick one, read the details, then apply on the original site.</p>
            </div>
            <div className="stats">
              <div className="stat"><b>{stats.total.toLocaleString("en")}</b><span>open roles</span></div>
              <div className="stat"><b>{stats.countries}</b><span>countries</span></div>
              <div className="stat"><b>{stats.remotePct}%</b><span>fully remote</span></div>
            </div>
          </div>
          <div className="board" aria-label="Newest openings">
            <div className="brow bhead">
              <span className="c-t">Posted</span><span>Role</span><span className="c-c">Destination</span><span>Mode</span><span className="c-t">Company</span>
            </div>
            {boardRows.map((j, i) => {
              const d = daysAgo(j.postedAt);
              return (
                <Link key={`${j.id}-${offset}-${i}`} className={`brow${i === boardRows.length - 1 && offset > 0 ? " flip" : ""}`} href={`/jobs/${j.id}`}>
                  <span className="flap c-t">{d === 0 ? "NEW" : `${d}D`}</span>
                  <span className="flap">{j.title}</span>
                  <span className="flap c-c">{j.city === "Remote" ? j.country : j.city}</span>
                  <span className={`flap ${MODE_CLASS[j.mode]}`}>{j.mode.toUpperCase()}</span>
                  <span className="flap c-t">{j.company}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <div className="filters">
            <input id="q" type="search" placeholder="Search role, company, skill or city" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Search" />
            <select id="role" aria-label="Role" value={f.role} onChange={(e) => set({ role: e.target.value })}>
              <option value="All">All roles</option>
              {roles.map((r) => <option key={r}>{r}</option>)}
            </select>
            <select id="country" aria-label="Location" value={f.country} onChange={(e) => set({ country: e.target.value })}>
              <option value="All">All locations</option>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select id="sort" aria-label="Sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
              <option value="new">Newest first</option>
              <option value="az">Title A–Z</option>
            </select>
          </div>
          <div className="chips">
            {["All", "Remote", "Hybrid", "Onsite"].map((m) => (
              <button key={m} className={`chip${f.mode === m ? " on" : ""}`} onClick={() => set({ mode: m })}>
                {m === "All" ? "Any workplace" : m}
              </button>
            ))}
            {(closedCount > 0 || stats.expired > 0) && (
              <button className={`chip${f.closed ? " on" : ""}`} onClick={() => set({ closed: !f.closed })} title="Openings removed from the original site in the last 30 days">
                Include closed ({(closedCount || stats.expired).toLocaleString("en")})
              </button>
            )}
            <span className="count">{results.length.toLocaleString("en")} {results.length === 1 ? "opening" : "openings"}{loadingAll ? " · loading all…" : ""}</span>
          </div>
          <div className="list">
            {results.length ? (
              results.slice(0, shown).map((j) => <JobCard key={j.id} job={j} />)
            ) : (
              <div className="empty">
                No openings match these filters. <button className="chip" onClick={() => setF(EMPTY)}>Clear filters</button>
              </div>
            )}
          </div>
          {results.length > shown && (
            <p style={{ textAlign: "center", paddingBottom: 48, marginTop: -24 }}>
              <button className="btn ghost" onClick={() => setShown((s) => s + PAGE)}>Show more openings</button>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
