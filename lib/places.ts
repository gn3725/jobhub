// Turn messy location text from job sources ("Austin, TX", "NY • United States", "Canada: Select locations",
// "Bengaluru, Karnataka", "US Only") into a clean country, an optional state/province/emirate, and a city.
// The location filter shows countries first, then the states and cities inside the chosen country.
import type { WorkMode } from "./types";

export interface Place {
  city: string;
  region?: string;
  country: string;
}

const lc = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/* Countries: canonical name ← names, aliases and ISO codes. */
const COUNTRY_LIST: [string, string[]][] = [
  ["United States", ["us", "usa", "u.s.", "u.s.a.", "u.s", "united states of america", "america", "united states"]],
  ["United Kingdom", ["uk", "u.k.", "gb", "great britain", "britain", "england", "scotland", "wales", "northern ireland", "united kingdom"]],
  ["India", ["in", "bharat", "republic of india"]],
  ["Germany", ["de", "deutschland"]],
  ["France", ["fr"]],
  ["Netherlands", ["nl", "nederland", "the netherlands", "holland"]],
  ["Spain", ["es", "espana"]],
  ["Italy", ["it", "italia"]],
  ["Ireland", ["ie", "republic of ireland", "eire"]],
  ["Poland", ["pl", "polska"]],
  ["Portugal", ["pt"]],
  ["Switzerland", ["ch", "schweiz", "suisse"]],
  ["Austria", ["at", "osterreich"]],
  ["Belgium", ["be", "belgie", "belgique"]],
  ["Sweden", ["se", "sverige"]],
  ["Denmark", ["dk", "danmark"]],
  ["Norway", ["no", "norge"]],
  ["Finland", ["fi", "suomi"]],
  ["Czechia", ["cz", "czech republic"]],
  ["Romania", ["ro"]],
  ["Hungary", ["hu"]],
  ["Greece", ["gr"]],
  ["Bulgaria", ["bg"]],
  ["Serbia", ["rs"]],
  ["Croatia", ["hr"]],
  ["Ukraine", ["ua"]],
  ["Estonia", ["ee"]],
  ["Latvia", ["lv"]],
  ["Lithuania", ["lt"]],
  ["Slovakia", ["sk"]],
  ["Slovenia", ["si"]],
  ["Luxembourg", ["lu"]],
  ["Cyprus", ["cy"]],
  ["Malta", ["mt"]],
  ["Iceland", ["is"]],
  ["Turkey", ["tr", "turkiye"]],
  ["Canada", ["ca"]],
  ["Mexico", ["mx"]],
  ["Brazil", ["br", "brasil"]],
  ["Argentina", ["ar"]],
  ["Chile", ["cl"]],
  ["Colombia", ["co"]],
  ["Peru", ["pe"]],
  ["Uruguay", ["uy"]],
  ["Costa Rica", ["cr"]],
  ["Australia", ["au"]],
  ["New Zealand", ["nz"]],
  ["Singapore", ["sg"]],
  ["Japan", ["jp"]],
  ["China", ["cn", "prc"]],
  ["Hong Kong", ["hk"]],
  ["Taiwan", ["tw"]],
  ["South Korea", ["kr", "korea", "republic of korea"]],
  ["Philippines", ["ph"]],
  ["Malaysia", ["my"]],
  ["Indonesia", ["id"]],
  ["Thailand", ["th"]],
  ["Vietnam", ["vn", "viet nam"]],
  ["UAE", ["ae", "united arab emirates", "u.a.e.", "emirates"]],
  ["Saudi Arabia", ["sa", "ksa"]],
  ["Qatar", ["qa"]],
  ["Kuwait", ["kw"]],
  ["Bahrain", ["bh"]],
  ["Oman", ["om"]],
  ["Israel", ["il"]],
  ["Egypt", ["eg"]],
  ["Morocco", ["ma"]],
  ["South Africa", ["za"]],
  ["Nigeria", ["ng"]],
  ["Kenya", ["ke"]],
  ["Ghana", ["gh"]],
  ["Sri Lanka", ["lk"]],
  ["Pakistan", ["pk"]],
  ["Bangladesh", ["bd"]],
  ["Nepal", ["np"]],
  ["Armenia", ["am"]],
  ["Jordan", ["jo"]],
  ["Lebanon", ["lb"]],
  ["Dominican Republic", ["do"]],
  ["Puerto Rico", ["pr"]],
  ["Ecuador", ["ec"]],
  ["Guatemala", ["gt"]],
  ["Panama", ["pa"]],
  ["Bolivia", ["bo"]],
  ["Venezuela", ["ve"]],
  ["Paraguay", ["py"]],
  ["Tunisia", ["tn"]],
  ["Algeria", ["dz"]],
  ["Ethiopia", ["et"]],
  ["Uganda", ["ug"]],
  ["Tanzania", ["tz"]],
  ["Rwanda", ["rw"]],
  ["Mauritius", ["mu"]],
  ["Cambodia", ["kh"]],
  ["Kazakhstan", ["kz"]],
];
const COUNTRY_NAME = new Map<string, string>();
const COUNTRY_CODE = new Map<string, string>();
for (const [name, aliases] of COUNTRY_LIST) {
  COUNTRY_NAME.set(lc(name), name);
  for (const a of aliases) (/^[a-z]{2}$/.test(a) ? COUNTRY_CODE : COUNTRY_NAME).set(a, name);
}
COUNTRY_NAME.set("us", "United States");
COUNTRY_NAME.set("uk", "United Kingdom");
export const COUNTRIES = new Set(COUNTRY_LIST.map(([n]) => n));
const NAME_TO_CODE = new Map<string, string>();
NAME_TO_CODE.set("United Kingdom", "GB");
for (const [code, name] of COUNTRY_CODE) if (!NAME_TO_CODE.has(name) && code !== "uk") NAME_TO_CODE.set(name, code.toUpperCase());
/** ISO 3166 two-letter code for a country name we know, e.g. "India" -> "IN". */
export const countryCode = (name: string): string | undefined => NAME_TO_CODE.get(name);
/** Country name for a two-letter ISO code we know, e.g. "IN" -> "India", "GB" -> "United Kingdom". */
export const countryFromCode = (code: string): string | undefined => {
  const c = code.trim().toLowerCase();
  return c === "gb" || c === "uk" ? "United Kingdom" : COUNTRY_CODE.get(c);
};

