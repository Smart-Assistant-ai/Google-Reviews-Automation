import { describe, expect, it } from 'vitest';
import { tabOf } from './inboxTabs';

describe('tabOf', () => {
  it('puts a reply on its way to Google, or on it, under Posted', () => {
    for (const status of ['posting', 'pending', 'live'] as const)
      expect(tabOf(status)).toBe('posted');
  });

  it('keeps a draft, a refused or failed post, and an unanswered review under To reply', () => {
    for (const status of ['needs_reply', 'drafting', 'draft', 'rejected', 'failed'] as const) {
      expect(tabOf(status)).toBe('todo');
    }
  });

  it('puts an old review nobody answered under Backlog', () => {
    expect(tabOf('backlog')).toBe('backlog');
  });
});
