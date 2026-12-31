"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/site";

type Props = { slot: string; format?: "auto" | "fluid" | "rectangle" | "horizontal"; layoutKey?: string; className?: string };

/**
 * One Google AdSense unit, clearly labelled, plus the AdSense script it needs. The script loads only on pages with an
 * AdSlot, so contact, legal, error and thin pages carry no ad code: Google doesn't allow ads on pages without real content,
 * and Auto ads would otherwise put them there. (The account tag in app/layout.tsx is on every page and shows nothing.)
 * The unit itself stays empty until its slot id is set; the script is then still there for Auto ads and AdSense's review.
 * Keep units away from Apply buttons and never more than one per screen of content.
 */
export default function AdSlot(props: Props) {
  const path = usePathname();
  if (!ADSENSE_CLIENT) return null;
  return (
    <>
      {/* React moves this to the page head and loads it once, however many units a page has. */}
      <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous" />
      {/* A fresh unit on every page, so client-side navigation shows a new ad instead of keeping the old one. */}
      {props.slot && <AdUnit key={path} {...props} />}
    </>
  );
}

function AdUnit({ slot, format = "auto", layoutKey, className }: Props) {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getAttribute("data-adsbygoogle-status")) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // Blocked by an ad blocker or not loaded yet; the space just stays empty.
    }
  }, []);
  return (
    <aside className={`ad${className ? ` ${className}` : ""}`} aria-label="Advertisement">
      <span className="ad-label">Advertisement</span>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        {...(layoutKey ? { "data-ad-layout-key": layoutKey } : {})}
        data-full-width-responsive="true"
        {...(process.env.NEXT_PUBLIC_ADSENSE_TEST === "1" ? { "data-adtest": "on" } : {})}
      />
    </aside>
  );
}
