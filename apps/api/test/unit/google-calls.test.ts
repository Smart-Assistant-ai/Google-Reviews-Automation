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

  // Google starts to answer in time, and then the rest never comes.
  const stalled = (status: number) =>
    new Response(
      new ReadableStream({
        pull: (stream) =>
          stream.error(
            new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
          ),
      }),
      { status },
    );

  it('never takes an answer that stopped half way for an empty list', async () => {
    vi.stubGlobal('fetch', async () => stalled(200));
    await expect(
      liveGbpProvider.listReviews(ctx, 'accounts/1', 'locations/2'),
    ).rejects.toMatchObject({ message: 'Google took too long to answer', statusCode: 408 });
  });

  it.each([200, 400])('never takes one for a dead sign-in either (%i)', async (status) => {
    vi.stubGlobal('fetch', async () => stalled(status));
    await expect(liveGbpProvider.refreshAccessToken('refresh')).rejects.toMatchObject({
      statusCode: 408,
    });
  });

  it('still copes with an answer that is not in Google’s usual form', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(
      liveGbpProvider.listReviews(ctx, 'accounts/1', 'locations/2'),
    ).rejects.toMatchObject({ message: 'Google API error 502', statusCode: 502 });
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
