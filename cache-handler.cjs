// Page cache kept in memory with a size limit, instead of Next.js's default disk cache.
// The default writes every rendered page (html + data, ~100 KB each) to .next/server/route-cache and never deletes
// any: with 500k+ job pages crawled by Google and Bing it grew to 14 GB in two days. This keeps the most recently used
// pages up to PAGE_CACHE_MB (default 256 MB); older ones are dropped and simply rendered again when asked for.
const LIMIT = (Number(process.env.PAGE_CACHE_MB) || 256) * 1024 * 1024;

/** Rough bytes held by one cached value (page html, its data, segments; or a fetch/route body). */
function sizeOf(value) {
  if (!value) return 100;
  let n = 200;
  const add = (v) => {
    if (v == null) return;
    if (typeof v === "string") n += v.length * 2;
    else if (Buffer.isBuffer(v) || v instanceof Uint8Array) n += v.byteLength;
    else if (v instanceof Map) for (const x of v.values()) add(x);
    else if (typeof v === "object") n += JSON.stringify(v).length * 2;
  };
  add(value.html);
  add(value.rscData);
  add(value.segmentData);
  add(value.postponed);
  add(value.body);
  add(value.pageData);
  add(value.data);
  return n;
}

/** A page with no html (a render or write that went wrong) must never be kept and served as a blank page. */
const blank = (v) => !!v && (v.kind === "APP_PAGE" || v.kind === "PAGES") && !v.html;

const entries = new Map(); // key -> { value, lastModified, tags, size }; Map order = least recently used first
let total = 0;
const revalidatedAt = new Map(); // tag -> time it was revalidated

module.exports = class MemoryCacheHandler {
  constructor() {}

  async get(key) {
    const e = entries.get(key);
    if (!e) return null;
    if (blank(e.value) || e.tags.some((t) => (revalidatedAt.get(t) ?? 0) >= e.lastModified)) {
      this.drop(key);
      return null;
    }
    entries.delete(key); // mark as recently used
    entries.set(key, e);
    return { value: e.value, lastModified: e.lastModified };
  }

  async set(key, value, ctx) {
    this.drop(key);
    if (!value || blank(value)) return;
    const size = sizeOf(value);
    if (size > LIMIT / 4) return; // never let one huge response push out everything else
    const tags = [...(ctx?.tags ?? []), ...(value.headers?.["x-next-cache-tags"]?.split(",") ?? [])];
    entries.set(key, { value, lastModified: Date.now(), tags, size });
    total += size;
    for (const [k] of entries) {
      if (total <= LIMIT) break;
      this.drop(k);
    }
  }

  drop(key) {
    const e = entries.get(key);
    if (e) {
      total -= e.size;
      entries.delete(key);
    }
  }

  async revalidateTag(tags) {
    const now = Date.now();
    for (const t of [tags].flat()) revalidatedAt.set(t, now);
  }

  resetRequestCache() {}
};
