// Key points from a job description: what you'll do, what they want, nice to have, benefits, plus pay when the text names it.
// We keep short bullet lists, not the whole description; the full posting is always one click away.
import type { Job, JobSection, SectionKind } from "./types";
import { decodeEntities } from "./normalize";

const KINDS: [SectionKind, RegExp][] = [
  ["Nice to have", /nice.to.have|bonus|preferred|plus\b|extra credit|would be great|wünschenswert/i],
  ["Benefits", /benefit|perks|what we offer|we offer|why (join|work)|what('s| is) in it|compensation|rewards|wir bieten|bieten wir|unser angebot|(ihre|deine) vorteile|das gibt.?s|darauf (können|kannst)|what you('ll)? get/i],
  ["Responsibilities", /responsib|what you('ll| will)? (do|be doing|work on)|the role|your role|role overview|duties|day.to.day|in this role|your (mission|impact)|tasks|aufgaben|tätigkeit|(ihre|deine) rolle|(das|was) (bewirk|beweg)|bei uns (bewirk|beweg|erwartet)|das erwartet|key (accountabilities|activities)|what you'?ll own|job description|outcomes/i],
  ["Requirements", /requirement|qualifications?|what you('ll| will)? (need|bring)|you (have|bring|are)|must.have|about you|who you are|ideal candidate|skills|experience|profil|qualifikation|anforderung|voraussetzung|mitbring|bring(en|st) (sie|du|ihr) mit|das bringst du|uns überzeugt|looking for|we('re| are) looking|what we('re| are) looking/i],
];
const ORDER: SectionKind[] = ["Responsibilities", "Requirements", "Nice to have", "Benefits"];
const MAX_ITEMS = 10;
const MAX_ITEM = 240;
const BULLET = /^([•\-*·▪●◦–]|\d{1,2}[.)])\s+/;

function kindOf(heading: string): SectionKind | null {
  for (const [k, re] of KINDS) if (re.test(heading)) return k;
  return null;
}

/** Contact details of a recruiter don't belong in key points. */
const CONTACT = /\S@\S|https?:|www\.|(\+|\b0)\d[\d\s/()-]{6,}/;

/** Lines that end the useful part of a posting: how to apply, whom to contact, legal and company text. */
const CLOSING = /\?$|^(kontakt|contact|recruiting|ansprechpartner)|bewerben sie|bewirb dich|bewerbung|apply (now|today)|klingt (das )?nach|equal opportunit|e-verify|diversity|fraud/i;

/** Headings clear enough to recognise in the middle of a text that lost its line breaks. */
const INLINE_HEAD = new RegExp(
  "(?<=[\\s.:!?])(" +
    [
      "(?:Key |Main |Essential |Primary |Your |Job )?(?:Responsibilities|Duties)(?: (?:and|&) (?:Responsibilities|Duties|Accountabilities))?",
      "What [Yy]ou(?:['’]ll| [Ww]ill) (?:[Dd]o|[Bb]ring|[Nn]eed)", "What [Ww]e(?:['’]re| [Aa]re) [Ll]ooking [Ff]or", "What [Ww]e [Oo]ffer",
      "(?:Required |Minimum |Basic |Preferred |Key )?(?:Skills|Qualifications|Requirements)(?: (?:and|&) (?:Skills|Qualifications|Requirements|Experience|Abilities))?(?=:| [A-Z•·-])",
      "Benefits(?: Summary)?(?=:)", "Benefits Summary",
      "(?:Ihre|Deine|Das) (?:Aufgaben(?:gebiet)?|Tätigkeiten|Rolle)", "Aufgaben(?=:? [A-ZÄÖÜ])",
      "(?:Ihr|Dein|Das) (?:Anforderungsprofil|Profil)", "(?:Ihre|Deine) Qualifikation(?:en)?", "Profil(?=:? [A-ZÄÖÜ])", "Was (?:Sie|[Dd]u) mitbring(?:en|st)",
      "Wir bieten(?: (?:Ihnen|Dir|dir))?", "Das bieten wir(?: (?:Ihnen|Dir|dir))?", "(?:Unser|Das) Angebot", "(?:Ihre|Deine) (?:Vorteile|Benefits)",
    ].join("|") +
    ")\\s*:?\\s+",
  "g",
);

const clip = (s: string, n = MAX_ITEM) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…");

/** Turn description HTML (or plain text) into lines, marking headings with "## " and list items with "• ". */
function toLines(raw: string): string[] {
  let s = decodeEntities(decodeEntities(raw)).replace(/\\([*_+-])/g, "$1");
  if (/<[a-z][^>]*>/i.test(s)) {
    s = s
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<(p|div)[^>]*>\s*<(strong|b)[^>]*>([^<]{2,90})<\/\2>\s*:?\s*<\/\1>/gi, "\n## $3\n")
      .replace(/<h\d[^>]*>/gi, "\n## ")
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
  }
  // Some sites publish plain text on one line, with two spaces where each paragraph or list item ended.
  if (!s.trim().includes("\n") && s.length > 600) s = s.replace(/\s{2,}/g, "\n");
  return s
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && l !== "##" && l !== "•");
}

