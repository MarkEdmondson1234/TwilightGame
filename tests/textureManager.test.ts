/**
 * TextureManager Tests
 *
 * These cover the three behaviours that exist specifically to keep the game
 * alive on mobile, each of which fails silently if it regresses:
 *
 * - Bounded concurrency. Firing every texture request in one tick is what mobile
 *   WebKit answers with "TypeError: Load failed" — an unhandled rejection with no
 *   stack, attributable to nothing. Nothing throws if this cap is removed; the
 *   game just starts failing on phones.
 * - Retry capping on demand-loaded misses. getTexture() requests on every miss and
 *   is called from the render loop, so an unbounded retry is a request storm at
 *   frame rate against a URL that will never resolve.
 * - Eviction that spares pinned and in-use textures. Destroying a texture a live
 *   sprite still points at surfaces later, somewhere else, as a render crash.
 */

/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';

/** In-flight counter so the test can observe the concurrency ceiling. */
let inFlight = 0;
let peakInFlight = 0;
let loadCalls: string[] = [];
/** URLs that should reject rather than resolve. */
const failing = new Set<string>();
/** URLs that hang until released, like a request lost to a network change. */
const hanging = new Map<string, Promise<void>>();

let nextUid = 1;
function fakeTexture(width = 512, height = 512) {
  return {
    source: { uid: nextUid++, width, height, scaleMode: 'nearest', autoGenerateMipmaps: false },
    destroy: vi.fn(),
  };
}

vi.mock('pixi.js', () => ({
  Assets: {
    load: vi.fn(async (url: string) => {
      loadCalls.push(url);
      inFlight++;
      peakInFlight = Math.max(peakInFlight, inFlight);
      // Yield so overlapping loads actually overlap.
      await new Promise((resolve) => setTimeout(resolve, 1));
      await hanging.get(url);
      inFlight--;
      if (failing.has(url)) throw new Error(`boom: ${url}`);
      return fakeTexture();
    }),
    unload: vi.fn(async () => undefined),
  },
  Texture: class {},
}));

const MAX_CONCURRENT = 6;
vi.mock('../utils/performanceTier', () => ({
  getCachedPerformanceSettings: () => ({
    generateMipmaps: false,
    textureBudgetMB: 1, // deliberately tiny so eviction engages
    maxConcurrentTextureLoads: MAX_CONCURRENT,
  }),
}));

async function freshManager() {
  vi.resetModules();
  const { textureManager } = await import('../utils/TextureManager');
  textureManager.clear();
  return textureManager;
}

beforeEach(() => {
  inFlight = 0;
  peakInFlight = 0;
  loadCalls = [];
  failing.clear();
  hanging.clear();
  vi.clearAllMocks();
  vi.doMock('../utils/performanceTier', () => ({
    getCachedPerformanceSettings: () => ({
      generateMipmaps: false,
      textureBudgetMB: 1,
      maxConcurrentTextureLoads: MAX_CONCURRENT,
    }),
  }));
});

