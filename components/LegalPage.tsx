import Link from "next/link";
import { breadcrumbLd, ldJson } from "@/lib/seo";

type Props = {
  title: string;
  intro: string;
  path: string;
  /** Shown under the title, e.g. "Last updated 1 December 2026". */
  updated?: string;
  /** Section headings for the "On this page" list: [anchor id, heading]. */
  toc?: [string, string][];
  children: React.ReactNode;
};

/** Ocean-styled page for long text: Privacy Policy, Terms, Contact. */
export default function LegalPage({ title, intro, path, updated, toc, children }: Props) {
  const crumbs = [{ name: "Home", path: "/" }, { name: title, path }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs)) }} />
      <section className="ohero wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
          </nav>
          <h1>{title}</h1>
          <p>{intro}</p>
          {updated && <p className="ohero-sub">{updated}</p>}
        </div>
      </section>
      <section className="wrap">
        <div className={`in legal${toc ? "" : " legal-solo"}`}>
          {toc && (
            <nav className="legal-toc" aria-label="On this page">
              <b>On this page</b>
              <ol>
                {toc.map(([id, h]) => (
                  <li key={id}><a href={`#${id}`}>{h}</a></li>
                ))}
              </ol>
            </nav>
          )}
          <article className="legal-body">{children}</article>
        </div>
      </section>
    </>
  );
}
