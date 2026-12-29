import { plural } from '../components/format';

export interface CheckedGoogle {
  created: number;
  updated: number;
  failed: number;
}

// What the inbox says after someone asked it to check Google.
export function checkedMessage({ created, updated, failed }: CheckedGoogle): string {
  // "Up to date" is only said when Google actually answered.
  if (failed > 0)
    return `Couldn't read Google for ${plural(failed, 'location')}, so some reviews may be out of date. An admin can see why in Settings → Google & locations.`;
  const found = [
    created > 0 ? plural(created, 'new review') : '',
    updated > 0 ? plural(updated, 'updated review') : '',
  ].filter(Boolean);
  if (found.length > 0) return `${found.join(' and ')} from Google`;
  return 'Up to date with Google. Google can take a while to show a new review or reply.';
}
