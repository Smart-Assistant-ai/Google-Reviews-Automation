import { describe, expect, it } from 'vitest';
import { checkedMessage } from './checkedMessage';

const message = (result: Partial<Parameters<typeof checkedMessage>[0]>) =>
  checkedMessage({ created: 0, updated: 0, failed: 0, ...result });

describe('what the inbox says after checking Google', () => {
  it('says what came in', () => {
    expect(message({ created: 1 })).toBe('1 new review from Google');
    expect(message({ created: 2, updated: 1 })).toBe(
      '2 new reviews and 1 updated review from Google',
    );
  });

  it('mentions changes to reviews already here, such as a reply made on Google', () => {
    expect(message({ updated: 3 })).toBe('3 updated reviews from Google');
  });

  it('says so when there was nothing', () => {
    expect(message({})).toMatch(/^Up to date with Google/);
  });

  it('never claims to be up to date when Google could not be read', () => {
    expect(message({ created: 1, failed: 1 })).toMatch(/^Couldn't read Google for 1 location/);
  });
});
