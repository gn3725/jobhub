// Tidy country names so the location filter doesn't show "IN", "Nederland" or "USA" next to the full name.
const CODES: Record<string, string> = {
  IN: "India", US: "United States", USA: "United States", GB: "United Kingdom", UK: "United Kingdom", DE: "Germany", FR: "France", NL: "Netherlands",
  ES: "Spain", IT: "Italy", IE: "Ireland", PL: "Poland", PT: "Portugal", CH: "Switzerland", AT: "Austria", BE: "Belgium", SE: "Sweden", DK: "Denmark",
  NO: "Norway", FI: "Finland", CZ: "Czechia", RO: "Romania", HU: "Hungary", CA: "Canada", MX: "Mexico", BR: "Brazil", AR: "Argentina", CL: "Chile",
  CO: "Colombia", AU: "Australia", NZ: "New Zealand", SG: "Singapore", JP: "Japan", CN: "China", HK: "Hong Kong", KR: "South Korea", PH: "Philippines",
  MY: "Malaysia", ID: "Indonesia", TH: "Thailand", VN: "Vietnam", AE: "UAE", SA: "Saudi Arabia", IL: "Israel", ZA: "South Africa", NG: "Nigeria",
  KE: "Kenya", EG: "Egypt", TR: "Turkey", LK: "Sri Lanka", PK: "Pakistan", BD: "Bangladesh",
};
const ALIASES: Record<string, string> = {
  nederland: "Netherlands", "the netherlands": "Netherlands", deutschland: "Germany", österreich: "Austria", schweiz: "Switzerland", españa: "Spain",
  "united states of america": "United States", "united arab emirates": "UAE", england: "United Kingdom", scotland: "United Kingdom", "great britain": "United Kingdom",
  bharat: "India", "republic of india": "India",
};
// US state codes that sources put in the country slot ("New York, NY").
const US_STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));

/** `stateContext`: true when the value came from the end of a "City, XX" string, where XX is more likely a US state. */
export function tidyCountry(raw: string, stateContext = false): string {
  const v = raw.trim();
  if (!v) return v;
  if (stateContext && /^[A-Z]{2}$/.test(v) && US_STATES.has(v) && !["IN", "DE", "CA", "GA", "ID", "AR", "CO", "IL", "MA", "PA", "SC", "AL", "ME", "MT", "NE", "OR"].includes(v)) return "United States";
  const up = v.toUpperCase();
  if (CODES[up] && v.length <= 3) return CODES[up];
  return ALIASES[v.toLowerCase()] ?? v;
}

// Big cities, Indian states and UAE emirates that often appear without a country.
const PLACE_COUNTRY: Record<string, string> = Object.fromEntries(
  [
    ["UAE", "dubai abu dhabi sharjah ajman ras al khaimah fujairah al ain jebel ali"],
    ["India", "bengaluru bangalore mumbai bombay delhi new delhi ncr gurgaon gurugram noida hyderabad pune chennai kolkata ahmedabad jaipur kochi cochin coimbatore chandigarh indore thiruvananthapuram trivandrum mysuru mysore vadodara nagpur lucknow bhubaneswar visakhapatnam karnataka maharashtra telangana tamil nadu haryana uttar pradesh west bengal gujarat kerala rajasthan andhra pradesh odisha punjab madhya pradesh"],
    ["Saudi Arabia", "riyadh jeddah dammam khobar neom"],
    ["Qatar", "doha"],
    ["Singapore", "singapore"],
  ].flatMap(([country, places]) => expand(places).map((p) => [p, country])),
);
function expand(list: string): string[] {
  // Multi-word names are listed with single spaces; match known multi-word ones first.
  const multi = ["abu dhabi", "ras al khaimah", "al ain", "jebel ali", "new delhi", "tamil nadu", "uttar pradesh", "west bengal", "andhra pradesh", "madhya pradesh"];
  let rest = ` ${list} `;
  const out: string[] = [];
  for (const m of multi) if (rest.includes(` ${m} `)) { out.push(m); rest = rest.replace(` ${m} `, " "); }
  return [...out, ...rest.trim().split(/\s+/).filter(Boolean)];
}

/** Country for a well-known city, state or emirate name, or "" if unknown. */
export function placeCountry(name: string): string {
  return PLACE_COUNTRY[name.trim().toLowerCase()] ?? "";
}
