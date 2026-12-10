/**
 * Keeps the result of a slow async load for `ttl` ms. After that the old value is still served at once while one fresh
 * load runs in the background, so no visitor (or search engine) waits for the slow query twice. A failed load keeps
 * the old value. `keep` can refuse a result (for example one made from the backup file when the database was down),
 * so it is returned once but not stored.
 */
export function memo<T>(ttl: number, load: () => Promise<T>, keep: (v: T) => boolean = () => true): () => Promise<T> {
  let value: { v: T; at: number } | null = null;
  let pending: Promise<T> | null = null;
  const refresh = () =>
    (pending ??= load()
      .then((v) => {
        if (keep(v)) value = { v, at: Date.now() };
        return v;
      })
      .finally(() => (pending = null)));
  return () => {
    if (!value) return refresh();
    if (Date.now() - value.at > ttl) refresh().catch(() => {});
    return Promise.resolve(value.v);
  };
}
