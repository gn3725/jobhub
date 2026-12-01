// "One of a kind" designs: a seed picks a layout, type pairing, colours, heading and skill styles,
// so each person can shuffle until they get a resume nobody else has. Same seed, same design.
// Every value from the user's text goes through esc() (via secBody) before it joins the HTML.
import { esc, secBody, split, type CV, type Section } from "./resume";

export const MAX_SEED = 36 ** 5;
export const seedCode = (seed: number) => seed.toString(36).toUpperCase().padStart(5, "0");
export const codeSeed = (code: string) => {
  const n = parseInt(code.trim().replace(/^#/, ""), 36);
  return Number.isFinite(n) && n >= 0 && n < MAX_SEED ? n : null;
};
export const randomSeed = () => Math.floor(Math.random() * MAX_SEED);

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(h: number, s: number, l: number) {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0");
  return `#${f(0)}${f(8)}${f(4)}`;
}

const LAYOUTS = ["left", "right", "band", "gutter", "stack"] as const;
// [heading font, heading weight, body font, letter spacing for the name]
const TYPE: [string, number, string, string][] = [
  ["Archivo", 900, "Inter", "-.04em"],
  ["DM Serif Display", 400, "Inter", "-.01em"],
  ["Fraunces", 700, "IBM Plex Sans", "-.03em"],
  ["Space Grotesk", 700, "Inter", "-.04em"],
  ["Syne", 800, "IBM Plex Sans", "-.02em"],
  ["Playfair Display", 800, "Source Serif 4", "-.02em"],
  ["Bricolage Grotesque", 800, "Inter", "-.04em"],
  ["Space Grotesk", 700, "JetBrains Mono", "-.03em"],
];
const NAMES = ["upper", "split", "plain", "monogram"] as const;
const HEADS = ["rule", "block", "num", "caps", "bar"] as const;
const SKILLS = ["pills", "square", "list", "grid"] as const;
const SIDES = ["dark", "tint", "none"] as const;
const DECOS = ["none", "corner", "stripe", "circle"] as const;
const PAPERS = ["#ffffff", "#fbf8f2", "#f6f7f9", "#fffdf7", "#ffffff"];

export interface Look {
  layout: (typeof LAYOUTS)[number]; type: (typeof TYPE)[number]; name: (typeof NAMES)[number]; head: (typeof HEADS)[number];
  skill: (typeof SKILLS)[number]; side: (typeof SIDES)[number]; deco: (typeof DECOS)[number];
  acc: string; paper: string; dark: string; tint: string; size: number;
}

export function look(seed: number): Look {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const hue = Math.floor(r() * 360);
  const layout = pick(LAYOUTS);
  return {
    layout, type: pick(TYPE), name: pick(NAMES), head: pick(HEADS), skill: pick(SKILLS),
    // a coloured side panel only makes sense for side layouts
    side: layout === "left" || layout === "right" ? pick(SIDES) : "none",
    deco: pick(DECOS),
    // greens and yellows look neon at the same lightness as blues and reds, so darken them
    acc: hex(hue, 55 + Math.floor(r() * 25), (hue > 45 && hue < 190 ? 28 : 38) + Math.floor(r() * 9)),
    paper: pick(PAPERS),
    dark: hex((hue + 180 + Math.floor(r() * 60) - 30) % 360, 18 + Math.floor(r() * 14), 12 + Math.floor(r() * 4)),
    tint: hex(hue, 45, 95),
    size: 12.5 + Math.floor(r() * 3) * 0.5,
  };
}

/** One-line description, shown under the design code. */
export function describe(L: Look): string {
  const lay = { left: "sidebar on the left", right: "sidebar on the right", band: "colour band header", gutter: "headings in the margin", stack: "centred, single column" }[L.layout];
  return `${L.type[0]} with ${L.type[2]}, ${lay}`;
}

export function renderRemix(cv: CV, seed: number, accOverride?: string | null): string {
  const L = look(seed);
  const a = accOverride || L.acc;
  const [hf, hw, bf, ls] = L.type;
  const { side, main } = split(cv);
  const onDark = L.side === "dark";
  const ini = cv.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  let n = 0;
  const h = (s: Section) => {
    n++;
    const num = L.head === "num" ? `<span class="n">${String(n).padStart(2, "0")}</span>` : "";
    return `<h4>${num}<span>${esc(s.title)}</span></h4>`;
  };
  const skills = (s: Section) =>
    !s.list.length ? secBody(s)
      : L.skill === "list" ? `<p style="margin:0">${s.list.map(esc).join(" · ")}</p>`
      : `<div class="rxk">${s.list.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;
  const block = (s: Section) => `<section>${h(s)}${skills(s)}</section>`;
  const nameHTML = L.name === "split"
    ? (() => { const p = cv.name.trim().split(/\s+/); const last = p.length > 1 ? p.pop()! : ""; return `<span class="f">${esc(p.join(" "))}</span> ${last ? `<b>${esc(last)}</b>` : ""}`; })()
    : esc(cv.name);
  const header = `<header class="hd">${L.name === "monogram" ? `<div class="mg">${esc(ini)}</div>` : ""}<div><div class="nm">${nameHTML}</div>${cv.head ? `<div class="hl">${esc(cv.head)}</div>` : ""}</div></header>`;
  const contact = (sep: string) => `<div class="ct">${cv.contact.map(esc).join(sep)}</div>`;
  const deco = L.deco === "none" ? "" : `<div class="dc dc-${L.deco}"></div>`;

  let body: string;
  if (L.layout === "left" || L.layout === "right") {
    const aside = `<aside><section><h4><span>Contact</span></h4>${cv.contact.map((c) => `<div>${esc(c)}</div>`).join("")}</section>${side.map(block).join("")}</aside>`;
    const mainH = `<main>${header}${main.map(block).join("")}</main>`;
    body = L.layout === "left" ? aside + mainH : mainH + aside;
  } else if (L.layout === "band") {
    body = `<div class="band">${header}${contact("  ·  ")}</div><div class="cols"><main>${main.map(block).join("")}</main><aside>${side.map(block).join("")}</aside></div>`;
  } else if (L.layout === "gutter") {
    body = `${header}${contact("  /  ")}<div class="rows">${cv.secs.map((s) => `<div class="row">${h(s)}<div>${skills(s)}</div></div>`).join("")}</div>`;
  } else {
    body = `${header}${contact("  ·  ")}<main>${main.map(block).join("")}</main>${side.length ? `<div class="grid">${side.map(block).join("")}</div>` : ""}`;
  }

  const ink = "#16181c", soft = "#5b616b";
  const sideBg = L.side === "dark" ? L.dark : L.side === "tint" ? L.tint : "transparent";
  const sideInk = onDark ? "#f1eee8" : ink;
  const css = `
.rx{background:${L.paper};color:${ink};font:${L.size}px/1.55 "${bf}",sans-serif;position:relative;--a:${a}}
.rx .nm{font:${hw} 50px/0.95 "${hf}",serif;letter-spacing:${ls};color:${ink}}
.rx .nm b{font-weight:${hw};color:${a}}.rx .nm .f{font-weight:${hw > 400 ? 400 : hw}}
.rx.N-upper .nm{text-transform:uppercase;font-size:46px}
.rx .hl{font:600 16px "${bf}",sans-serif;color:${a};margin-top:8px}
.rx .hd{display:flex;gap:18px;align-items:center;margin-bottom:14px}
.rx .mg{width:74px;height:74px;flex:none;border-radius:${L.type[0].includes("Serif") || L.type[0] === "Playfair Display" ? "50%" : "14px"};background:${a};color:#fff;display:flex;align-items:center;justify-content:center;font:${hw} 30px "${hf}",serif}
.rx .ct{font-size:12px;color:${soft};margin-bottom:22px}
.rx section{margin-bottom:18px}
.rx h4{margin:0 0 10px;font:${hw} 17px "${hf}",serif;letter-spacing:-.01em;display:flex;align-items:baseline;gap:8px}
.rx.H-rule h4{border-bottom:1.5px solid currentColor;padding-bottom:4px}
.rx.H-block h4 span{background:${a};color:#fff;padding:3px 10px;border-radius:3px;font-size:14px}
.rx.H-num h4 .n{color:${a};font-size:13px;font-family:"${bf}",sans-serif;font-weight:700}
.rx.H-caps h4{font:700 12px "${bf}",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:${a}}
.rx.H-bar h4{border-left:4px solid ${a};padding-left:10px}
.rx .eo,.rx .ed{color:${soft}}
.rx .rxk{display:flex;flex-wrap:wrap;gap:6px}
.rx.S-pills .rxk span{border:1px solid ${onDark ? "rgba(255,255,255,.3)" : "rgba(0,0,0,.18)"};border-radius:99px;padding:2px 10px;font-size:12px}
.rx.S-square .rxk span{background:${onDark ? "rgba(255,255,255,.1)" : L.tint};border-left:3px solid ${a};padding:2px 8px;font-size:12px}
.rx.S-grid .rxk{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px}.rx.S-grid .rxk span{font-size:12px;border-bottom:1px dotted ${onDark ? "rgba(255,255,255,.3)" : "rgba(0,0,0,.25)"};padding:2px 0}
.rx.L-left,.rx.L-right{display:grid}
.rx.L-left{grid-template-columns:250px 1fr}.rx.L-right{grid-template-columns:1fr 240px}
.rx.L-left aside,.rx.L-right aside{background:${sideBg};color:${sideInk};padding:44px 26px;font-size:12px}
.rx.L-right aside{border-left:${L.side === "none" ? `1px solid rgba(0,0,0,.12)` : "0"}}
.rx.L-left aside{border-right:${L.side === "none" ? `1px solid rgba(0,0,0,.12)` : "0"}}
.rx.L-left aside .eo,.rx.L-left aside .ed,.rx.L-right aside .eo,.rx.L-right aside .ed{color:${onDark ? "#b9b4aa" : soft}}
.rx.L-left main,.rx.L-right main{padding:48px 38px}
.rx.L-left .nm,.rx.L-right .nm{font-size:42px}.rx.N-upper.L-left .nm,.rx.N-upper.L-right .nm{font-size:38px}
.rx.L-band .band{background:${L.dark};color:#fff;padding:44px 52px 26px}
.rx.L-band .band .nm{color:#fff}.rx.L-band .band .ct{color:#d6d2ca;margin:0}
.rx.L-band .band .hl{filter:brightness(1.6)}
.rx.L-band .cols{display:grid;grid-template-columns:1.7fr 1fr;gap:32px;padding:30px 52px}
.rx.L-gutter{padding:52px 56px}
.rx.L-gutter .nm{font-size:58px}.rx.N-upper.L-gutter .nm{font-size:52px}
.rx.L-gutter .ct{border-bottom:3px solid ${ink};padding-bottom:14px}
.rx.L-gutter .row{display:grid;grid-template-columns:140px 1fr;gap:22px;padding:12px 0;border-bottom:1px solid rgba(0,0,0,.1)}
.rx.L-gutter .row h4{font-size:14px;border:0;padding:0;display:block;overflow-wrap:anywhere}.rx.L-gutter.H-caps .row h4{letter-spacing:.05em;font-size:11px}.rx.L-gutter.H-bar .row h4{border-left:4px solid ${a};padding-left:8px}
.rx.L-stack{padding:56px 64px}
.rx.L-stack .hd{justify-content:center;text-align:center;flex-direction:column;gap:10px}
.rx.L-stack .ct{text-align:center;border-top:1px solid rgba(0,0,0,.15);border-bottom:1px solid rgba(0,0,0,.15);padding:7px 0}
.rx.L-stack .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 28px;border-top:2px solid ${a};padding-top:16px}
.rx .dc{position:absolute;pointer-events:none}
.rx .dc-corner{top:0;right:0;width:64px;height:64px;background:${a}}
.rx .dc-stripe{top:0;left:0;right:0;height:8px;background:${a}}
.rx .dc-circle{top:-90px;right:-90px;width:260px;height:260px;border-radius:50%;background:${a};opacity:.1}
.rx.L-band .dc-stripe{top:auto;bottom:0}`;
  return `<div class="cv rx L-${L.layout} N-${L.name} H-${L.head} S-${L.skill}" style="--a:${a}"><style>${css}</style>${deco}${body}</div>`;
}
