import { describe, expect, it } from 'vitest';
import nginx from '../../../../../deploy/nginx-site.conf?raw';
import { GUIDE_PDF_URL, TOUR_VIDEO } from './links';

describe('guide links', () => {
  it('embeds the player page, as Drive refuses to show its normal page inside another site', () => {
    expect(TOUR_VIDEO.embedUrl).toMatch(/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/preview$/);
  });

  it('opens the same video in the player and on its own page', () => {
    const id = (url: string) => /\/d\/([\w-]+)\//.exec(url)?.[1];
    expect(id(TOUR_VIDEO.url)).toBe(id(TOUR_VIDEO.embedUrl));
    expect(id(GUIDE_PDF_URL)).not.toBe(id(TOUR_VIDEO.url));
  });

  // Without this the player is an empty box on the server, though it works in development.
  it("is allowed by the web server's security header, everywhere one is set", () => {
    const policies = [...nginx.matchAll(/Content-Security-Policy "([^"]+)"/g)].map((m) => m[1]!);
    expect(policies.length).toBeGreaterThan(0);
    for (const policy of policies) {
      expect(policy).toContain(`frame-src ${new URL(TOUR_VIDEO.embedUrl).origin}`);
    }
  });
});
