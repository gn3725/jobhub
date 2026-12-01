// Twelve fixed resume themes in styles that are popular right now (2025–26): clean minimal,
// soft sidebars, timelines, bento cards, gradients, neo-brutalist and more.
// Pure functions: CV in, HTML string out. Styles live in app/globals.css under .t-<id>.
// Every value from the user's text goes through esc() (directly or via secBody).
import { esc, secBody, split, type CV, type Section } from "./resume";

export type ThemeId =
  | "clean" | "pastel" | "timeline" | "headline" | "executive" | "compact"
  | "developer" | "gradient" | "bento" | "brutal" | "corporate" | "nordic";

export const THEMES: { id: ThemeId; name: string; desc: string; acc: string }[] = [
  { id: "clean", name: "Clean Minimal", desc: "Airy, quiet, lots of white space", acc: "#2f6bff" },
  { id: "pastel", name: "Soft Sidebar", desc: "Floating pastel panel, friendly type", acc: "#7c4dff" },
  { id: "timeline", name: "Timeline", desc: "Career on a line with dots", acc: "#0f9d8a" },
  { id: "headline", name: "Bold Header", desc: "Full colour header block", acc: "#e0307a" },
  { id: "executive", name: "Executive", desc: "Centred serif, senior roles", acc: "#8a6d3b" },
  { id: "compact", name: "Compact", desc: "Dense two columns for long careers", acc: "#d9480f" },
  { id: "developer", name: "Developer", desc: "Terminal header, code tags", acc: "#22c55e" },
  { id: "gradient", name: "Gradient", desc: "Soft colour wash, rounded", acc: "#6d5dfc" },
  { id: "bento", name: "Bento", desc: "Sections in rounded cards", acc: "#ff7a1a" },
  { id: "brutal", name: "Neo-brutalist", desc: "Thick lines, hard shadows", acc: "#ffd400" },
  { id: "corporate", name: "Corporate", desc: "Navy and tidy for finance, consulting", acc: "#1f4e9c" },
  { id: "nordic", name: "Nordic", desc: "Warm beige, calm serif", acc: "#b5543a" },
];
export const isTheme = (id: string): id is ThemeId => THEMES.some((t) => t.id === id);

