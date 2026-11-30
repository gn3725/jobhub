"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Jobs", short: "Jobs", match: (p: string) => p === "/" || p.startsWith("/jobs") },
  { href: "/skills", label: "Trending skills", short: "Skills", match: (p: string) => p.startsWith("/skills") },
  { href: "/resume", label: "Resume builder", short: "Resume", match: (p: string) => p.startsWith("/resume") },
];

export default function Header() {
  const path = usePathname() || "/";
  return (
    <header className="top wrap">
      <div className="in nav">
        <Link className="logo" href="/">
          <i>J</i>Jobhub
        </Link>
        {TABS.map((t) => (
          <Link key={t.href} className={`tab${t.match(path) ? " on" : ""}`} href={t.href}>
            <span className="lg">{t.label}</span>
            <span className="sm">{t.short}</span>
          </Link>
        ))}
      </div>
    </header>
  );
}
