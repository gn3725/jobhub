import { ADSENSE_CLIENT } from "@/lib/site";

// Authorises Google to sell ads on this site. Filled from NEXT_PUBLIC_ADSENSE_CLIENT; extra lines can go in ADS_TXT_EXTRA.
export function GET() {
  const lines = [ADSENSE_CLIENT ? `google.com, ${ADSENSE_CLIENT.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0` : "", ...(process.env.ADS_TXT_EXTRA || "").split(/\\n|\n/)]
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return new Response("# No ad sellers configured yet.\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
