// Sign up for a weekly job alert: stores the address and search unconfirmed and emails a confirm link.
import { alertsOn, checkAlert, confirmMail, sendMail } from "@/lib/alerts";
import { addAlert } from "@/lib/alertsdb";
import { rateLimiter } from "@/lib/contact";

export const dynamic = "force-dynamic";

const allow = rateLimiter(5, 10 * 60 * 1000);
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!alertsOn()) return json({ ok: false, error: "Job alerts aren't switched on yet. Please try again later." }, 503);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Something went wrong. Please try again." }, 400);
  }
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  if (!allow(ip)) return json({ ok: false, error: "Too many sign-ups from here. Please try again in 10 minutes." }, 429);

  const c = checkAlert({ ...body, t: Number(body.t) });
  if (!c.ok) {
    if (c.spam && body.website) return json({ ok: true, message: "Check your inbox to confirm." });
    return json({ ok: false, error: c.error }, 400);
  }
  try {
    const r = await addAlert(c.email, c.filters);
    if (r.status === "full") return json({ ok: false, error: "This address already has 5 alerts. Unsubscribe from one first (link at the bottom of each alert)." }, 400);
    if (r.status === "exists") return json({ ok: true, message: "You already get this alert every week." });
    const sent = await sendMail(c.email, confirmMail(r.token, c.filters));
    if (!sent) return json({ ok: false, error: "We couldn't send the confirm email. Please check the address and try again." }, 502);
    return json({ ok: true, message: "Almost done: check your inbox and click the link to confirm." });
  } catch (e) {
    console.error("Alert sign-up failed:", e instanceof Error ? e.message : e);
    return json({ ok: false, error: "Something went wrong. Please try again later." }, 500);
  }
}