describe('GPU warm-up', () => {
  function webGL() {
    const resident: Record<number, object> = {};
    const initSource = vi.fn((source: { uid: number }) => {
      resident[source.uid] = {};
    });
    return {
      gl: { isContextLost: () => false, texImage2D: vi.fn() },
      texture: { _glTextures: resident, initSource },
    };
  }

  it('only uploads cached keep sources missing from this renderer, including after unload', async () => {
    const manager = await freshManager();
    const renderer = webGL();
    await manager.loadUrls(['old', 'new', 'other']);
    const old = manager.getTexture('old')!.source;
    const fresh = manager.getTexture('new')!.source;
    renderer.texture._glTextures[old.uid] = {}; // Already drawn by Pixi
    await manager.warmTextures(['old', 'new', 'missing'], renderer);
    await manager.warmTextures(['new', 'old'], renderer);
    expect(renderer.texture.initSource.mock.calls).toEqual([[fresh]]);
    expect(loadCalls).toEqual(['old', 'new', 'other']);

    delete renderer.texture._glTextures[fresh.uid];
    await manager.warmTextures(['new'], renderer);
    expect(renderer.texture.initSource).toHaveBeenCalledTimes(2);
  });

  it('allows headless, lost and failing contexts to continue loading', async () => {
    const manager = await freshManager();
    await manager.loadUrls(['a']);
    const renderer = webGL();
    await manager.warmTextures(['a'], undefined);
    await manager.warmTextures(['a'], {});
    await manager.warmTextures(['a'], { texture: renderer.texture });
    await manager.warmTextures(['a'], { gl: renderer.gl });
    renderer.gl.isContextLost = () => true;
    await manager.warmTextures(['a'], renderer);
    expect(renderer.texture.initSource).not.toHaveBeenCalled();
    renderer.gl.isContextLost = () => false;
    renderer.texture.initSource.mockImplementation(() => {
      throw new Error('Context lost during upload');
    });
    await manager.warmTextures(['a'], renderer);
    expect(renderer.texture.initSource).toHaveBeenCalledOnce();
  });

  it('yields between batches and abandons a superseded map', async () => {
    const manager = await freshManager();
    const renderer = webGL();
    const urls = Array.from({ length: 20 }, (_, i) => String(i));
    await manager.loadUrls(urls);
    let cancelled = false;
    const pending = manager.warmTextures(urls, renderer, () => cancelled);
    const firstBatch = renderer.texture.initSource.mock.calls.length;
    expect(firstBatch).toBeGreaterThan(0);
    expect(firstBatch).toBeLessThan(urls.length);
    cancelled = true;
    await pending;
    expect(renderer.texture.initSource).toHaveBeenCalledTimes(firstBatch);
  });
});

describe('TextureManager concurrency', () => {
  it('never exceeds the device concurrency limit', async () => {
    const manager = await freshManager();
    const urls = Array.from({ length: 50 }, (_, i) => `/tex/${i}.png`);

    await manager.loadUrls(urls);

    expect(loadCalls).toHaveLength(50);
    expect(
      peakInFlight,
      `loaded ${peakInFlight} textures at once but the device limit is ${MAX_CONCURRENT}. ` +
        'Firing every request in one tick is what produced the uncaught "Load failed" ' +
        'rejections on mobile.'
    ).toBeLessThanOrEqual(MAX_CONCURRENT);
  });

  it('one failing texture does not fail the batch', async () => {
    const manager = await freshManager();
    failing.add('/tex/bad.png');

    await expect(
      manager.loadUrls(['/tex/good.png', '/tex/bad.png', '/tex/other.png'])
    ).resolves.toBeUndefined();

    expect(manager.hasTexture('/tex/good.png')).toBe(true);
    expect(manager.hasTexture('/tex/other.png')).toBe(true);
    expect(manager.hasTexture('/tex/bad.png')).toBe(false);
  });

  it('does not re-fetch textures it already holds', async () => {
    const manager = await freshManager();
    await manager.loadUrls(['/tex/a.png', '/tex/b.png']);
    loadCalls = [];

    await manager.loadUrls(['/tex/a.png', '/tex/b.png', '/tex/c.png']);

    expect(loadCalls).toEqual(['/tex/c.png']);
  });
});

