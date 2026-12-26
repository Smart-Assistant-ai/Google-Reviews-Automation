import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import VideoPlayer from './VideoPlayer';

describe('video player', () => {
  // The player covers the spinner but never removes it, so it would be read out as still loading.
  it('hides its loading spinner from screen readers', () => {
    const spinner = /<span[^>]*role="progressbar"[^>]*>/.exec(renderToString(<VideoPlayer />))?.[0];
    expect(spinner).toContain('aria-hidden="true"');
    expect(spinner).not.toContain('aria-label');
  });
});
