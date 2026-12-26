import { dollars, PLANS, PRICING, SELF_SERVE_PLANS } from '@replypilot/shared';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it } from 'vitest';
import settings from '../Settings.tsx?raw';
import Contents from './Contents';
import { TOPICS } from './topics';

const html = (id: string) => {
  const { Body } = TOPICS.find((topic) => topic.id === id)!;
  return renderToString(
    <StaticRouter location="/guide">
      <Body />
    </StaticRouter>,
  );
};
const words = (markup: string) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, ' ')
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

describe('guide topics', () => {
  it('gives each topic an address of its own, in plain letters', () => {
    const ids = TOPICS.map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+$/);
  });

  it.each(TOPICS.map((topic) => topic.id))('%s has something to read', (id) => {
    expect(words(html(id)).length).toBeGreaterThan(200);
  });

  it('never calls the product by its code name', () => {
    for (const { id, title } of TOPICS) expect(title + words(html(id))).not.toMatch(/replypilot/i);
  });

  it('links only to pages and Settings tabs that exist', () => {
    const links = TOPICS.flatMap(({ id }) =>
      [...html(id).matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1]!),
    );
    const tabs = [...settings.matchAll(/key: '(\w+)'/g)].map(
      (match) => `/settings?tab=${match[1]}`,
    );
    expect(tabs).toContain('/settings?tab=voice');
    const known = ['/inbox', '/dashboard', '/privacy', ...tabs];
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) expect(known).toContain(link);
  });

  it('describes every picture', () => {
    const pictures = TOPICS.flatMap(({ id }) => [
      ...html(id).matchAll(/Enlarge picture: ([^"]*)"/g),
    ]);
    expect(pictures.length).toBe(8);
    for (const picture of pictures) expect(picture[1]!.length).toBeGreaterThan(15);
  });

  it('quotes the prices and trial length the app uses', () => {
    const billing = words(html('billing'));
    expect(billing).toContain(`${PRICING.trialDays} days free`);
    for (const id of SELF_SERVE_PLANS) {
      const { first, extra } = PLANS[id].rates!.month;
      expect(billing).toContain(dollars(first));
      expect(billing).toContain(dollars(extra));
    }
  });
});

describe('guide contents', () => {
  const contents = (active: string | null) =>
    renderToString(
      <StaticRouter location="/guide">
        <Contents active={active} />
      </StaticRouter>,
    );

  it('lists every topic', () => {
    for (const { id } of TOPICS) expect(contents(null)).toContain(`href="/guide#${id}"`);
  });

  it('marks only the topic being read', () => {
    expect(contents(null)).not.toContain('aria-current');
    expect(contents('voice').match(/aria-current="location"/g)).toHaveLength(1);
  });
});
