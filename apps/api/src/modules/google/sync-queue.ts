// One sync of a location at a time. Two at once would do the same work twice and could each save
// what the other just replaced. Kept in memory, which is correct while the API runs as one process.

interface Waiting<T> {
  pages: number;
  result: Promise<T>;
}

export function syncQueue<T>(run: (locationId: string, pages: number) => Promise<T>) {
  const running = new Map<string, Promise<T>>();
  const waiting = new Map<string, Waiting<T>>();

  const start = (locationId: string, pages: number): Promise<T> => {
    const result = run(locationId, pages).finally(() => running.delete(locationId));
    running.set(locationId, result);
    return result;
  };

  return (locationId: string, pages: number): Promise<T> => {
    // A sync already waiting to start will see everything this one would, so share it.
    const next = waiting.get(locationId);
    if (next) {
      next.pages = Math.max(next.pages, pages);
      return next.result;
    }
    // One already running may have read Google before the change this one is asked to pick up, so it
    // can't stand in for it.
    const current = running.get(locationId);
    if (!current) return start(locationId, pages);
    const queued: Waiting<T> = { pages, result: current };
    queued.result = current
      .catch(() => {})
      .then(() => {
        waiting.delete(locationId);
        return start(locationId, queued.pages);
      });
    waiting.set(locationId, queued);
    return queued.result;
  };
}