const size = (d: JobSection[]) => d.reduce((n, s) => n + s.items.reduce((a, i) => a + i.length, 0), 0);

export function extractDetails(raw: string | undefined | null): JobSection[] {
  if (!raw) return [];
  const lines = toLines(raw);
  const found = sections(lines);
  const text = lines.join(" ");
  // Little found in a long text: its line breaks may be lost, so look for clear headings inside it and split by sentence.
  if (size(found) >= 200 || text.length < 600) return found;
  const flat = sections(
    text
      .replace(/## |• /g, "")
      .replace(INLINE_HEAD, "\n## $1\n• ")
      .replace(/(?<=[a-zäöüß)\d][.!?;])\s+(?=[A-ZÄÖÜ])|\s[·•]\s/g, "\n• ")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && l !== "•"),
    true,
  );
  return size(flat) > size(found) ? flat : found;
}

function sections(lines: string[], flat = false): JobSection[] {
  const found = new Map<SectionKind, string[]>();
  let cur: SectionKind | null = null;
  let paras: string[] = [];
  let bullets = 0;
  const flush = () => {
    if (cur && !bullets && paras.length) {
      // Several short lines are a list that lost its bullets. Longer paragraphs: keep the first few.
      const isList = paras.length >= 3 && paras.every((p) => p.length <= MAX_ITEM);
      const items = isList ? paras : paras.filter((p) => p.length > 20).slice(0, 3).map((p) => clip(p, 300));
      found.set(cur, [...new Set([...(found.get(cur) ?? []), ...items])]);
    }
    paras = [];
    bullets = 0;
  };
  for (const line of lines) {
    const marked = line.startsWith("## ");
    const text = marked ? line.slice(3).trim() : line;
    const isBullet = !marked && BULLET.test(text);
    const looksHeading = marked || (!isBullet && text.length <= 80 && (/:$/.test(text) || (text.length <= 50 && !/[.!?,;]$/.test(text) && kindOf(text) !== null)));
    if (looksHeading && text.length <= 90) {
      flush();
      cur = kindOf(text);
      continue;
    }
    if (!cur) continue;
    if ((flat || !(isBullet || line.startsWith("• "))) && CLOSING.test(text)) {
      flush();
      cur = null;
      continue;
    }
    if (CONTACT.test(text)) continue;
    if (isBullet || line.startsWith("• ")) {
      const item = clip(text.replace(BULLET, "").trim());
      if (item.length < 3) continue;
      const list = found.get(cur) ?? [];
      if (!list.includes(item)) list.push(item);
      found.set(cur, list);
      bullets++;
    } else if (text.length >= 3) paras.push(text);
  }
  flush();
  return ORDER.filter((k) => found.get(k)?.length).map((k) => ({ kind: k, items: found.get(k)!.slice(0, MAX_ITEMS) }));
}

const CUR = String.raw`(?:[$€£₹]|USD|EUR|GBP|INR|AED|CAD|AUD|SGD|CHF|Rs\.?)`;
const NUM = String.raw`\d{1,3}(?:[,.\s]\d{3})*(?:\.\d+)?\s?[kK]?`;
const PAY_RE = new RegExp(String.raw`${CUR}\s?${NUM}\s?(?:${CUR}\s?)?(?:-|–|—|to)\s?${CUR}?\s?${NUM}(?:\s?${CUR})?(?:\s?(?:per|\/|a)\s?(?:year|yr|annum|hour|hr|month|mo))?(?:\s?(?:LPA|lakhs?))?`, "i");

/** A salary range written in the text, like "$120,000 – $150,000 USD" or "₹10 - 15 LPA". */
export function findPay(text: string): string | null {
  const m = text.match(PAY_RE);
  if (!m) return null;
  const digits = m[0].replace(/[^\d]/g, "");
  return digits.length >= 4 || /k|lpa|lakh/i.test(m[0]) ? m[0].replace(/\s+/g, " ").trim() : null;
}

/** Add key points (and pay, when the source didn't give it) to a mapped job. */
export function withDetails(job: Job, raw: string | undefined | null): Job {
  const details = extractDetails(raw);
  const pay = job.pay ?? (raw ? findPay(decodeEntities(decodeEntities(raw)).replace(/<[^>]+>/g, " ")) : null);
  return { ...job, pay, ...(details.length ? { details } : {}) };
}
