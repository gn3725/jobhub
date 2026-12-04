// Which country a visitor is in, so the home page can show their country's jobs first.
// Free and private: a country header from the CDN in front of the site (CloudFront, Cloudflare, Vercel) when there is
// one, else the time zone the visitor's browser reports. No IP lookup service, nothing stored on the server.
import { countryFromCode } from "./places";

/** Country headers set by common CDNs and proxies, best first. */
const HEADERS = ["cloudfront-viewer-country", "cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"];

/** The visitor's country from a CDN header, or undefined (no CDN, unknown code, Tor "T1", unknown "XX"). */
export function countryFromHeaders(h: Headers): string | undefined {
  for (const name of HEADERS) {
    const v = h.get(name);
    if (v && /^[A-Za-z]{2}$/.test(v.trim())) {
      const c = countryFromCode(v);
      if (c) return c;
    }
  }
  return undefined;
}

/** IANA time zone → country, for the countries the site has jobs in. Zones not listed here give no guess. */
const ZONES: Record<string, string> = {
  "Asia/Kolkata": "India", "Asia/Calcutta": "India",
  "Europe/London": "United Kingdom", "Europe/Belfast": "United Kingdom", "Europe/Dublin": "Ireland",
  "Europe/Berlin": "Germany", "Europe/Paris": "France", "Europe/Amsterdam": "Netherlands", "Europe/Madrid": "Spain", "Atlantic/Canary": "Spain",
  "Europe/Rome": "Italy", "Europe/Warsaw": "Poland", "Europe/Lisbon": "Portugal", "Atlantic/Azores": "Portugal", "Europe/Zurich": "Switzerland",
  "Europe/Vienna": "Austria", "Europe/Brussels": "Belgium", "Europe/Stockholm": "Sweden", "Europe/Copenhagen": "Denmark", "Europe/Oslo": "Norway",
  "Europe/Helsinki": "Finland", "Europe/Prague": "Czechia", "Europe/Bucharest": "Romania", "Europe/Budapest": "Hungary", "Europe/Athens": "Greece",
  "Europe/Sofia": "Bulgaria", "Europe/Belgrade": "Serbia", "Europe/Zagreb": "Croatia", "Europe/Kiev": "Ukraine", "Europe/Kyiv": "Ukraine",
  "Europe/Tallinn": "Estonia", "Europe/Riga": "Latvia", "Europe/Vilnius": "Lithuania", "Europe/Bratislava": "Slovakia", "Europe/Ljubljana": "Slovenia",
  "Europe/Luxembourg": "Luxembourg", "Asia/Nicosia": "Cyprus", "Europe/Nicosia": "Cyprus", "Europe/Malta": "Malta", "Atlantic/Reykjavik": "Iceland",
  "Europe/Istanbul": "Turkey", "Asia/Istanbul": "Turkey",
  "America/Toronto": "Canada", "America/Vancouver": "Canada", "America/Edmonton": "Canada", "America/Winnipeg": "Canada", "America/Halifax": "Canada",
  "America/St_Johns": "Canada", "America/Regina": "Canada", "America/Montreal": "Canada", "America/Moncton": "Canada", "America/Whitehorse": "Canada",
  "America/Mexico_City": "Mexico", "America/Monterrey": "Mexico", "America/Tijuana": "Mexico", "America/Cancun": "Mexico", "America/Merida": "Mexico",
  "America/Chihuahua": "Mexico", "America/Hermosillo": "Mexico", "America/Mazatlan": "Mexico",
  "America/Sao_Paulo": "Brazil", "America/Fortaleza": "Brazil", "America/Recife": "Brazil", "America/Manaus": "Brazil", "America/Bahia": "Brazil", "America/Belem": "Brazil",
  "America/Santiago": "Chile", "America/Bogota": "Colombia", "America/Lima": "Peru", "America/Montevideo": "Uruguay", "America/Costa_Rica": "Costa Rica",
  "America/Guayaquil": "Ecuador", "America/Guatemala": "Guatemala", "America/Panama": "Panama", "America/La_Paz": "Bolivia", "America/Caracas": "Venezuela",
  "America/Asuncion": "Paraguay", "America/Santo_Domingo": "Dominican Republic", "America/Puerto_Rico": "Puerto Rico",
  "Pacific/Auckland": "New Zealand", "Asia/Singapore": "Singapore", "Asia/Tokyo": "Japan", "Asia/Shanghai": "China", "Asia/Hong_Kong": "Hong Kong",
  "Asia/Taipei": "Taiwan", "Asia/Seoul": "South Korea", "Asia/Manila": "Philippines", "Asia/Kuala_Lumpur": "Malaysia", "Asia/Jakarta": "Indonesia",
  "Asia/Makassar": "Indonesia", "Asia/Bangkok": "Thailand", "Asia/Ho_Chi_Minh": "Vietnam", "Asia/Saigon": "Vietnam", "Asia/Dubai": "UAE",
  "Asia/Riyadh": "Saudi Arabia", "Asia/Qatar": "Qatar", "Asia/Kuwait": "Kuwait", "Asia/Bahrain": "Bahrain", "Asia/Muscat": "Oman",
  "Asia/Jerusalem": "Israel", "Asia/Tel_Aviv": "Israel", "Africa/Cairo": "Egypt", "Africa/Casablanca": "Morocco", "Africa/Johannesburg": "South Africa",
  "Africa/Lagos": "Nigeria", "Africa/Nairobi": "Kenya", "Africa/Accra": "Ghana", "Africa/Tunis": "Tunisia", "Africa/Algiers": "Algeria",
  "Africa/Addis_Ababa": "Ethiopia", "Africa/Kampala": "Uganda", "Africa/Dar_es_Salaam": "Tanzania", "Africa/Kigali": "Rwanda", "Indian/Mauritius": "Mauritius",
  "Asia/Colombo": "Sri Lanka", "Asia/Karachi": "Pakistan", "Asia/Dhaka": "Bangladesh", "Asia/Kathmandu": "Nepal", "Asia/Katmandu": "Nepal",
  "Asia/Yerevan": "Armenia", "Asia/Amman": "Jordan", "Asia/Beirut": "Lebanon", "Asia/Phnom_Penh": "Cambodia", "Asia/Almaty": "Kazakhstan",
  "Pacific/Honolulu": "United States",
};
const US_ZONES = /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Adak|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+|Menominee|Nome|Sitka|Yakutat|Metlakatla)$/;

/** The visitor's country from their browser's time zone ("Asia/Kolkata" → "India"), or undefined. */
export function countryFromTimeZone(tz: string | null | undefined): string | undefined {
  if (!tz) return undefined;
  if (ZONES[tz]) return ZONES[tz];
  if (US_ZONES.test(tz)) return "United States";
  if (tz.startsWith("Australia/")) return "Australia";
  if (tz.startsWith("America/Argentina/") || tz === "America/Buenos_Aires") return "Argentina";
  return undefined;
}

/** A country needs at least this many open jobs before the home page opens on it. */
export const LOCAL_MIN_JOBS = 30;

/** Search engines and other robots always get the worldwide home page. */
export const isBot = (ua: string) => /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|embedly|whatsapp/i.test(ua);
