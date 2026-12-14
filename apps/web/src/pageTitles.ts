// The title of each page anyone can read, for the browser tab and search results. The pages built
// ahead of time get theirs in the HTML (scripts/prerender.mjs), and the app sets it as it moves
// between them.
export const PAGE_TITLES: Record<string, string> = {
  '/': 'ReplyPilot: AI replies to your Google reviews, in your voice',
  '/pricing': 'Pricing: plans from $19.95 a month · ReplyPilot',
  '/privacy': 'Privacy policy · ReplyPilot',
  '/terms': 'Terms of service · ReplyPilot',
};
