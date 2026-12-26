import { dollars, PLANS, PRICING, SELF_SERVE_PLANS } from '@replypilot/shared';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import settings from '../Settings.tsx?raw';
import TopicPager from './TopicPager';
import TopicPanel from './TopicPanel';
import { topicIndex, TOPICS } from './topics';
import TopicTabs from './TopicTabs';

const render = (page: ReactElement) =>
  renderToString(<StaticRouter location="/manual">{page}</StaticRouter>);
const panel = (id: string) => render(<TopicPanel current={topicIndex(`#${id}`)} />);
const words = (markup: string) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, ' ')
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
const ids = TOPICS.map((topic) => topic.id);

describe('manual topics', () => {
  it('gives each topic an address of its own, in plain letters', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+$/);
  });

  it.each(ids)('%s has a title and something to read', (id) => {
    const { title } = TOPICS[topicIndex(`#${id}`)]!;
    const page = words(panel(id)).replace(/&#x27;/g, "'");
    expect(page).toContain(title);
    expect(page.length).toBeGreaterThan(300);
  });

  it('never calls the product by its code name', () => {
    for (const id of ids) expect(words(panel(id))).not.toMatch(/replypilot/i);
  });

  it('links only to pages and Settings tabs that exist', () => {
    const links = ids.flatMap((id) =>
      [...panel(id).matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1]!),
    );
    const tabs = [...settings.matchAll(/key: '(\w+)'/g)].map(
      (match) => `/settings?tab=${match[1]}`,
    );
    expect(tabs).toContain('/settings?tab=voice');
    const known = ['/inbox', '/dashboard', '/pricing', '/privacy', ...tabs];
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) expect(known).toContain(link);
  });

  it('describes every picture', () => {
    const pictures = ids.flatMap((id) => [...panel(id).matchAll(/Enlarge picture: ([^"]*)"/g)]);
    expect(pictures.length).toBe(8);
    for (const picture of pictures) expect(picture[1]!.length).toBeGreaterThan(15);
  });

  it('links each question to its own answer', () => {
    const page = panel('help');
    const questions = [...page.matchAll(/<div[^>]*aria-expanded="[^"]*"[^>]*>/g)].map((m) => m[0]);
    expect(questions.length).toBeGreaterThan(8);
    const answers = questions.map((question) => {
      const id = / id="([^"]+)"/.exec(question)?.[1];
      const answer = / aria-controls="([^"]+)"/.exec(question)?.[1];
      expect(page).toContain(`aria-labelledby="${id}" id="${answer}"`);
      return answer;
    });
    expect(new Set(answers).size).toBe(questions.length);
  });

  it('quotes the prices and trial length the app uses', () => {
    const billing = words(panel('billing'));
    expect(billing).toContain(`${PRICING.trialDays} days free`);
    for (const id of SELF_SERVE_PLANS) {
      const { first, extra } = PLANS[id].rates!.month;
      expect(billing).toContain(dollars(first));
      expect(billing).toContain(dollars(extra));
    }
  });
});

describe('finding a topic', () => {
  it('opens the topic in the address', () => {
    for (const [i, id] of ids.entries()) expect(topicIndex(`#${id}`)).toBe(i);
  });

  it.each(['', '#', '#nothing', '#%', 'inbox'])('opens the first topic for "%s"', (hash) => {
    expect(topicIndex(hash)).toBe(0);
  });

  it('links to every topic from the tabs and marks only the open one', () => {
    const tabs = render(<TopicTabs current={topicIndex('#voice')} />);
    for (const id of ids) expect(tabs).toContain(`href="/manual#${id}"`);
    const marked = [...tabs.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)].map((m) => m[0]);
    expect(marked).toHaveLength(1);
    expect(marked[0]).toContain('href="/manual#voice"');
  });

  it('gives neighbouring tabs different colours', () => {
    for (let i = 1; i < TOPICS.length; i++) {
      expect(TOPICS[i]!.accent).not.toBe(TOPICS[i - 1]!.accent);
    }
  });

  it('leads from each topic to the ones beside it', () => {
    const links = (current: number) =>
      [...render(<TopicPager current={current} />).matchAll(/href="\/manual#(\w+)"/g)].map(
        (m) => m[1],
      );
    expect(links(0)).toEqual([ids[1]]);
    expect(links(4)).toEqual([ids[3], ids[5]]);
    expect(links(ids.length - 1)).toEqual([ids[ids.length - 2]]);
  });
});
