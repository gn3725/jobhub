// Runs once when the website starts. Loads the site totals and landing-page counts right away, so the first visitors
// (often Googlebot) after a deploy or restart don't each wait for those slow counts.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  // Vercel starts copies of the site many times a day: each loads only what its visitors ask for.
  if (process.env.VERCEL) return;
  const { hasDb } = await import("./lib/db");
  if (!hasDb()) return;
  const { getOverview, sitemapJobCount } = await import("./lib/store");
  const { landingIndex } = await import("./lib/landing");
  const { roleCounts } = await import("./lib/browse");
  const t = Date.now();
  Promise.allSettled([getOverview().then(() => roleCounts()), landingIndex(), sitemapJobCount(true)]).then((r) =>
    console.log(`Warm-up done in ${Math.round((Date.now() - t) / 1000)} s${r.some((x) => x.status === "rejected") ? " (some counts failed; they load on first visit)" : ""}`),
  );
}