/* Multi-country areas. */
const GROUPS: [string, RegExp][] = [
  ["Worldwide", /^(worldwide|global|anywhere|international|distributed|world ?wide|earth|any ?where in the world|all locations)$/],
  ["Europe", /^(europe|eu|european union|european economic area|eea|cet|cest)$/],
  ["EMEA", /^(emea|middle east|mena|africa|europe middle east and africa)$/],
  ["North America", /^(north america|na|us and canada|usa and canada|us or canada|canada and us)$/],
  ["Latin America", /^(latam|latin america|south america|central america|lat am)$/],
  ["Americas", /^(americas|amer|the americas)$/],
  ["Asia-Pacific", /^(apac|asia|asia pacific|asia-pacific|southeast asia|sea|anz)$/],
];
export const AREAS = new Set(GROUPS.map(([n]) => n));

/* States, provinces and emirates: [country, name, code?]. */
const REGION_LIST: [string, string, string?][] = [
  ...("Alabama AL|Alaska AK|Arizona AZ|Arkansas AR|California CA|Colorado CO|Connecticut CT|Delaware DE|Florida FL|Georgia GA|Hawaii HI|Idaho ID|Illinois IL|Indiana IN|Iowa IA|Kansas KS|Kentucky KY|Louisiana LA|Maine ME|Maryland MD|Massachusetts MA|Michigan MI|Minnesota MN|Mississippi MS|Missouri MO|Montana MT|Nebraska NE|Nevada NV|New Hampshire NH|New Jersey NJ|New Mexico NM|New York NY|North Carolina NC|North Dakota ND|Ohio OH|Oklahoma OK|Oregon OR|Pennsylvania PA|Rhode Island RI|South Carolina SC|South Dakota SD|Tennessee TN|Texas TX|Utah UT|Vermont VT|Virginia VA|Washington WA|West Virginia WV|Wisconsin WI|Wyoming WY|District of Columbia DC"
    .split("|")
    .map((s) => ["United States", s.slice(0, -3), s.slice(-2)] as [string, string, string])),
  ...("Ontario ON|British Columbia BC|Quebec QC|Alberta AB|Nova Scotia NS|Manitoba MB|Saskatchewan SK|New Brunswick NB|Newfoundland and Labrador NL|Prince Edward Island PE"
    .split("|")
    .map((s) => ["Canada", s.slice(0, -3), s.slice(-2)] as [string, string, string])),
  ...("New South Wales NSW|Victoria VIC|Queensland QLD|Western Australia WA|South Australia SA|Tasmania TAS|Australian Capital Territory ACT"
    .split("|")
    .map((s) => { const i = s.lastIndexOf(" "); return ["Australia", s.slice(0, i), s.slice(i + 1)] as [string, string, string]; })),
  ...["Karnataka", "Maharashtra", "Telangana", "Tamil Nadu", "Haryana", "Uttar Pradesh", "Delhi", "West Bengal", "Gujarat", "Kerala", "Rajasthan", "Andhra Pradesh", "Odisha", "Punjab", "Madhya Pradesh", "Goa", "Bihar", "Assam", "Chandigarh", "Jharkhand", "Chhattisgarh", "Uttarakhand", "Himachal Pradesh", "Jammu and Kashmir", "Puducherry"].map((n) => ["India", n] as [string, string]),
  ...["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain"].map((n) => ["UAE", n] as [string, string]),
  ...["England", "Scotland", "Wales", "Northern Ireland"].map((n) => ["United Kingdom", n] as [string, string]),
  ...["Bavaria", "Berlin", "Hamburg", "Hesse", "North Rhine-Westphalia", "Baden-Wurttemberg", "Saxony", "Lower Saxony", "Rhineland-Palatinate", "Schleswig-Holstein", "Thuringia", "Brandenburg", "Bremen"].map((n) => ["Germany", n] as [string, string]),
];
const REGION_NAME = new Map<string, { country: string; name: string }>();
const REGION_CODE = new Map<string, { country: string; name: string }[]>();
for (const [country, name, code] of REGION_LIST) {
  REGION_NAME.set(lc(name), { country, name });
  if (code) REGION_CODE.set(code.toLowerCase(), [...(REGION_CODE.get(code.toLowerCase()) ?? []), { country, name }]);
}
REGION_NAME.set("bayern", { country: "Germany", name: "Bavaria" });
REGION_NAME.set("washington dc", { country: "United States", name: "District of Columbia" });
REGION_NAME.set("washington d.c.", { country: "United States", name: "District of Columbia" });
REGION_NAME.set("d.c.", { country: "United States", name: "District of Columbia" });
REGION_NAME.set("ncr", { country: "India", name: "Delhi" });
REGION_NAME.set("new delhi", { country: "India", name: "Delhi" });

