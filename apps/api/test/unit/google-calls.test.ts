import { afterEach, describe, expect, it, vi } from 'vitest';
import { liveGbpProvider } from '../../src/providers/gbp/live';

const ctx = {
  connection: { id: 'c', googleUserId: 'u', dataSource: 'google' },
  getAccessToken: async () => 'token',
};
const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe('asking Google', () => {
  it('gives every call a time limit', async () => {
    const fetch = vi.fn(async (_url: string, _options: RequestInit) => answer({ reviews: [] }));
    vi.stubGlobal('fetch', fetch);
    await liveGbpProvider.listReviews(ctx, 'accounts/1', 'locations/2');
    expect(fetch.mock.calls[0]![1].signal).toBeInstanceOf(AbortSignal);
  });

  it('says in plain words that Google took too long', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    });
    await expect(liveGbpProvider.listReviews(ctx, 'accounts/1', 'locations/2')).rejects.toThrow(
      'Google took too long to answer',
    );
  });

  it('looks up one review by its own address', async () => {
    const fetch = vi.fn(async (_url: string, _options: RequestInit) => answer({ name: 'r' }));
    vi.stubGlobal('fetch', fetch);
    await liveGbpProvider.getReview(ctx, 'accounts/1/locations/2/reviews/3');
    expect(fetch.mock.calls[0]![0]).toBe(
      'https://mybusiness.googleapis.com/v4/accounts/1/locations/2/reviews/3',
    );
  });

  it('passes on that a review is gone', async () => {
    vi.stubGlobal('fetch', async () => answer({ error: { message: 'Not found' } }, 404));
    await expect(
      liveGbpProvider.getReview(ctx, 'accounts/1/locations/2/reviews/3'),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
