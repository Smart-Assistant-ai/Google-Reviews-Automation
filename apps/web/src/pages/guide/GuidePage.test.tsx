import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it, vi } from 'vitest';
import GuidePage from './GuidePage';

// Shown only while someone is still setting up, and it needs the signed-in app around it.
vi.mock('./SetupPrompt', () => ({ default: () => null }));

const page = () =>
  renderToString(
    <StaticRouter location="/guide">
      <GuidePage />
    </StaticRouter>,
  );

describe('user guide tab', () => {
  it('offers the demo and the manual, and nothing else', () => {
    const titles = [...page().matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((match) => match[1]);
    expect(titles).toEqual(['Watch the demo', 'User manual']);
  });

  it('opens the manual in a new tab, so the app stays where it was', () => {
    const link = /<a [^>]*href="\/manual"[^>]*>/.exec(page())?.[0];
    expect(link).toContain('target="_blank"');
  });

  it('loads nothing from Drive until the demo is opened', () => {
    expect(page()).not.toContain('<iframe');
    expect(page()).not.toContain('drive.google.com');
  });
});
