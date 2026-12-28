import { describe, expect, it } from 'vitest';
import { syncQueue } from '../../src/modules/google/sync-queue';

// A run that finishes only when told to, so each test decides the order.
function harness() {
  const started: { locationId: string; pages: number; finish: (fail?: boolean) => void }[] = [];
  const sync = syncQueue(
    (locationId, pages) =>
      new Promise<number>((resolve, reject) => {
        const order = started.length + 1;
        started.push({
          locationId,
          pages,
          finish: (fail) => (fail ? reject(new Error('failed')) : resolve(order)),
        });
      }),
  );
  return { sync, started };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('syncing one location at a time', () => {
  it('starts straight away when nothing is running, and locations do not wait for each other', () => {
    const { sync, started } = harness();
    void sync('a', 1);
    void sync('b', 1);
    expect(started.map((run) => run.locationId)).toEqual(['a', 'b']);
  });

  it('waits for the one running, then runs once for everyone who asked meanwhile', async () => {
    const { sync, started } = harness();
    const first = sync('a', 2);
    const second = sync('a', 2);
    const third = sync('a', 2);
    expect(started).toHaveLength(1);
    started[0]!.finish();
    expect(await first).toBe(1);
    await settle();
    expect(started).toHaveLength(2);
    started[1]!.finish();
    expect(await second).toBe(2);
    expect(await third).toBe(2);
  });

  it('reads as far as whoever asked for the most', async () => {
    const { sync, started } = harness();
    void sync('a', 2);
    void sync('a', 2);
    void sync('a', Infinity);
    started[0]!.finish();
    await settle();
    expect(started[1]!.pages).toBe(Infinity);
  });

  it('still runs after one that failed', async () => {
    const { sync, started } = harness();
    const first = sync('a', 1);
    const second = sync('a', 1);
    started[0]!.finish(true);
    await expect(first).rejects.toThrow('failed');
    await settle();
    started[1]!.finish();
    expect(await second).toBe(2);
    void sync('a', 1);
    expect(started).toHaveLength(3);
  });
});
