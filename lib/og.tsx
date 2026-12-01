// Share images (Open Graph / social cards), drawn on the server in the brand gradient.
import { ImageResponse } from "next/og";
import { BRAND } from "./brand";
import { markDataUrl } from "./logo";

export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard({ eyebrow, title, sub, chips = [] }: { eyebrow: string; title: string; sub?: string; chips?: string[] }) {
  const { g1, g2, g3 } = BRAND.colors;
  const t = title.length > 90 ? `${title.slice(0, 88)}…` : title;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "#fff", background: `linear-gradient(135deg, ${g1} 0%, ${g2} 55%, ${g3} 100%)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markDataUrl({ size: 64 })} width={64} height={64} alt="" style={{ borderRadius: 18, boxShadow: "0 8px 24px rgba(10,20,60,.25)" }} />
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>{BRAND.name}</div>
          <div style={{ marginLeft: "auto", fontSize: 24, padding: "8px 18px", borderRadius: 999, background: "rgba(255,255,255,.18)" }}>{eyebrow}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: t.length > 50 ? 60 : 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{t}</div>
          {sub && <div style={{ fontSize: 32, opacity: 0.92 }}>{sub}</div>}
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {chips.slice(0, 5).map((c) => (
            <div key={c} style={{ fontSize: 24, padding: "8px 18px", borderRadius: 999, background: "rgba(10,20,60,.28)" }}>{c}</div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

/** The brand mark as a square icon (favicon, home-screen icon, logo for search results). */
export function iconImage(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={markDataUrl({ size })} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size },
  );
}