/* Well-known cities: "City|Country|Region". */
const CITY_LIST = `New York|United States|New York;New York City|United States|New York;NYC|United States|New York;Brooklyn|United States|New York;San Francisco|United States|California;SF|United States|California;San Francisco Bay Area|United States|California;Bay Area|United States|California;Los Angeles|United States|California;LA|United States|California;San Diego|United States|California;San Jose|United States|California;Palo Alto|United States|California;Mountain View|United States|California;Menlo Park|United States|California;Sunnyvale|United States|California;Santa Clara|United States|California;Irvine|United States|California;Oakland|United States|California;Sacramento|United States|California;Washington DC|United States|District of Columbia;Washington D.C.|United States|District of Columbia;Dallas-Fort Worth|United States|Texas;DFW|United States|Texas;Fort Worth|United States|Texas;Seattle|United States|Washington;Bellevue|United States|Washington;Redmond|United States|Washington;Austin|United States|Texas;Dallas|United States|Texas;Houston|United States|Texas;San Antonio|United States|Texas;Chicago|United States|Illinois;Boston|United States|Massachusetts;Cambridge, MA|United States|Massachusetts;Denver|United States|Colorado;Boulder|United States|Colorado;Atlanta|United States|Georgia;Miami|United States|Florida;Orlando|United States|Florida;Tampa|United States|Florida;Jacksonville|United States|Florida;Phoenix|United States|Arizona;Scottsdale|United States|Arizona;Portland|United States|Oregon;Salt Lake City|United States|Utah;Lehi|United States|Utah;Minneapolis|United States|Minnesota;Detroit|United States|Michigan;Philadelphia|United States|Pennsylvania;Pittsburgh|United States|Pennsylvania;Washington, D.C.|United States|District of Columbia;Arlington|United States|Virginia;Reston|United States|Virginia;Raleigh|United States|North Carolina;Charlotte|United States|North Carolina;Durham|United States|North Carolina;Nashville|United States|Tennessee;Columbus|United States|Ohio;Cleveland|United States|Ohio;Cincinnati|United States|Ohio;Indianapolis|United States|Indiana;St. Louis|United States|Missouri;Kansas City|United States|Missouri;Las Vegas|United States|Nevada;Baltimore|United States|Maryland;Newark|United States|New Jersey;Jersey City|United States|New Jersey;Hoboken|United States|New Jersey;Stamford|United States|Connecticut;Madison|United States|Wisconsin;Milwaukee|United States|Wisconsin;Honolulu|United States|Hawaii;New Orleans|United States|Louisiana;` +
  `Toronto|Canada|Ontario;Ottawa|Canada|Ontario;Waterloo|Canada|Ontario;Mississauga|Canada|Ontario;Vancouver|Canada|British Columbia;Montreal|Canada|Quebec;Calgary|Canada|Alberta;Edmonton|Canada|Alberta;Halifax|Canada|Nova Scotia;Winnipeg|Canada|Manitoba;` +
  `London|United Kingdom|England;Manchester|United Kingdom|England;Birmingham|United Kingdom|England;Bristol|United Kingdom|England;Leeds|United Kingdom|England;Cambridge|United Kingdom|England;Oxford|United Kingdom|England;Edinburgh|United Kingdom|Scotland;Glasgow|United Kingdom|Scotland;Belfast|United Kingdom|Northern Ireland;Cardiff|United Kingdom|Wales;` +
  `Dublin|Ireland;Cork|Ireland;Galway|Ireland;Berlin|Germany|Berlin;Munich|Germany|Bavaria;Munchen|Germany|Bavaria;Hamburg|Germany|Hamburg;Frankfurt|Germany|Hesse;Cologne|Germany|North Rhine-Westphalia;Koln|Germany|North Rhine-Westphalia;Dusseldorf|Germany|North Rhine-Westphalia;Stuttgart|Germany|Baden-Wurttemberg;Leipzig|Germany|Saxony;Paris|France;Lyon|France;Marseille|France;Toulouse|France;Amsterdam|Netherlands;Rotterdam|Netherlands;Utrecht|Netherlands;The Hague|Netherlands;Eindhoven|Netherlands;Madrid|Spain;Barcelona|Spain;Valencia|Spain;Malaga|Spain;Lisbon|Portugal;Porto|Portugal;Milan|Italy;Rome|Italy;Turin|Italy;Zurich|Switzerland;Geneva|Switzerland;Basel|Switzerland;Lausanne|Switzerland;Vienna|Austria;Brussels|Belgium;Antwerp|Belgium;Stockholm|Sweden;Gothenburg|Sweden;Malmo|Sweden;Copenhagen|Denmark;Oslo|Norway;Helsinki|Finland;Warsaw|Poland;Krakow|Poland;Wroclaw|Poland;Gdansk|Poland;Prague|Czechia;Brno|Czechia;Bucharest|Romania;Cluj-Napoca|Romania;Budapest|Hungary;Athens|Greece;Sofia|Bulgaria;Belgrade|Serbia;Zagreb|Croatia;Kyiv|Ukraine;Tallinn|Estonia;Riga|Latvia;Vilnius|Lithuania;Istanbul|Turkey;Ankara|Turkey;Luxembourg|Luxembourg;Reykjavik|Iceland;Yerevan|Armenia;Amman|Jordan;Beirut|Lebanon;` +
  `Bengaluru|India|Karnataka;Bangalore|India|Karnataka;Mumbai|India|Maharashtra;Pune|India|Maharashtra;Nagpur|India|Maharashtra;Hyderabad|India|Telangana;Chennai|India|Tamil Nadu;Coimbatore|India|Tamil Nadu;Delhi|India|Delhi;New Delhi|India|Delhi;Gurgaon|India|Haryana;Gurugram|India|Haryana;Noida|India|Uttar Pradesh;Lucknow|India|Uttar Pradesh;Kolkata|India|West Bengal;Ahmedabad|India|Gujarat;Vadodara|India|Gujarat;Jaipur|India|Rajasthan;Kochi|India|Kerala;Thiruvananthapuram|India|Kerala;Trivandrum|India|Kerala;Indore|India|Madhya Pradesh;Bhubaneswar|India|Odisha;Visakhapatnam|India|Andhra Pradesh;Chandigarh|India|Chandigarh;Mysuru|India|Karnataka;Mysore|India|Karnataka;Mangaluru|India|Karnataka;Mangalore|India|Karnataka;Hubli|India|Karnataka;Navi Mumbai|India|Maharashtra;Thane|India|Maharashtra;Nashik|India|Maharashtra;Surat|India|Gujarat;Gandhinagar|India|Gujarat;Madurai|India|Tamil Nadu;Tiruchirappalli|India|Tamil Nadu;Vijayawada|India|Andhra Pradesh;Ranchi|India|Jharkhand;Jamshedpur|India|Jharkhand;Raipur|India|Chhattisgarh;Dehradun|India|Uttarakhand;Patna|India|Bihar;Guwahati|India|Assam;Bhopal|India|Madhya Pradesh;Ludhiana|India|Punjab;Mohali|India|Punjab;Kanpur|India|Uttar Pradesh;Ghaziabad|India|Uttar Pradesh;Faridabad|India|Haryana;Panaji|India|Goa;` +
  `Dubai|UAE|Dubai;Abu Dhabi|UAE|Abu Dhabi;Sharjah|UAE|Sharjah;Al Ain|UAE|Abu Dhabi;Riyadh|Saudi Arabia;Jeddah|Saudi Arabia;Dammam|Saudi Arabia;Doha|Qatar;Kuwait City|Kuwait;Manama|Bahrain;Muscat|Oman;Tel Aviv|Israel;Jerusalem|Israel;Cairo|Egypt;Casablanca|Morocco;Cape Town|South Africa;Johannesburg|South Africa;Lagos|Nigeria;Nairobi|Kenya;Accra|Ghana;` +
  `Singapore|Singapore;Tokyo|Japan;Osaka|Japan;Seoul|South Korea;Beijing|China;Shanghai|China;Shenzhen|China;Hangzhou|China;Hong Kong|Hong Kong;Taipei|Taiwan;Manila|Philippines;Kuala Lumpur|Malaysia;Jakarta|Indonesia;Bangkok|Thailand;Ho Chi Minh City|Vietnam;Hanoi|Vietnam;Colombo|Sri Lanka;Karachi|Pakistan;Lahore|Pakistan;Dhaka|Bangladesh;Sydney|Australia|New South Wales;Melbourne|Australia|Victoria;Brisbane|Australia|Queensland;Perth|Australia|Western Australia;Adelaide|Australia|South Australia;Canberra|Australia|Australian Capital Territory;Auckland|New Zealand;Wellington|New Zealand;` +
  `Mexico City|Mexico;Guadalajara|Mexico;Monterrey|Mexico;Sao Paulo|Brazil;Rio de Janeiro|Brazil;Belo Horizonte|Brazil;Buenos Aires|Argentina;Santiago|Chile;Bogota|Colombia;Medellin|Colombia;Lima|Peru;Montevideo|Uruguay;San Jose, Costa Rica|Costa Rica`;
