import Link from "next/link";
import { useId } from "react";
import { BRAND } from "@/lib/brand";
import { markSvg } from "@/lib/logo";

/** The brand mark and wordmark. Change the name, mark and colours in lib/brand.ts. */
export default function Logo() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [lead, rest] = BRAND.wordmark;
  return (
    <Link className="logo" href="/" aria-label={`${BRAND.name} home`}>
      {BRAND.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={BRAND.logo} alt="" width={36} height={36} />
      ) : (
        <span className="logo-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markSvg({ size: 36, id: `lg-${id}` }) }} />
      )}
      <span className="logo-text">
        <span className="logo-word"><b>{lead}</b>{rest}</span>
        {BRAND.slogan && (
          <span className="logo-slogan">
            {BRAND.slogan.split(" · ").map((part, i) => (
              <span key={part}>{i > 0 && <i aria-hidden="true"> · </i>}{part}</span>
            ))}
          </span>
        )}
      </span>
    </Link>
  );
}
