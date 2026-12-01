import Link from "next/link";
import { BRAND } from "@/lib/brand";

/** The brand mark and name. Swap the name, logo file and colours in lib/brand.ts. */
export default function Logo() {
  return (
    <Link className="logo" href="/" aria-label={`${BRAND.name} home`}>
      {BRAND.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={BRAND.logo} alt="" width={36} height={36} />
      ) : (
        <span className="logo-mark" aria-hidden="true"><span /></span>
      )}
      <span>{BRAND.name}</span>
    </Link>
  );
}
