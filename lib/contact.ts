// Contact form: shared limits and checks (used by the form and by /api/contact).

export const TOPICS = ["General question", "Report a job or ask for removal", "Advertising or partnership", "Privacy request", "Bug or feedback", "Other"] as const;
export type Topic = (typeof TOPICS)[number];

export const LIMITS = { name: 100, email: 200, message: 5000, minMessage: 10 };
/** A real person takes at least this long to fill in the form; bots post instantly. */
export const MIN_FILL_MS = 3000;

export type ContactInput = { name: string; email: string; topic: string; message: string; website?: string; t?: number };
export type Checked = { ok: true; name: string; email: string; topic: Topic; message: string } | { ok: false; error: string; spam?: boolean };

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();

export function checkContact(raw: Partial<ContactInput>, now = Date.now()): Checked {
  // Honeypot: the "website" field is hidden from people, so anything in it came from a bot.
  if (raw.website) return { ok: false, error: "Message blocked.", spam: true };
  if (typeof raw.t !== "number" || now - raw.t < MIN_FILL_MS) return { ok: false, error: "That was quick. Please wait a moment and send again.", spam: true };
  const name = oneLine(String(raw.name ?? "")).slice(0, LIMITS.name);
  const email = String(raw.email ?? "").trim();
  const message = String(raw.message ?? "").replace(/\r\n/g, "\n").trim();
  const topic = (TOPICS as readonly string[]).includes(String(raw.topic)) ? (raw.topic as Topic) : "General question";
  if (!name) return { ok: false, error: "Please enter your name." };
  if (email.length > LIMITS.email || !EMAIL.test(email)) return { ok: false, error: "Please enter a valid email address so we can reply." };
  if (message.length < LIMITS.minMessage) return { ok: false, error: "Please write a little more in your message." };
  if (message.length > LIMITS.message) return { ok: false, error: `Please keep your message under ${LIMITS.message.toLocaleString("en")} characters.` };
  // Link-stuffed messages are almost always spam.
  if ((message.match(/https?:\/\//gi) ?? []).length > 5) return { ok: false, error: "Please include fewer links.", spam: true };
  return { ok: true, name, email, topic, message };
}

/** Simple per-visitor limit: at most `max` messages per `windowMs` from one IP (per server instance). */
export function rateLimiter(max = 3, windowMs = 10 * 60 * 1000) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()) => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) hits.delete(hits.keys().next().value as string);
    return true;
  };
}