describe('TextureManager on-demand loading', () => {
  it('getTexture requests a missing texture and notifies when it arrives', async () => {
    const manager = await freshManager();
    const onLoaded = vi.fn();
    manager.onTextureLoaded(onLoaded);

    expect(manager.getTexture('/tex/late.png')).toBeUndefined();
    await vi.waitFor(() => expect(manager.hasTexture('/tex/late.png')).toBe(true));

    expect(onLoaded).toHaveBeenCalled();
    expect(manager.getTexture('/tex/late.png')).toBeDefined();
  });

  it('re-arms a failed URL after the cooldown so transient failures recover', async () => {
    // Issue #107: the attempt cap previously gave up forever, so a transient
    // failure left a sprite missing for the rest of the session.
    vi.useFakeTimers();
    try {
      const manager = await freshManager();
      failing.add('/tex/flaky.png');

      // Exhaust the retry budget (2 attempts).
      manager.getTexture('/tex/flaky.png');
      await vi.advanceTimersByTimeAsync(5);
      manager.getTexture('/tex/flaky.png');
      await vi.advanceTimersByTimeAsync(5);
      const attemptsSoFar = loadCalls.filter((u) => u === '/tex/flaky.png').length;
      expect(attemptsSoFar).toBe(2);

      // Hammer it — still within the cooldown, no further requests.
      for (let i = 0; i < 10; i++) {
        manager.getTexture('/tex/flaky.png');
        await vi.advanceTimersByTimeAsync(5);
      }
      expect(loadCalls.filter((u) => u === '/tex/flaky.png').length).toBe(2);

      // Cooldown elapses — the URL gets a fresh budget and tries again.
      await vi.advanceTimersByTimeAsync(31_000);
      manager.getTexture('/tex/flaky.png');
      await vi.advanceTimersByTimeAsync(5);
      expect(loadCalls.filter((u) => u === '/tex/flaky.png').length).toBe(3);

      // And it recovers fully once the failure stops: a success clears the state.
      failing.delete('/tex/flaky.png');
      manager.getTexture('/tex/flaky.png');
      await vi.advanceTimersByTimeAsync(5);
      expect(manager.hasTexture('/tex/flaky.png')).toBe(true);
      // ... and a loaded texture is never re-requested from the miss path.
      loadCalls = [];
      manager.getTexture('/tex/flaky.png');
      expect(loadCalls).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops retrying a URL that keeps failing', async () => {
    const manager = await freshManager();
    failing.add('/tex/never.png');

    // Simulate the render loop hammering the same miss. Each iteration waits
    // long enough for the previous attempt to have failed and cleared itself
    // from the in-flight map — otherwise the in-flight guard alone would hide a
    // missing attempt cap and this test would pass without guarding anything.
    for (let i = 0; i < 20; i++) {
      manager.getTexture('/tex/never.png');
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    expect(
      loadCalls.filter((u) => u === '/tex/never.png').length,
      'a permanently-missing URL was retried more than the attempt cap allows — ' +
        'from the render loop that is a request storm at frame rate'
    ).toBeLessThanOrEqual(2);
  });
});

describe('TextureManager eviction', () => {
  it('frees textures outside the keep set but spares pinned ones', async () => {
    const manager = await freshManager();
    manager.pin(['/tex/core.png']);
    await manager.loadUrls(['/tex/core.png', '/tex/mapA.png', '/tex/stale.png']);

    const evicted = manager.evictExcept(['/tex/mapA.png']);

    expect(evicted).toBe(1);
    expect(manager.hasTexture('/tex/stale.png')).toBe(false);
    expect(manager.hasTexture('/tex/mapA.png'), 'the current map lost a texture').toBe(true);
    expect(manager.hasTexture('/tex/core.png'), 'a pinned core texture was evicted').toBe(true);
  });

  it('does nothing while under budget', async () => {
    vi.resetModules();
    vi.doMock('../utils/performanceTier', () => ({
      getCachedPerformanceSettings: () => ({
        generateMipmaps: false,
        textureBudgetMB: 4096, // far above anything this test loads
        maxConcurrentTextureLoads: MAX_CONCURRENT,
      }),
    }));
    const { textureManager } = await import('../utils/TextureManager');
    textureManager.clear();
    await textureManager.loadUrls(['/tex/a.png', '/tex/b.png']);

    expect(textureManager.evictExcept([])).toBe(0);
    expect(textureManager.hasTexture('/tex/a.png')).toBe(true);
    vi.doUnmock('../utils/performanceTier');
  });
});

it('tolerates a destroyed source in memory diagnostics and reloads it instead of returning it', async () => {
  const manager = await freshManager();
  const texture = await manager.loadTexture('/tex/dead.png', '/tex/dead.png');
  Object.defineProperty(texture, 'source', { value: null, configurable: true });
  expect(manager.getEstimatedMemoryMB()).toBe(0);
  expect(() => manager.evictExcept([])).not.toThrow();
  expect(manager.hasTexture('/tex/dead.png')).toBe(false);
  const replacement = await manager.loadTexture('/tex/dead.png', '/tex/dead.png');
  expect(replacement).not.toBe(texture);
  expect(replacement.source).toBeTruthy();
});

it('keeps shared texture sources alive when another alias is still in use', async () => {
  const { Assets } = await import('pixi.js');
  const manager = await freshManager();
  const shared = fakeTexture(1024, 1024);
  vi.mocked(Assets.load).mockResolvedValueOnce(shared).mockResolvedValueOnce(shared);
  await manager.loadTexture('old-alias', '/tex/shared.png');
  await manager.loadTexture('current-alias', '/tex/shared.png');
  expect(manager.getEstimatedMemoryMB()).toBe(4);
  expect(manager.evictExcept(['current-alias'])).toBe(0);
  expect(shared.destroy).not.toHaveBeenCalled();
  expect(Assets.unload).not.toHaveBeenCalled();
});

it('waits for eviction to finish before reloading a revisited map texture', async () => {
  const { Assets } = await import('pixi.js');
  const manager = await freshManager();
  let finish!: () => void;
  vi.mocked(Assets.unload).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      })
  );
  vi.mocked(Assets.load).mockResolvedValueOnce(fakeTexture(1024, 1024));
  const old = await manager.loadTexture('/tex/revisit.png', '/tex/revisit.png');
  manager.evictExcept([]);
  const calls = vi.mocked(Assets.load).mock.calls.length;
  const reload = manager.loadTexture('/tex/revisit.png', '/tex/revisit.png');
  await Promise.resolve();
  expect(vi.mocked(Assets.load).mock.calls).toHaveLength(calls);
  expect(old.destroy).not.toHaveBeenCalled(); // Assets owns disposal; no second destroy.
  finish();
  expect(await reload).not.toBe(old);
});