const CITY = new Map<string, { name: string; country: string; region?: string }>();
for (const row of CITY_LIST.split(";")) {
  const [name, country, region] = row.split("|");
  const display = name.replace(/, (MA|Costa Rica)$/, "").replace(/^(SF|LA|NYC)$/, (m) => ({ SF: "San Francisco", LA: "Los Angeles", NYC: "New York" })[m]!).replace(/^New York City$/, "New York").replace(/^(San Francisco )?Bay Area$/, "San Francisco").replace(/^Washington(, | )D\.?C\.?$/, "Washington").replace(/^(Dallas-Fort Worth|DFW)$/, "Dallas");
  CITY.set(lc(name), { name: display, country, region });
}

const NOISE = /\b(only|select locations?|in-office|in office|office|offices|hq|headquarters|home[- ]based|remote|hybrid|on-?site|onsite|work from home|wfh|flexible|candidates?|based|location|locations|preferred|time ?zones?|timezone|or|and|in the|in|the|of|n\/a|na\/a|tbd|multiple|various|several|any|job|sf\d+|metro|metropolitan|area|greater|region|city of)\b/g;

function tokens(raw: string): string[] {
  return raw
    .split(/\s*(?:[,;•|\/()\[\]:+&]|\s-\s|\s–\s|\s—\s|\bor\b|\band\b)\s*/i)
    .map((t) => t.trim())
    .filter(Boolean)
    // "US-Seattle", "London-UK", "IN-Bengaluru": a short code joined to a place by a hyphen.
    .flatMap((t) => (/^[A-Z]{2,3}-\S|\S-[A-Z]{2,3}$/.test(t) && !CITY.has(lc(t)) ? t.split("-") : [t]));
}
const strip = (t: string) => lc(t).replace(/^[-–—.\s]+|[-–—.\s]+$/g, "");
const clean = (t: string) => strip(t).replace(NOISE, " ").replace(/\s+/g, " ").trim();