function mix(hex: string, t: number, to = "#ffffff") {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const ok = /^#[0-9a-f]{6}$/i;
  const a = p(ok.test(hex) ? hex : "#2f6bff"), b = p(to);
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

const initials = (cv: CV) => cv.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const list = (s: Section, cls = "tg") => s.list.length ? `<div class="${cls}">${s.list.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : secBody(s);
const sec = (s: Section, body = list(s), title = esc(s.title)) => `<section><h4>${title}</h4>${body}</section>`;
const ct = (cv: CV, sep: string) => cv.contact.map(esc).join(sep);
const head = (cv: CV) => (cv.head ? `<div class="hl">${esc(cv.head)}</div>` : "");

export function renderTheme(cv: CV, id: ThemeId, accIn?: string | null): string {
  const acc = accIn && /^#[0-9a-f]{6}$/i.test(accIn) ? accIn : THEMES.find((t) => t.id === id)!.acc;
  const vars = `--a:${acc};--a1:${mix(acc, 0.88)};--a2:${mix(acc, 0.94)};--a3:${mix(acc, 0.6)};--ad:${mix(acc, 0.45, "#000000")}`;
  const { side, main } = split(cv);
  const open = (extra = "") => `<div class="cv t-${id}${extra}" style="${vars}">`;
  const nm = `<div class="nm">${esc(cv.name)}</div>`;

  switch (id) {
    case "clean":
      return `${open()}<header>${nm}${head(cv)}<div class="ct">${ct(cv, "<i>/</i>")}</div></header>${cv.secs.map((s) => sec(s, s.list.length ? `<p>${s.list.map(esc).join(", ")}</p>` : secBody(s))).join("")}</div>`;
    case "pastel":
      return `${open()}<main><div class="ini">${esc(initials(cv))}</div>${nm}${head(cv)}${main.map((s) => sec(s)).join("")}</main><aside><section><h4>Contact</h4>${cv.contact.map((c) => `<div>${esc(c)}</div>`).join("")}</section>${side.map((s) => sec(s)).join("")}</aside></div>`;
    case "timeline":
      return `${open()}<header>${nm}${head(cv)}<div class="ct">${ct(cv, " · ")}</div></header><div class="cols"><main>${main.map((s) => sec(s)).join("")}</main><aside>${side.map((s) => sec(s)).join("")}</aside></div></div>`;
    case "headline":
      return `${open()}<header>${nm}${head(cv)}<div class="ct">${ct(cv, "  ·  ")}</div></header><div class="cols"><main>${main.map((s) => sec(s)).join("")}</main><aside>${side.map((s) => sec(s)).join("")}</aside></div></div>`;
    case "executive":
      return `${open()}<header>${nm}${head(cv)}<div class="ct">${ct(cv, "  ◆  ")}</div></header>${cv.secs.map((s) => sec(s, s.list.length ? `<p class="lst">${s.list.map(esc).join("  ·  ")}</p>` : secBody(s))).join("")}</div>`;
    case "compact":
      return `${open()}<header><div>${nm}${head(cv)}</div><div class="ct">${cv.contact.map((c) => `<div>${esc(c)}</div>`).join("")}</div></header><div class="cols"><main>${main.map((s) => sec(s)).join("")}</main><aside>${side.map((s) => sec(s)).join("")}</aside></div></div>`;
    case "developer":
      return `${open()}<header><div class="dots"><i></i><i></i><i></i></div><div class="cmd">$ whoami</div>${nm}${head(cv)}<div class="ct">${cv.contact.map((c) => `<span>${esc(c)}</span>`).join("")}</div></header><div class="cols"><main>${main.map((s) => sec(s, list(s), esc(s.title.toLowerCase().replace(/\s+/g, "_")))).join("")}</main><aside>${side.map((s) => sec(s, list(s), esc(s.title.toLowerCase().replace(/\s+/g, "_")))).join("")}</aside></div></div>`;
    case "gradient":
      return `${open()}<header><div class="ini">${esc(initials(cv))}</div><div>${nm}${head(cv)}<div class="ct">${ct(cv, " · ")}</div></div></header><div class="cols"><main>${main.map((s) => sec(s)).join("")}</main><aside>${side.map((s) => sec(s)).join("")}</aside></div></div>`;
    case "bento":
      return `${open()}<header class="bc">${nm}${head(cv)}<div class="ct">${ct(cv, " · ")}</div></header>${main.map((s) => `<div class="bc">${sec(s)}</div>`).join("")}<div class="minis">${side.map((s) => `<div class="bc">${sec(s)}</div>`).join("")}</div></div>`;
    case "brutal":
      return `${open()}<header><div class="nm"><span>${esc(cv.name)}</span></div>${head(cv)}<div class="ct">${ct(cv, " / ")}</div></header><div class="cols"><main>${main.map((s) => sec(s)).join("")}</main><aside>${side.map((s) => sec(s)).join("")}</aside></div></div>`;
    case "corporate":
      return `${open()}<header><div>${nm}${head(cv)}</div><div class="ct">${cv.contact.map((c) => `<div>${esc(c)}</div>`).join("")}</div></header>${cv.secs.map((s) => sec(s, s.list.length ? list(s, "grid") : secBody(s))).join("")}</div>`;
    case "nordic":
      return `${open()}<aside>${nm}${head(cv)}<section><h4>Contact</h4>${cv.contact.map((c) => `<div>${esc(c)}</div>`).join("")}</section>${side.map((s) => sec(s)).join("")}</aside><main>${main.map((s) => sec(s)).join("")}</main></div>`;
  }
}
