"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";

const TABS = [
  { href: "/", label: "Find jobs", short: "Jobs", match: (p: string) => p === "/" || p.startsWith("/jobs") },
  { href: "/?mode=Remote", label: "Remote", short: "Remote", match: () => false },
  { href: "/skills", label: "Trending skills", short: "Skills", match: (p: string) => p.startsWith("/skills") },
  { href: "/resume", label: "Resume builder", short: "Resume", match: (p: string) => p.startsWith("/resume") },
];

export default function Header() {
  const path = usePathname() || "/";
  return (
    <header className="top wrap">
      <div className="in nav">
        <Logo />
        <nav className="tabs" aria-label="Main">
          {TABS.map((t) => {
            const inner = (
              <>
                <span className="lg">{t.label}</span>
                <span className="sm">{t.short}</span>
              </>
            );
            const cls = `tab${t.match(path) ? " on" : ""}`;
            // The jobs list reads its filters from the URL when it loads, so the Remote shortcut does a full load.
            return t.label === "Remote" ? (
              <a key={t.label} className={`${cls} lg-only`} href={t.href}>{inner}</a>
            ) : (
              <Link key={t.label} className={cls} href={t.href}>{inner}</Link>
            );
          })}
        </nav>
        <Link className="btn-cta lg-only" href="/resume">Build my resume</Link>
      </div>
    </header>
  );
}
