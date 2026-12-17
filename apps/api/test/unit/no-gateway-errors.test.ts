import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Cloudflare sits in front of every server and swaps a 502 or 504 from the app for its own page,
// so the browser loses the message and only says "Could not reach the server". The app answers an
// outside service's failure with OUTSIDE_SERVICE_FAILED (503) instead, which reaches the browser.
const GATEWAY_STATUS = /\b(?:HttpError|code|status)\(\s*50[24]\b/;

const srcRoot = resolve(__dirname, '../../src');

function files(path: string): string[] {
  const stat = statSync(path);
  if (stat.isFile()) return path.endsWith('.ts') ? [path] : [];
  return readdirSync(path).flatMap((entry) => files(join(path, entry)));
}

describe('errors the browser can read', () => {
  const all = files(srcRoot);

  it('checks a real set of files', () => {
    expect(all.length).toBeGreaterThan(20);
  });

  it('never answers with a 502 or 504', () => {
    const hits = all.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => [i + 1, line] as const)
        // Joined with the next line, so `new HttpError(` and `502,` on separate lines still match.
        .filter(([, line], i, lines) => GATEWAY_STATUS.test(line + (lines[i + 1]?.[1] ?? '')))
        .map(([n, line]) => `${file.replace(`${srcRoot}/`, '')}:${n}: ${line.trim()}`),
    );
    expect(hits).toEqual([]);
  });
});
