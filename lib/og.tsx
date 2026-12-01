// Share images (Open Graph / social cards), drawn on the server in the brand gradient.
import { ImageResponse } from "next/og";
import { BRAND } from "./brand";

export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard({ eyebrow, title, sub, chips = [] }: { eyebrow: string; title: string; sub?: string; chips?: string[] }) {
  const { g1, g2, g3 } = BRAND.colors;
  const t = title.length > 90 ? `${title.slice(0, 88)}…` : title;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "#fff", background: `linear-gradient(135deg, ${g1} 0%, ${g2} 55%, ${g3} 100%)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 18, background: "rgba(255,255,255,.22)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 26, height: 26, background: "#fff", borderRadius: "8px 50% 8px 50%" }} />
          </div>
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
  const { g1, g2, g3 } = BRAND.colors;
  const inner = Math.round(size * 0.44);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: Math.round(size * 0.28), background: `linear-gradient(135deg, ${g1}, ${g2} 55%, ${g3})` }}>
        <div style={{ width: inner, height: inner, background: "#fff", borderRadius: `${Math.round(inner * 0.3)}px 50% ${Math.round(inner * 0.3)}px 50%` }} />
      </div>
    ),
    { width: size, height: size },
  );
}
