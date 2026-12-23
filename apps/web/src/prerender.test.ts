import { APP_NAME, SALES_EMAIL } from '@replypilot/shared';
import { describe, expect, it } from 'vitest';
import shell from '../index.html?raw';
import { PAGE_TITLES, PAGES, render } from './prerender';
import { MODE_KEY } from './theme/colorMode';

// Google's verification reads these pages without running JavaScript. If one of them renders as
// a spinner, or as something else, verification fails with "the home page is behind a login".
const text = (html: string) =>
  html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ');

describe('pages built ahead of time', () => {
  it('builds the home page, pricing, privacy policy and terms', () => {
    expect(Object.keys(PAGES).sort()).toEqual(['/', '/pricing', '/privacy', '/terms']);
  });

  it('gives each of them its own title', () => {
    for (const path of Object.keys(PAGES)) expect(PAGE_TITLES[path]).toContain(APP_NAME);
  });

  it('pricing page shows every plan, its price and what is coming soon', () => {
    const page = text(render('/pricing'));
    for (const name of ['Basic', 'Standard', 'Premium', 'Enterprise']) expect(page).toContain(name);
    expect(page).toContain('$19.95');
    expect(page).toContain('$49.95');
    expect(page).toContain('$99.95');
    expect(page).toContain('Contact us');
    expect(page).toContain('Coming soon');
  });

  it.each(['/', '/pricing'])(
    '%s gives every plan a card, Enterprise last with its own button',
    (path) => {
      const cards = [
        ...render(path).matchAll(
          /<article[^>]*aria-label="(\w+) plan"[^>]*>([\s\S]*?)<\/article>/g,
        ),
      ];
      expect(cards.map(([, name]) => name)).toEqual(['Basic', 'Standard', 'Premium', 'Enterprise']);
      const enterprise = cards[3]![2]!;
      expect(text(enterprise)).toContain('Everything in Premium, plus:');
      expect(text(enterprise)).toContain('Contact us');
      expect(text(enterprise)).not.toContain('Start free trial');
      expect(enterprise).toContain(`href="mailto:${SALES_EMAIL}`);
    },
  );

  it('footer has the copyright line and no Google disclaimer', () => {
    for (const path of Object.keys(PAGES)) {
      const footer = text(render(path).match(/<footer[\s\S]*<\/footer>/)?.[0] ?? '');
      expect(footer).toContain(`© ${new Date().getFullYear()}`);
      expect(footer).not.toContain('endorsed by Google');
    }
  });

  it('home page shows the plans and answers common questions', () => {
    const page = text(render('/'));
    expect(page).toContain('Simple pricing that grows with your business');
    expect(page).toContain('How does the free trial work?');
  });

  it('home page names the app, says what it does with Google data and links the policy', () => {
    const html = render('/');
    const page = text(html);
    expect(page).toContain(`${APP_NAME} brings the reviews from your Google Business Profile`);
    expect(page).toContain(`What ${APP_NAME} does with your Google data`);
    expect(page).toContain('It never creates or edits images');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
  });

  it('privacy policy has its full text, including the Limited Use statement', () => {
    const page = text(render('/privacy'));
    expect(page).toContain('Privacy policy');
    expect(page).toContain('Information we receive from Google');
    expect(page).toContain('including the Limited Use requirements');
  });

  it('terms page has its text', () => {
    expect(text(render('/terms'))).toContain('Terms of service');
  });

  it('reads the mode someone picked before the page draws, under the key the app saves it to', () => {
    // Pages built ahead of time are drawn light, so without this a dark page flashes light first.
    expect(shell).toContain(`localStorage.getItem('${MODE_KEY}')`);
  });

  it("colours the phone's browser bar from one setting the app changes, not the device's mode", () => {
    expect(shell.match(/<meta name="theme-color"/g)).toHaveLength(1);
  });

  it('takes light or dark from the mode in use, never from the device', () => {
    expect(shell).not.toContain('prefers-color-scheme');
  });

  it('uses the product name everywhere, and the old one nowhere', () => {
    // The build swaps this title for each page's own (scripts/prerender.mjs).
    expect(shell).toContain(`<title>${APP_NAME}</title>`);
    const pages = Object.keys(PAGES).map((path) => render(path));
    for (const html of [shell, ...pages]) {
      expect(html).toContain(APP_NAME);
      expect(html).not.toMatch(/reply\s?pilot/i);
    }
  });
});
