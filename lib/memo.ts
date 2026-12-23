/**
 * Keeps the result of a slow async load for `ttl` ms. After that the old value is still served at once while one fresh
 * load runs in the background, so no visitor (or search engine) waits for the slow query twice. A failed load keeps
 * the old value. `keep` can refuse a result (for example one made from the backup file when the database was down),
 * so it is returned once but not stored.
 */
export function memo<T>(ttl: number, load: () => Promise<T>, keep: (v: T) => boolean = () => true, version?: () => Promise<string>): () => Promise<T> {
  let value: { v: T; at: number; ver?: string } | null = null;
  let pending: Promise<T> | null = null;
  let ver: string | undefined;
  const refresh = () =>
    (pending ??= load()
      .then((v) => {
        if (keep(v)) value = { v, at: Date.now(), ver };
        return v;
      })
      .finally(() => (pending = null)));
  return async () => {
    // With `version`: also load again (in the background) as soon as the data's version changes.
    if (version) ver = await version().catch(() => ver);
    if (!value) return refresh();
    if (Date.now() - value.at > ttl || (version && ver !== value.ver)) refresh().catch(() => {});
    return value.v;
  };
}

/**
 * Like memo, but one cached value per key (for searches and page facts), up to `max` keys; the least recently used
 * key is dropped first. Results that `keep` refuses (e.g. made from the backup file) are returned but not kept.
 */
export function memoKeyed<A, T>(ttl: number, max: number, load: (a: A) => Promise<T>, keep: (v: T) => boolean = () => true): (a: A) => Promise<T> {
  const cache = new Map<string, { v: T; at: number }>();
  const pending = new Map<string, Promise<T>>();
  const refresh = (k: string, a: A) => {
    let p = pending.get(k);
    if (!p) {
      p = load(a)
        .then((v) => {
          if (keep(v)) {
            cache.delete(k);
            cache.set(k, { v, at: Date.now() });
            while (cache.size > max) cache.delete(cache.keys().next().value!);
          }
          return v;
        })
        .finally(() => pending.delete(k));
      pending.set(k, p);
    }
    return p;
  };
  return (a: A) => {
    const k = JSON.stringify(a);
    const hit = cache.get(k);
    if (!hit) return refresh(k, a);
    cache.delete(k);
    cache.set(k, hit);
    if (Date.now() - hit.at > ttl) refresh(k, a).catch(() => {});
    return Promise.resolve(hit.v);
  };
}
