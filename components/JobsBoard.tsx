"use client";
import { useEffect, useRef, useState } from "react";
import type { LiteJob } from "@/lib/lite";
import type { Overview, Places, SearchResult } from "@/lib/store";
import JobCard from "./JobCard";

type Filters = { q: string; mode: string; role: string; country: string; place: string; sort: "new" | "az"; closed: boolean };
const EMPTY: Filters = { q: "", mode: "All", role: "All", country: "All", place: "", sort: "new", closed: false };
// Quick picks under the search box; each sets the Role filter when that role exists in the data.
const FIELDS: { role: string; k: string; hint: string }[] = [
  { role: "Engineering", k: "En", hint: "Backend, mobile, DevOps" },
  { role: "Data & AI", k: "AI", hint: "Analytics, ML, data" },
  { role: "Design", k: "De", hint: "Product, UX, brand" },
  { role: "Marketing", k: "Mk", hint: "SEO, paid, content" },
  { role: "Sales", k: "Sa", hint: "SDR, account exec" },
  { role: "Operations", k: "Op", hint: "Ops, support, HR" },
  { role: "Finance", k: "Fi", hint: "Accounting, FP&A" },
  { role: "Security", k: "Se", hint: "AppSec, SOC, pentest" },
];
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
  // What is typed in the search box; it is applied when the person presses Search or Enter.
  const [draft, setDraft] = useState("");
  const req = useRef(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  const jump = useRef(false);
  const stats = { total: overview.open, countries: overview.countryCount, remotePct: overview.remotePct };

  // Filters live in the URL so a filtered list can be shared (and the Skills page can link to it).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setDraft(p.get("q") || "");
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
    }, 0);
    return () => clearTimeout(t);
  }, [f, ready, initial]);

  // After a search, bring the results into view (they sit below the search box).
  useEffect(() => {
    if (loading || !jump.current) return;
    jump.current = false;
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loading, res]);

  function search(e?: React.FormEvent) {
    e?.preventDefault();
    jump.current = true;
    const q = draft.trim();
    if (q === f.q) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      jump.current = false;
    } else set({ q });
  }
  function clearAll() {
    setDraft("");
    setF(EMPTY);
  }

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
  const fields = FIELDS.filter((x) => roles.includes(x.role));
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));
  // The filters in use, shown above the results.
  const active = [
    f.q && `“${f.q}”`,
    f.role !== "All" && f.role,
    f.place || (f.country !== "All" && f.country),
    f.mode !== "All" && f.mode,
    f.closed && "incl. closed",
  ].filter(Boolean) as string[];

  return (
    <>
      <section className="ohero ohero-home wrap">
        <div className="in">
          <h1>Find your next job, anywhere in the world</h1>
          <p>Openings from company career pages and job boards, refreshed every day. Pick one, read the details, then apply on the original site.</p>
          <div className="ostats">
            <div><b>{stats.total.toLocaleString("en")}</b><span>open jobs</span></div>
            <div><b>{stats.countries}</b><span>countries</span></div>
            <div><b>{stats.remotePct}%</b><span>fully remote</span></div>
          </div>
        </div>
      </section>
      <section className="wrap">
        <div className="in board-in">
          <div className="searchcard">
          <form className="filters" role="search" onSubmit={search}>
            <input id="q" type="search" enterKeyHint="search" placeholder="Search role, company, skill or city" value={draft} onChange={(e) => {
              setDraft(e.target.value);
              // The clear (×) button empties the box: show all jobs again straight away.
              if (!e.target.value && f.q) set({ q: "" });
            }} aria-label="Search" />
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
            <button type="submit" className="search-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              Search
            </button>
          </form>
          </div>
          {fields.length > 0 && (
            <div className="fieldtiles" aria-label="Browse by field">
              {fields.map((x) => (
                <button key={x.role} className={`fieldtile${f.role === x.role ? " on" : ""}`} onClick={() => set({ role: f.role === x.role ? "All" : x.role })} aria-pressed={f.role === x.role}>
                  <i aria-hidden="true">{x.k}</i>
                  <span><b>{x.role}</b><small>{x.hint}</small></span>
                </button>
              ))}
            </div>
          )}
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
          </div>
          <div className="results-bar" ref={resultsRef} aria-live="polite">
            <span>
              <b>{loading ? "Searching…" : `${res.total.toLocaleString("en")} ${res.total === 1 ? "opening" : "openings"}`}</b>
              {active.length > 0 && <> for {active.map((a, i) => <span key={i} className="rtag">{a}</span>)}</>}
            </span>
            {active.length > 0 && <button type="button" className="clear-all" onClick={clearAll}>Clear all</button>}
          </div>
          <div className="list">
            {results.length || loading ? (
              results.map((j) => <JobCard key={j.id} job={j} />)
            ) : (
              <div className="empty">
                No openings match these filters. Try fewer words or another field. <button className="chip" onClick={clearAll}>Clear filters</button>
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
