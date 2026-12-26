import { APP_NAME } from '@replypilot/shared';
// The title of each page anyone can read, for the browser tab and search results. The pages built
// ahead of time get theirs in the HTML (scripts/prerender.mjs), and the app sets it as it moves
// between them.
export const PAGE_TITLES: Record<string, string> = {
  '/': `${APP_NAME}: replies to your Google reviews, in your voice`,
  '/pricing': `Pricing: plans from $19.95 a month · ${APP_NAME}`,
  '/manual': `User manual · ${APP_NAME}`,
  '/privacy': `Privacy policy · ${APP_NAME}`,
  '/terms': `Terms of service · ${APP_NAME}`,
};