it('protects dynamic textures attached to the scene, then evicts them after detachment', async () => {
  const manager = await freshManager();
  const { Assets } = await import('pixi.js');
  await manager.loadUrls(['/tex/furniture.png', '/tex/old-map.png']);
  const furniture = manager.getTexture('/tex/furniture.png');
  const stage = { children: [{ visible: false, texture: furniture, children: [] }] };
  expect(manager.evictExcept([], stage as unknown as import('pixi.js').Container)).toBe(1);
  expect(manager.hasTexture('/tex/furniture.png')).toBe(true);
  expect(Assets.unload).not.toHaveBeenCalledWith('/tex/furniture.png');
  stage.children = [];
  // Add another texture to exceed the tiny budget again.
  await manager.loadUrls(['/tex/new-map.png']);
  expect(
    manager.evictExcept(['/tex/new-map.png'], stage as unknown as import('pixi.js').Container)
  ).toBe(1);
  expect(Assets.unload).toHaveBeenCalledWith('/tex/furniture.png');
});

it('stops waiting for a texture that never arrives, and draws it if it does', async () => {
  vi.useFakeTimers();
  try {
    const manager = await freshManager();
    const { BATCH_STALL_MS } = await import('../utils/TextureManager');
    let release = () => {};
    hanging.set('/tex/lost.png', new Promise((resolve) => (release = resolve)));
    const onLoaded = vi.fn();
    manager.onTextureLoaded(onLoaded);
    let done = false;
    void manager.loadUrls(['/tex/lost.png', '/tex/ok.png']).then(() => (done = true));

    await vi.advanceTimersByTimeAsync(BATCH_STALL_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(10);
    expect(done).toBe(true);
    expect(manager.hasTexture('/tex/ok.png')).toBe(true);

    release();
    await vi.advanceTimersByTimeAsync(1);
    expect(manager.hasTexture('/tex/lost.png')).toBe(true);
    expect(onLoaded).toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
