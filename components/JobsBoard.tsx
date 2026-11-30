"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { LiteJob } from "@/lib/lite";
import type { Overview, Places, SearchResult } from "@/lib/store";
import JobCard from "./JobCard";
import { daysAgo } from "@/lib/format";

type Filters = { q: string; mode: string; role: string; country: string; place: string; sort: "new" | "az"; closed: boolean };
const EMPTY: Filters = { q: "", mode: "All", role: "All", country: "All", place: "", sort: "new", closed: false };
const MODE_CLASS: Record<string, string> = { Remote: "st-r", Hybrid: "st-h", Onsite: "st-o" };
const PAGE = 60;

function toParams(f: Filters) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.mode !== "All") p.set("mode", f.mode);
  if (f.role !== "All") p.set("role", f.role);
  if (f.country !== "All") p.set("country", f.country);
  if (f.country !== "All" && f.place) p.set("place", f.place);
  if (f.sort !== "new") p.set("sort", f.sort);
  if (f.closed) p.set("closed", "1");
  return p;
}

export default function JobsBoard({ initial, overview }: { initial: SearchResult; overview: Overview }) {
  const [f, setF] = useState<Filters>(EMPTY);
  const [ready, setReady] = useState(false);
  const [res, setRes] = useState<SearchResult>(initial);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const req = useRef(0);
  const stats = { total: overview.open, countries: overview.countryCount, remotePct: overview.remotePct };
  const newest = initial.jobs.filter((j) => !j.expiredAt).slice(0, 30);

  // Filters live in the URL so a filtered list can be shared (and the Skills page can link to it).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setF({ q: p.get("q") || "", mode: p.get("mode") || "All", role: p.get("role") || "All", country: p.get("country") || "All", place: p.get("place") || "", sort: p.get("sort") === "az" ? "az" : "new", closed: p.get("closed") === "1" });
    setReady(true);
  }, []);

  // Search runs on the server, so it works the same for a few thousand jobs or a few hundred thousand.
  useEffect(() => {
    if (!ready) return;
    const p = toParams(f);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
    if (!qs) {
      setRes(initial);
      return;
    }
    const id = ++req.current;
    setLoading(true);
    const t = setTimeout(() => {
      p.set("limit", String(PAGE));
      fetch(`/api/jobs?${p}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: SearchResult) => id === req.current && setRes(d))
        .catch(() => {})
        .finally(() => id === req.current && setLoading(false));
    }, f.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [f, ready, initial]);

  function more() {
    const p = toParams(f);
    p.set("offset", String(res.jobs.length));
    p.set("limit", String(PAGE));
    setLoading(true);
    fetch(`/api/jobs?${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: SearchResult) => setRes((x) => ({ total: d.total, jobs: [...x.jobs, ...d.jobs] })))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setOffset((o) => o + 1), 4000);
    return () => clearInterval(t);
  }, []);

  const roles = overview.roles;
  const countries = overview.countries;
  const [places, setPlaces] = useState<Places | null>(null);
  // Once a country is picked, load its states/provinces and cities for the second filter.
  useEffect(() => {
    setPlaces(null);
    if (f.country === "All") return;
    let live = true;
    fetch(`/api/places?country=${encodeURIComponent(f.country)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Places) => live && setPlaces(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [f.country]);
  const fmt = (n: number) => n.toLocaleString("en");
  const realCountries = countries.filter((c) => !["Worldwide", "Europe", "EMEA", "North America", "Latin America", "Americas", "Asia-Pacific"].includes(c.name));
  const areas = countries.filter((c) => !realCountries.includes(c));
  const results: LiteJob[] = res.jobs;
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
            <select id="country" aria-label="Country" value={f.country} onChange={(e) => set({ country: e.target.value, place: "" })}>
              <option value="All">All countries</option>
              <optgroup label="Countries">
                {realCountries.map((c) => <option key={c.name} value={c.name}>{c.name} ({fmt(c.count)})</option>)}
              </optgroup>
              {areas.length > 0 && (
                <optgroup label="Regions">
                  {areas.map((c) => <option key={c.name} value={c.name}>{c.name} ({fmt(c.count)})</option>)}
                </optgroup>
              )}
            </select>
            {f.country !== "All" && (places ? places.regions.length + places.cities.length > 0 : !!f.place) && (
              <select id="place" aria-label="State or city" value={f.place} onChange={(e) => set({ place: e.target.value })}>
                <option value="">All of {f.country}</option>
                {!places && f.place && <option value={f.place}>{f.place}</option>}
                {places && places.regions.length > 0 && (
                  <optgroup label={f.country === "UAE" ? "Emirates" : f.country === "Canada" ? "Provinces" : "States"}>
                    {places.regions.map((r) => <option key={`r-${r.name}`} value={r.name}>{r.name} ({fmt(r.count)})</option>)}
                  </optgroup>
                )}
                {places && places.cities.length > 0 && (
                  <optgroup label="Cities">
                    {places.cities.filter((c) => !places.regions.some((r) => r.name === c.name)).map((c) => <option key={`c-${c.name}`} value={c.name}>{c.name} ({fmt(c.count)})</option>)}
                  </optgroup>
                )}
              </select>
            )}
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
            {overview.expired > 0 && (
              <button className={`chip${f.closed ? " on" : ""}`} onClick={() => set({ closed: !f.closed })} title="Openings removed from the original site in the last 30 days">
                Include closed ({overview.expired.toLocaleString("en")})
              </button>
            )}
            <span className="count">{res.total.toLocaleString("en")} {res.total === 1 ? "opening" : "openings"}{loading ? " · searching…" : ""}</span>
          </div>
          <div className="list">
            {results.length || loading ? (
              results.map((j) => <JobCard key={j.id} job={j} />)
            ) : (
              <div className="empty">
                No openings match these filters. <button className="chip" onClick={() => setF(EMPTY)}>Clear filters</button>
              </div>
            )}
          </div>
          {res.total > results.length && (
            <p style={{ textAlign: "center", paddingBottom: 48, marginTop: -24 }}>
              <button className="btn ghost" onClick={more} disabled={loading}>Show more openings</button>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
