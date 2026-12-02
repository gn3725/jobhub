import { DONATE, donateLinks } from "@/lib/donate";

/**
 * A small, quiet "Support UrJobHub" link. `variant="footer"` is for the dark footer;
 * `withQr` adds the scan-to-pay code (shown on wider screens only).
 */
export default function DonateLink({ variant = "inline", withQr = false }: { variant?: "footer" | "inline"; withQr?: boolean }) {
  const links = donateLinks();
  if (!links.length) return null;
  const [main, ...rest] = links;
  const row = (
    <p className={`donate donate-${variant}`}>
      <a className="donate-btn" href={main.href} target="_blank" rel="noopener noreferrer">
        <span aria-hidden="true">♥</span> {DONATE.label}
      </a>
      <span className="donate-note">
        {DONATE.note}
        {rest.map((l) => (
          <span key={l.href}>
            {" · "}
            <a href={l.href} target="_blank" rel="noopener noreferrer">{l.name}</a>
          </span>
        ))}
      </span>
    </p>
  );
  if (!withQr || !DONATE.qr) return row;
  return (
    <div className="donate-box">
      <div>
        <p className="donate-why">It stays free with no sign-up. If it helped you, you can chip in to keep it that way.</p>
        {row}
      </div>
      <figure className="donate-qr">
        <img src={DONATE.qr} width={76} height={76} alt={`QR code to ${DONATE.label.toLowerCase()} with PayPal`} />
        <figcaption>Scan to give</figcaption>
      </figure>
    </div>
  );
}
