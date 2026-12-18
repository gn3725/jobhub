/**
 * Send the weekly job alert emails that are due.
 *
 *   npm run alerts
 *
 * Runs every morning from .github/workflows/alerts.yml. Each confirmed alert gets one email a week with the jobs posted
 * since its last email. At most ALERTS_DAILY_LIMIT emails go out a day (Resend's free plan allows 100), oldest first,
 * so with many subscribers the sends spread over the week. Alerts with no new jobs are skipped quietly until next week.
 */
import { alertsOn, ALERT_EVERY_DAYS, DEFAULT_DAILY_LIMIT, digestMail, sendMail } from "../lib/alerts";
import { dropStale, dueAlerts, markSent } from "../lib/alertsdb";
import { feedSearch } from "../lib/rss";
import { hasDb } from "../lib/db";
import { searchJobs } from "../lib/store";

async function main() {
  if (!alertsOn() || !hasDb()) {
    console.log("Job alerts are off (set RESEND_API_KEY, ALERTS_FROM_EMAIL and DATABASE_URL to send them).");
    return;
  }
  const limit = Math.max(1, Number(process.env.ALERTS_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT);
  await dropStale();
  const due = await dueAlerts(limit * 3);
  let sent = 0, empty = 0, failed = 0;
  for (const a of due) {
    if (sent >= limit) break;
    const since = a.last_sent_at ? new Date(a.last_sent_at).getTime() : Date.now() - ALERT_EVERY_DAYS * 86400_000;
    const { jobs } = await searchJobs({ ...feedSearch(a.filters), limit: 100 });
    const fresh = jobs.filter((j) => !j.expiredAt && Date.parse(j.postedAt) > since);
    if (!fresh.length) {
      // Nothing new: try again next week, without an email.
      await markSent(a.token);
      empty++;
      continue;
    }
    if (await sendMail(a.email, digestMail(a.token, a.filters, fresh, fresh.length))) {
      await markSent(a.token);
      sent++;
    } else failed++;
    // Resend's free plan allows 2 requests a second.
    await new Promise((r) => setTimeout(r, 600));
  }
  console.log(`Job alerts: ${sent} sent, ${empty} with no new jobs, ${failed} failed, ${Math.max(0, due.length - sent - empty - failed)} left for tomorrow.`);
}

main()
  .catch((e) => {
    console.error("Job alerts failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  // The database pool would keep the process alive; the work is done.
  .finally(() => setTimeout(() => process.exit(), 100));
