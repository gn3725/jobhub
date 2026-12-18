// Unsubscribe: from the button on /alerts/unsubscribe, or one-click from a mail app (List-Unsubscribe-Post).
import { validToken } from "@/lib/alerts";
import { removeAlert } from "@/lib/alertsdb";
import { abs } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (validToken(token)) await removeAlert(token).catch(() => false);
  // The page's own form sends from=page and wants the done page; mail apps only need a 200.
  const body = await req.text().catch(() => "");
  if (/(^|&)from=page(&|$)/.test(body)) return Response.redirect(abs("/alerts/unsubscribe?done=1"), 303);
  return new Response("Unsubscribed", { status: 200, headers: { "Cache-Control": "no-store" } });
}
