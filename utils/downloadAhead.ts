/**
 * Fetch picture files before they are needed, without decoding them.
 *
 * A phone shows the title page with no world behind it, to keep the GPU memory
 * free (App.tsx, `usePixiRenderer({ enabled })`). That used to mean the village's
 * pictures only started downloading once the player tapped Play: 9-12 seconds of
 * black screen on a real iPhone and iPad. A fetch puts the file in the browser's
 * cache and keeps nothing in memory, so the wait can happen behind the title.
 */
import { debugLog } from './debugLog';

const inFlight = new Map<string, Promise<void>>();
const done = new Set<string>();

/** The download already under way for this file, so a loader can wait instead of asking twice. */
export function downloadInFlight(url: string): Promise<void> | undefined {
  return inFlight.get(url);
}

function download(url: string): Promise<void> {
  const request = fetch(url)
    .then(async (response) => {
      // Drain the body, or the response never reaches the HTTP cache.
      await response.arrayBuffer();
      if (response.ok) done.add(url);
    })
    // Only a head start: the texture loader asks again and reports real failures.
    .catch(() => {})
    .finally(() => inFlight.delete(url));
  inFlight.set(url, request);
  return request;
}

/**
 * Download `urls` in order, at most `limit` at a time. Returns a function that
 * stops starting new ones; those under way finish, and loaders wait for them.
 */
export function downloadAhead(urls: string[], limit: number): () => void {
  const queue = [...new Set(urls)].filter((url) => !done.has(url) && !inFlight.has(url));
  let stopped = false;

  const worker = async (): Promise<void> => {
    while (!stopped && queue.length > 0) await download(queue.shift()!);
  };
  for (let i = 0; i < Math.min(limit, queue.length); i++) void worker();
  debugLog('DownloadAhead', `Fetching ${queue.length} more files behind the title`);

  return () => {
    stopped = true;
  };
}
