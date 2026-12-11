"use client";
// Search box for the interview guides and trending skills: matches as you type, tolerates typos,
// and when there is no guide for a role it still offers the closest guides and that role's open jobs.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { goodHits, searchGuides, type SearchDoc } from "@/lib/interview/search";

export const GUIDE_SEARCH_PATH = "/interview-questions/search";

type Props = {
  index: SearchDoc[];
  /** Guides shown as chips before anything is typed and as suggestions when nothing matches. */
  popular: SearchDoc[];
  initial?: string;
  placeholder?: string;
  /** "hero" overlaps the gradient header like the job search; "flat" sits in the page; "side" fits the sidebar. */
  variant?: "hero" | "flat" | "side";
  label?: string;
};

export default function GuideSearch({ index, popular, initial = "", placeholder = "Search a role or skill, e.g. Google Ads, Python developer", variant = "hero", label = "Search interview questions and skills" }: Props) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState(initial);
  const [active, setActive] = useState(-1);
  const typed = q.trim();
  const hits = useMemo(() => searchGuides(index, typed, 12), [index, typed]);
  const good = goodHits(hits);
  const shown = (good.length ? good : hits.slice(0, 5)).slice(0, variant === "side" ? 5 : 8);
  const suggestions = good.length ? [] : shown.length ? shown.map((h) => h.doc) : popular.slice(0, 6);
  const list = good.length ? shown.map((h) => h.doc) : suggestions;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!typed) return;
    const pick = list[active] ?? (good[0]?.doc);
    router.push(pick ? pick.href : `${GUIDE_SEARCH_PATH}?q=${encodeURIComponent(typed)}`);
  }

  function onKey(e: React.KeyboardEvent) {
    if (!typed || !list.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % list.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? list.length - 1 : a - 1)); }
    if (e.key === "Escape") setActive(-1);
  }

  const optId = (i: number) => `${id}-o${i}`;
  return (
    <div className={`gsearch gsearch-${variant}`}>
      <form className="gs-form" role="search" action={GUIDE_SEARCH_PATH} method="get" onSubmit={submit}>
        <label htmlFor={`${id}-q`} className={variant === "side" ? "gs-label" : "sr-only"}>{label}</label>
        <div className="gs-row">
          <input
            id={`${id}-q`}
            name="q"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            placeholder={placeholder}
            value={q}
            maxLength={100}
            onChange={(e) => { setQ(e.target.value); setActive(-1); }}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded={!!typed}
            aria-controls={`${id}-list`}
            aria-activedescendant={active >= 0 ? optId(active) : undefined}
          />
          <button type="submit" className="search-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <span>Search</span>
          </button>
        </div>
      </form>

      {!typed && variant !== "side" && popular.length > 0 && (
        <div className="gs-popular">
          <span>Popular:</span>
          {popular.slice(0, 8).map((d) => <Link key={d.href} className="chip" href={d.href}>{d.title.replace(/ interview questions$/, "")}</Link>)}
        </div>
      )}

      {typed && (
        <div className="gs-results" aria-live="polite">
          {!good.length && (
            <p className="gs-miss">
              No guide for “{typed}” yet. {shown.length ? "These are the closest:" : "Popular guides, and the open jobs for it:"}
            </p>
          )}
          <ul id={`${id}-list`} role="listbox" className="gs-list">
            {list.map((d, i) => (
              <li key={d.href} id={optId(i)} role="option" aria-selected={i === active} className={i === active ? "on" : undefined}>
                <Link href={d.href}>
                  <i aria-hidden="true">{d.kind === "guide" ? "Q&A" : "Skill"}</i>
                  <span><b>{d.title}</b><small>{d.sub}</small></span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="gs-more">
            <a href={`/?q=${encodeURIComponent(typed)}`}>Open jobs for “{typed}” →</a>
            {!good.length && <Link href="/interview-questions#common">Questions every interview asks →</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
