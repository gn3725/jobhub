// Contact form endpoint: checks the message, then emails it to the site owner through Resend (free plan).
// The owner's address lives only in the CONTACT_TO_EMAIL environment variable, never in page source.
import { checkContact, rateLimiter } from "@/lib/contact";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";

const allow = rateLimiter(3, 10 * 60 * 1000);
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) return json({ ok: false, error: "The contact form isn't switched on yet. Please try again later." }, 503);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Something went wrong. Please try again." }, 400);
  }

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  if (!allow(ip)) return json({ ok: false, error: "You've sent a few messages already. Please try again in 10 minutes." }, 429);

  const c = checkContact({ ...body, t: Number(body.t) });
  if (!c.ok) {
    // Pretend bot submissions worked so they don't learn to dodge the checks.
    if (c.spam && body.website) return json({ ok: true });
    return json({ ok: false, error: c.error }, 400);
  }

  const ua = req.headers.get("user-agent") || "unknown";
  const country = req.headers.get("x-vercel-ip-country") || "";
  const text = [
    `New message from the ${BRAND.name} contact form`,
    "",
    `Name:  ${c.name}`,
    `Email: ${c.email}`,
    `Topic: ${c.topic}`,
    "",
    c.message,
    "",
    "--",
    `Reply to this email to answer ${c.name} directly.`,
    `Sent ${new Date().toISOString()} · IP ${ip}${country ? ` (${country})` : ""} · ${ua}`,
  ].join("\n");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      // Resend's shared sender works on the free plan without a domain. Set CONTACT_FROM_EMAIL once you verify your own domain.
      from: process.env.CONTACT_FROM_EMAIL || `${BRAND.name} contact form <onboarding@resend.dev>`,
      to: to.split(",").map((s) => s.trim()).filter(Boolean),
      reply_to: c.email,
      subject: `[${BRAND.name}] ${c.topic}: ${c.name}`.slice(0, 180),
      text,
    }),
  }).catch(() => null);

  if (!res || !res.ok) {
    console.error("contact: email send failed", res?.status, res ? await res.text().catch(() => "") : "network");
    return json({ ok: false, error: "We couldn't send your message just now. Please try again in a few minutes." }, 502);
  }
  return json({ ok: true });
}
