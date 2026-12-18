import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { validToken } from "@/lib/alerts";
import { getAlert } from "@/lib/alertsdb";
import { feedPhrase } from "@/lib/rss";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unsubscribe from job alert", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string; done?: string }> };

export default async function UnsubscribePage({ searchParams }: Props) {
  const { token, done } = await searchParams;
  const alert = !done && validToken(token) ? await getAlert(token).catch(() => undefined) : undefined;
  if (!alert) {
    return (
      <LegalPage title="Unsubscribed" intro="You won't get this job alert any more, and your email address has been deleted from it." path="/alerts/unsubscribe">
        <p>Changed your mind? Sign up again from any job list, for example <Link href="/remote-jobs">remote jobs</Link>.</p>
      </LegalPage>
    );
  }
  return (
    <LegalPage title="Unsubscribe" intro={`Stop the weekly email for ${feedPhrase(alert.filters)}?`} path="/alerts/unsubscribe">
      <form method="post" action={`/api/alerts/unsubscribe?token=${encodeURIComponent(alert.token)}`}>
        <input type="hidden" name="from" value="page" />
        <button className="btn" type="submit">Unsubscribe</button>
      </form>
    </LegalPage>
  );
}
