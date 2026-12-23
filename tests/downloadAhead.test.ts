/**
 * @vitest-environment node
 *
 * Phones fetch the first map's pictures behind the title page. If this breaks
 * nothing looks wrong: the player just waits ten seconds on a black screen again.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadAhead, downloadInFlight } from '../utils/downloadAhead';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeFetch() {
  const waiting = new Map<string, () => void>();
  const fetchMock = vi.fn(
    (url: string) =>
      new Promise((resolve) => {
        waiting.set(url, () => resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }));
      })
  );
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, finish: (url: string) => waiting.get(url)!() };
}

describe('downloadAhead', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never runs more than the limit at once', async () => {
    const { fetchMock, finish } = fakeFetch();
    downloadAhead(['a1', 'a2', 'a3'], 2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    finish('a1');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('starts nothing new once stopped, and lets a loader wait for what is under way', async () => {
    const { fetchMock, finish } = fakeFetch();
    const stop = downloadAhead(['b1', 'b2'], 1);
    stop();
    const pending = downloadInFlight('b1');
    expect(pending).toBeDefined();
    finish('b1');
    await pending;
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(downloadInFlight('b1')).toBeUndefined();
  });

  it('does not fetch a file it already has', async () => {
    const { fetchMock, finish } = fakeFetch();
    downloadAhead(['c1'], 1);
    finish('c1');
    await tick();
    downloadAhead(['c1'], 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('swallows a failed download, so the texture loader can try again', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
    downloadAhead(['d1'], 1);
    await expect(downloadInFlight('d1')).resolves.toBeUndefined();
  });
});
