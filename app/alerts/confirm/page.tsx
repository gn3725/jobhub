import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { validToken } from "@/lib/alerts";
import { getAlert } from "@/lib/alertsdb";
import { feedBoard, feedPhrase } from "@/lib/rss";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Confirm your job alert", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string; done?: string; error?: string }> };

// A button, not an automatic confirm: mail scanners open links, but don't press buttons.
export default async function ConfirmAlertPage({ searchParams }: Props) {
  const { token, done, error } = await searchParams;
  const alert = validToken(token) ? await getAlert(token).catch(() => undefined) : undefined;
  if (error || !alert) {
    return (
      <LegalPage title="Link not valid" intro="This confirm link has expired or was already used to unsubscribe." path="/alerts/confirm">
        <p>Sign up again from any job list, for example <Link href="/remote-jobs">remote jobs</Link>.</p>
      </LegalPage>
    );
  }
  const what = feedPhrase(alert.filters);
  if (done || alert.confirmed_at) {
    return (
      <LegalPage title="You're subscribed" intro={`You'll get new ${what} by email once a week.`} path="/alerts/confirm">
        <p><a href={feedBoard(alert.filters)}>See today&apos;s {what}</a>. Every email has a link to unsubscribe.</p>
      </LegalPage>
    );
  }
  return (
    <LegalPage title="Confirm your job alert" intro={`Get new ${what} by email once a week.`} path="/alerts/confirm">
      <form method="post" action={`/api/alerts/confirm?token=${encodeURIComponent(alert.token)}`}>
        <button className="btn" type="submit">Yes, send me these jobs</button>
      </form>
    </LegalPage>
  );
}
