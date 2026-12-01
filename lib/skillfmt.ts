export const monthName = (m: string | null | undefined) => (m ? new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" }) : "");
export const pct = (n: number) => (n > 0 && n < 0.1 ? "<0.1%" : (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + "%");
export const growthLabel = (g: number | null) => (g === null ? "" : g > 0 ? `+${g}%` : `${g}%`);
export const usd = (n: number) => "US$" + Math.round(n / 1000) + "k";
