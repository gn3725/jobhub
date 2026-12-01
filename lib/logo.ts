// The brand mark as SVG, so the header, favicon, app icons and share images all draw the same shape.
import { BRAND } from "./brand";

const W = 'fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"';
/** White shapes drawn on the gradient square (64×64 grid). */
export const MARKS = {
  rise: `<path d="M19 22v11a13 13 0 0 0 26 0V17" ${W} stroke-width="6.5"/><path d="M37 24l8-8 8 8" ${W} stroke-width="6.5"/>`,
  lens: `<circle cx="29" cy="29" r="13" ${W} stroke-width="6"/><path d="M39 39l9 9" ${W} stroke-width="6.5"/><path d="M24 32l5-5 5 5" ${W} stroke-width="4"/>`,
  hub: `<path d="M32 32L18 20M32 32l15-10M32 32v15" ${W} stroke-opacity=".7" stroke-width="3.5"/><circle cx="32" cy="32" r="8" fill="#fff"/><circle cx="17" cy="19" r="5" fill="#fff"/><circle cx="48" cy="21" r="5" fill="#fff"/><circle cx="32" cy="49" r="5" fill="#fff"/>`,
} as const;
export type MarkName = keyof typeof MARKS;

/** The full mark: rounded gradient square plus the white shape. `id` keeps gradient ids unique on a page. */
export function markSvg({ size = 64, id = "ubg", rounded = true, kind = BRAND.mark as MarkName } = {}) {
  const { g1, g2, g3 } = BRAND.colors;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g1}"/><stop offset=".55" stop-color="${g2}"/><stop offset="1" stop-color="${g3}"/></linearGradient></defs><rect width="64" height="64" rx="${rounded ? 18 : 0}" fill="url(#${id})"/>${MARKS[kind] ?? MARKS.rise}</svg>`;
}

/** The mark as a data URL, for <img> in server-drawn images. */
export const markDataUrl = (opts?: Parameters<typeof markSvg>[0]) => `data:image/svg+xml;base64,${Buffer.from(markSvg(opts)).toString("base64")}`;
