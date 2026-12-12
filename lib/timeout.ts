/** Give up on a step that takes longer than `ms`, so one stuck site or query can't freeze the whole crawl.
 *  The step itself is not cancelled; the run just stops waiting for it and moves on. */
export function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<never>((_, reject) => {
    t = setTimeout(() => reject(new Error(`gave up on ${what} after ${Math.round(ms / 1000)}s`)), ms);
  });
  return Promise.race([p, timer]).finally(() => clearTimeout(t));
}
