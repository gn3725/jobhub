// The confirm button: marks the alert confirmed, then shows the done page.
import { validToken } from "@/lib/alerts";
import { confirmAlert } from "@/lib/alertsdb";
import { abs } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const ok = validToken(token) && !!(await confirmAlert(token).catch(() => undefined));
  return Response.redirect(abs(`/alerts/confirm?${ok ? `token=${token}&done=1` : "error=1"}`), 303);
}
