import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { DONATE } from "@/lib/donate";
import { ABOUT, GUIDES, JOB_SEEKERS, POPULAR, SOCIAL, type FooterColumn } from "@/lib/footer";
import { NETWORKS } from "@/lib/social";

// The footer is on every page, so its links don't preload: that would ask the server for all of them on each visit.
function Column({ title, links, wide, children }: FooterColumn & { wide?: boolean; children?: React.ReactNode }) {
  return (
    <nav className={`foot-col${wide ? " foot-wide" : ""}`} aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {links.map((l) => <li key={l.href}><Link href={l.href} prefetch={false}>{l.label}</Link></li>)}
      </ul>
      {children}
    </nav>
  );
}

function Donate() {
  const out = { target: "_blank", rel: "noopener noreferrer" };
  if (!DONATE.paypal && !DONATE.anyAmount && !DONATE.india) return null;
  const qr = DONATE.paypal && DONATE.qr;
  return (
    <div className="foot-donate">
      <p>{DONATE.label}</p>
      <div>
        {qr && (
          <a className="foot-qr" href={DONATE.paypal} aria-label="Give $1 with PayPal" {...out}>
            <img src={DONATE.qr} width={104} height={104} alt="QR code to give $1 with PayPal" loading="lazy" />
          </a>
        )}
        <div className="foot-give">
          {qr && <span>Scan to give $1</span>}
          {!qr && DONATE.paypal && <a href={DONATE.paypal} {...out}>PayPal</a>}
          {DONATE.anyAmount && <a href={DONATE.anyAmount} {...out}>Any amount</a>}
          {DONATE.india && <a href={DONATE.india} {...out}>UPI (India)</a>}
        </div>
      </div>
    </div>
  );
}

const ART: Record<(typeof GUIDES)[number]["art"], React.ReactNode> = {
  chat: (
    <>
      <rect x="20" y="17" width="42" height="26" rx="8" fill="#fff" />
      <path d="M30 43v9l10-9z" fill="#fff" />
      <path d="M36 25l-6 5 6 5M46 25l6 5-6 5" fill="none" stroke="#2343B8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="58" y="36" width="24" height="17" rx="7" fill="#0B1B3F" />
      <path d="M65 44.5h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  steps: (
    <>
      <path d="M18 56h16V44h16V32h16V20h16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="82" cy="20" r="8" fill="#0B1B3F" />
      <path d="M78.5 20l2.5 2.5 4.5-5" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  globe: (
    <>
      <circle cx="50" cy="38" r="23" fill="#fff" />
      <g fill="none" stroke="#2343B8" strokeWidth="2.5">
        <ellipse cx="50" cy="38" rx="10" ry="23" />
        <path d="M27 38h46M31 26h38M31 50h38" />
      </g>
      <path d="M72 14c6 0 10 4 10 10 0 7-10 15-10 15s-10-8-10-15c0-6 4-10 10-10z" fill="#0B1B3F" />
      <circle cx="72" cy="24" r="3.5" fill="#fff" />
    </>
  ),
};

/** The site footer. Change its links and social pages in lib/footer.ts. */
export default function Footer() {
  const social = NETWORKS.filter((n) => SOCIAL[n.id]);
  return (
    <footer className="foot wrap">
      <div className="in">
        <div className="foot-cols">
          <Column {...ABOUT}><Donate /></Column>
          <Column {...JOB_SEEKERS} />
          <Column {...POPULAR} wide />
          <nav className="foot-news" aria-label="Guides and insights">
            <h2>Guides &amp; insights</h2>
            <ul className="foot-guides">
              {GUIDES.map((g) => (
                <li key={g.href}>
                  <Link href={g.href} prefetch={false}>
                    <svg className={`art-${g.art}`} viewBox="0 0 100 76" aria-hidden="true">{ART[g.art]}</svg>
                    <span><small>{g.kind}</small><b>{g.title}</b></span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="foot-bar">
          <p>© {new Date().getFullYear()} <strong>{BRAND.name}.</strong> All rights reserved</p>
          {social.length > 0 && (
            <ul className="foot-social">
              {social.map((n) => (
                <li key={n.id}>
                  <a href={SOCIAL[n.id]} aria-label={`${BRAND.name} on ${n.label}`} target="_blank" rel="noopener noreferrer">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={n.path} /></svg>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
