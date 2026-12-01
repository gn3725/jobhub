"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/site";

type Props = { slot: string; format?: "auto" | "fluid" | "rectangle" | "horizontal"; layoutKey?: string; className?: string };

/**
 * One Google AdSense unit, clearly labelled. Renders nothing until NEXT_PUBLIC_ADSENSE_CLIENT and the
 * unit's slot id are set, so the site looks the same without ads. Keep units away from Apply buttons
 * and never more than one per screen of content.
 */
export default function AdSlot(props: Props) {
  const path = usePathname();
  if (!ADSENSE_CLIENT || !props.slot) return null;
  // A fresh unit on every page, so client-side navigation shows a new ad instead of keeping the old one.
  return <AdUnit key={path} {...props} />;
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
