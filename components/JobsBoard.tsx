"use client";
import { useEffect, useRef, useState } from "react";
import type { LiteJob } from "@/lib/lite";
import type { Overview, Places, SearchResult } from "@/lib/store";
import JobCard from "./JobCard";
import { isBot } from "@/lib/geo";

/** The visitor's country and its biggest job cities and states (from /api/local). */
type Local = { country: string; count: number; href: string; regionWord: string; cities: Link[]; regions: Link[] };
type Link = { name: string; href: string; count: number };
// Remembered when someone picks "All countries", so the next visit opens worldwide too.
const SCOPE_KEY = "jh-scope";
const getScope = () => {
  try {
    return localStorage.getItem(SCOPE_KEY);
  } catch {
    return null;
  }
};
const setScope = (v: "world" | null) => {
  try {
    if (v) localStorage.setItem(SCOPE_KEY, v);
    else localStorage.removeItem(SCOPE_KEY);
  } catch {}
};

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
  // The last search request failed (network or server): say so instead of showing the old list.
  const [failed, setFailed] = useState(false);
  // What is typed in the search box; it is applied when the person presses Search or Enter.
  const [draft, setDraft] = useState("");
  const req = useRef(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  const jump = useRef(false);
  const stats = { total: overview.open, countries: overview.countryCount, remotePct: overview.remotePct };
  const [local, setLocal] = useState<Local | null>(null);
  // The country the board opened on by itself (the visitor's own). It stays out of the address bar.
  const [auto, setAuto] = useState<string | null>(null);

  // Filters live in the URL so a filtered list can be shared (and the Skills page can link to it).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setDraft(p.get("q") || "");
    setF({ q: p.get("q") || "", mode: p.get("mode") || "All", role: p.get("role") || "All", country: p.get("country") || "All", place: p.get("place") || "", sort: p.get("sort") === "az" ? "az" : "new", closed: p.get("closed") === "1" });
    setReady(true);
    // Open on the visitor's own country, unless the link already picks a country or they chose worldwide before.
    // Search engines always see the worldwide list, the same one the server sends.
    if (isBot(navigator.userAgent)) return;
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {}
    let live = true;
    fetch(`/api/local?tz=${encodeURIComponent(tz)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Local | { country: null }) => {
        if (!live || !d.country) return;
        const l = d as Local;
        setLocal(l);
        if (p.get("country") || getScope() === "world") return;
        setAuto(l.country);
        setF((x) => (x.country === "All" ? { ...x, country: l.country, place: "" } : x));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // Search runs on the server, so it works the same for a few thousand jobs or a few hundred thousand.
  useEffect(() => {
    if (!ready) return;
    const p = toParams(f);
    const qs = p.toString();
    const shown = new URLSearchParams(p);
    if (auto && f.country === auto && !f.place) shown.delete("country");
    const sq = shown.toString();
    window.history.replaceState(null, "", sq ? `?${sq}` : window.location.pathname);
    if (!qs) {
      setRes(initial);
      setFailed(false);
      return;
    }
    const id = ++req.current;
    setLoading(true);
    setFailed(false);
    const t = setTimeout(() => {
      p.set("limit", String(PAGE));
      // Give up after 25 s and say so, rather than showing "Searching…" forever.
      fetch(`/api/jobs?${p}`, { signal: AbortSignal.timeout(25_000) })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: SearchResult) => id === req.current && setRes(d))
        // Never leave the previous (unfiltered) list on screen as if it were the answer.
        .catch(() => {
          if (id !== req.current) return;
          setRes({ total: 0, jobs: [] });
          setFailed(true);
        })
        .finally(() => id === req.current && setLoading(false));
    }, 0);
    return () => clearTimeout(t);
  }, [f, ready, initial, auto]);

  // After a search, bring the results into view (they sit below the search box).
  useEffect(() => {
    if (loading || !jump.current) return;
    jump.current = false;
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loading, res]);

  // Search as the person types: apply the box a moment after they stop typing (Enter or Search applies it at once).
  useEffect(() => {
    if (!ready) return;
    const q = draft.trim();
    if (q === f.q || (q.length === 1 && !f.q)) return;
    const t = setTimeout(() => setF((x) => (x.q === q ? x : { ...x, q })), 400);
    return () => clearTimeout(t);
  }, [draft, ready, f.q]);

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
    // "Clear all" keeps the visitor's own country when the board opened on it.
    setF(auto ? { ...EMPTY, country: auto } : EMPTY);
  }
  /** Show every country, and remember it for next time. */
  function worldwide() {
    setScope("world");
    setAuto(null);
    set({ country: "All", place: "" });
  }
  /** Back to the visitor's own country. */
  function goLocal() {
    if (!local) return;
    setScope(null);
    setAuto(local.country);
    set({ country: local.country, place: "" });
  }

  function more() {
    const p = toParams(f);
    p.set("offset", String(res.jobs.length));
    p.set("limit", String(PAGE));
    setLoading(true);
    fetch(`/api/jobs?${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: SearchResult) => setRes((x) => ({ total: d.total, more: d.more, jobs: [...x.jobs, ...d.jobs] })))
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
    f.place || (f.country !== "All" && f.country !== auto && f.country),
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
            <select id="country" aria-label="Country" value={f.country} onChange={(e) => {
              const c = e.target.value;
              if (c === "All") worldwide();
              else {
                if (local && c === local.country) setScope(null);
                setAuto(null);
                set({ country: c, place: "" });
              }
            }}>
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
          {local && (f.country === local.country ? (
            <div className="localbar">
              <p>
                <span aria-hidden="true">📍</span> Showing jobs in <b>{local.country}</b> first, because you seem to be there.{" "}
                <button type="button" className="linkbtn" onClick={worldwide}>Show all countries</button>
              </p>
              {local.cities.length + local.regions.length > 0 && (
                <ul className="localchips" aria-label={`Jobs by place in ${local.country}`}>
                  {local.cities.map((c) => <li key={c.href}><a href={c.href}>{c.name} <em>{fmt(c.count)}</em></a></li>)}
                  {local.regions.slice(0, Math.max(0, 12 - local.cities.length)).map((c) => <li key={c.href}><a href={c.href}>{c.name} <em>{fmt(c.count)}</em></a></li>)}
                  <li><a href={local.href}>All of {local.country} →</a></li>
                </ul>
              )}
            </div>
          ) : f.country === "All" ? (
            <div className="localbar">
              <p>
                Showing jobs from every country.{" "}
                <button type="button" className="linkbtn" onClick={goLocal}>Show jobs in {local.country} ({fmt(local.count)})</button>
              </p>
            </div>
          ) : null)}
          <div className="results-bar" ref={resultsRef} aria-live="polite">
            <span>
              <b>{loading ? "Searching…" : `${res.total.toLocaleString("en")}${res.more ? "+" : ""} ${res.total === 1 ? "opening" : "openings"}`}</b>
              {active.length > 0 && <> for {active.map((a, i) => <span key={i} className="rtag">{a}</span>)}</>}
            </span>
            {active.length > 0 && <button type="button" className="clear-all" onClick={clearAll}>Clear all</button>}
          </div>
          <div className="list" style={loading ? { opacity: 0.4, pointerEvents: "none" } : undefined} aria-busy={loading}>
            {results.length || loading ? (
              results.map((j) => <JobCard key={j.id} job={j} />)
            ) : failed ? (
              <div className="empty">
                The search didn&apos;t load. Please try again.{" "}
                <button className="chip" onClick={() => setF((x) => ({ ...x }))}>Try again</button>
              </div>
            ) : (
              <div className="empty">
                No openings match these filters. Try fewer words or another field.{" "}
                {f.country !== "All" && f.q && <button className="chip" onClick={worldwide}>Search all countries</button>}{" "}
                <button className="chip" onClick={clearAll}>Clear filters</button>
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