/**
 * Work out country, state/province and city from free text plus any structured hints.
 * Unknown places keep their text as the city and get country "—" so they never clutter the country list.
 */
export function resolvePlace(raw: string, mode: WorkMode = "Onsite"): Place {
  const parts = tokens(raw);
  let country = "";
  let region: { country: string; name: string } | undefined;
  let city: { name: string; country?: string; region?: string } | undefined;
  let area = "";
  const used = new Set<number>();

  // 1. Countries written out ("United States", "USA", "Nederland").
  parts.forEach((p, i) => {
    const t = strip(p), c = clean(p);
    const hit = COUNTRY_NAME.get(t) ?? COUNTRY_NAME.get(c);
    if (hit) { if (!country) country = hit; used.add(i); }
  });
  // 2. State names, cities and multi-country areas.
  parts.forEach((p, i) => {
    if (used.has(i)) return;
    const t = strip(p), c = clean(p);
    const r = REGION_NAME.get(t) ?? REGION_NAME.get(c);
    const ci = CITY.get(t) ?? CITY.get(c) ?? CITY.get(t.replace(/\./g, "")) ?? CITY.get(c.replace(/\./g, ""));
    if (ci && (!country || ci.country === country) && !city) { city = ci; used.add(i); if (!region && ci.region) region = { country: ci.country, name: ci.region }; return; }
    if (r && (!country || r.country === country) && !region) { region = r; used.add(i); return; }
    const g = GROUPS.find(([, re]) => re.test(t) || re.test(c));
    if (g) { area ||= g[0]; used.add(i); }
  });
  if (!country) country = city?.country || region?.country || "";
  // 3. Two-letter codes: a US state after a US city ("Austin, TX"), a province in Canada, else a country code.
  parts.forEach((p, i) => {
    if (used.has(i)) return;
    const t = strip(p).replace(/\./g, "");
    if (!/^[a-z]{2,3}$/.test(t)) return;
    const regs = REGION_CODE.get(t) ?? [];
    const sameCountry = regs.find((r) => r.country === country);
    if (sameCountry) { region ??= sameCountry; used.add(i); return; }
    const iso = COUNTRY_CODE.get(t);
    const us = regs.find((r) => r.country === "United States");
    // "Boise, ID" or "Fresno, CA" means a US state; a lone "ID" or "CA" means a country. IN and DE after a city are usually India and Germany.
    if (!country && us && parts.length > 1 && !["in", "de"].includes(t)) { country = "United States"; region ??= us; used.add(i); return; }
    if (!country && iso && (parts.length === 1 || i === parts.length - 1)) { country = iso; used.add(i); return; }
    if (!country && us) { country = "United States"; region ??= us; used.add(i); return; }
    if (!country && iso) { country = iso; used.add(i); }
  });
  if (region && country && region.country !== country) region = undefined;

  // 4. City: a known city, else the first leftover piece that looks like a place name.
  let cityName = city?.name;
  if (!cityName) {
    for (let i = 0; i < parts.length; i++) {
      if (used.has(i)) continue;
      const c = clean(parts[i]);
      if (c.length >= 2 && c.length <= 40 && /^[\p{L} .'-]+$/u.test(c) && !GROUPS.some(([, re]) => re.test(c))) {
        cityName = parts[i].trim().replace(/\s+/g, " ").replace(/^[-–—.\s]+|[-–—.\s]+$/g, "");
        break;
      }
    }
  }
  const finalCountry = country || area || (mode === "Remote" ? "Worldwide" : "—");
  const regionName = region?.name;
  const outCity = mode === "Remote" ? "Remote" : cityName || regionName || (COUNTRIES.has(finalCountry) ? finalCountry : finalCountry === "—" ? "—" : finalCountry);
  return { city: outCity, ...(regionName ? { region: regionName } : {}), country: finalCountry };
}

/** Re-resolve a job's stored place (used to clean jobs saved before this existed). */
export function tidyPlace<T extends { city: string; country: string; mode: WorkMode; region?: string }>(j: T): T {
  const text = [j.city === "Remote" ? "" : j.city, j.region ?? "", j.country].filter((s) => s && s !== "—").join(", ");
  const p = resolvePlace(text, j.mode);
  const { region: _r, ...rest } = j;
  return { ...(rest as T), city: p.city, country: p.country, ...(p.region ? { region: p.region } : {}) };
}
