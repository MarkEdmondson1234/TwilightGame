import { startDiagnosticOperation, logTextureEviction } from './sessionDiagnostics';
/**
 * TextureManager - Handles PixiJS texture loading and caching (v8 compatible)
 *
 * Features:
 * - Async texture loading with Assets API
 * - Smooth linear scaling for hand-drawn artwork
 * - Batch loading with bounded concurrency
 * - Texture caching to avoid reloads
 * - Device-aware mipmap and memory policy
 * - Eviction of textures the current map does not need
 *
 * Usage:
 *   await textureManager.loadBatch(tileAssets);
 *   const texture = textureManager.getTexture(url);
 *
 * MEMORY NOTE: a texture costs width x height x 4 bytes of GPU memory no matter
 * how small the PNG is on disk, plus ~33% again if mipmaps are generated. That
 * arithmetic — not download size — is what has to fit inside a phone's budget.
 */

import { Assets, type Texture, type Container } from 'pixi.js';
import { getCachedPerformanceSettings } from './performanceTier';
import { debugLog } from './debugLog';
import { downloadInFlight } from './downloadAhead';
import { resolveTextureUrl, textureFileUrl } from './textureVariants';

/** Bytes per pixel for an RGBA texture. */
const BYTES_PER_PIXEL = 4;
/** Extra memory a full mipmap chain costs, as a multiplier. */
const MIPMAP_OVERHEAD = 1.33;
/** Give up on an on-demand URL after this many failures, so a render-loop miss cannot retry forever. */
const MAX_ON_DEMAND_ATTEMPTS = 2;
/** How long an exhausted URL waits before it may try again — a transient failure
 * (offline blip, aborted fetch during a map transition) recovers here instead of
 * leaving the sprite missing for the rest of the session (issue #107), while the
 * render loop still cannot storm a permanently-dead URL at frame rate. */
const ON_DEMAND_RETRY_COOLDOWN_MS = 30_000;
/** Stop waiting for a batch once nothing in it has arrived for this long. */
export const BATCH_STALL_MS = 15_000;

class TextureManager {
  private textures = new Map<string, Texture>();
  private loading = new Map<string, Promise<Texture>>();
  private urls = new Map<string, string>();
  private unloading = new Map<string, Promise<void>>();
  /** URLs that must never be evicted (player, UI, weather — needed on every map). */
  private pinned = new Set<string>();
  /** Failed on-demand attempts per URL, so a miss in the render loop cannot retry forever. */
  private attempts = new Map<string, number>();
  /** When a URL exhausted its attempts; after the cooldown it gets a fresh budget. */
  private exhaustedAt = new Map<string, number>();
  /** Subscribers notified when an on-demand texture arrives, so layers can re-render. */
  private loadListeners = new Set<() => void>();

  /**
   * Apply the device's texture policy to a freshly loaded texture.
   *
   * Linear scaling is mandatory for this game's hand-drawn art (never
   * nearest-neighbour). Mipmaps are optional and skipped on mobile, where the
   * extra ~33% is the difference between fitting in the memory budget and
   * having the tab killed.
   */
  /** Whether this device loads the @half siblings of player/NPC sprites and room backgrounds. */
  private halfResolutionSprites(): boolean {
    return getCachedPerformanceSettings().halfResolutionSprites;
  }

  /**
   * How many logical pixels each texture pixel stands for: 2 when this device
   * fetched the @half sibling of `url`, else 1. Anything that sizes a sprite
   * from `texture.width`/`height` must multiply by this, or a phone draws it
   * at half size.
   */
  getVariantScale(url: string): number {
    return resolveTextureUrl(url, this.halfResolutionSprites()) === url ? 1 : 2;
  }

  private applyPolicy(texture: Texture): Texture {
    texture.source.scaleMode = 'linear';
    texture.source.autoGenerateMipmaps = getCachedPerformanceSettings().generateMipmaps;
    return texture;
  }

  /** Estimated GPU memory of one texture, in bytes. */
  private textureBytes(texture: Texture): number {
    const source = texture.source;
    if (texture.destroyed || !source || source.destroyed) return 0;
    const { width, height } = source;
    const base = width * height * BYTES_PER_PIXEL;
    return getCachedPerformanceSettings().generateMipmaps ? base * MIPMAP_OVERHEAD : base;
  }

  private unloadUrl(url: string): Promise<void> {
    const existing = this.unloading.get(url);
    if (existing) return existing;
    const pending = Assets.unload(url)
      .catch(() => {
        // Already removed from the asset loader; never destroy a shared source twice.
      })
      .finally(() => {
        if (this.unloading.get(url) === pending) this.unloading.delete(url);
      });
    this.unloading.set(url, pending);
    return pending;
  }

  private cached(key: string): Texture | undefined {
    const texture = this.textures.get(key);
    if (texture && (texture.destroyed || !texture.source || texture.source.destroyed)) {
      this.textures.delete(key);
      void this.unloadUrl(this.urls.get(key) ?? key);
      this.urls.delete(key);
      return undefined;
    }
    return texture;
  }

  /**
   * Load a single texture asynchronously
   * All textures use linear (smooth) scaling for hand-drawn artwork
   */
  async loadTexture(key: string, url: string): Promise<Texture> {
    // Return cached texture if already loaded
    const cached = this.cached(key);
    if (cached) return cached;

    // Return existing promise if already loading
    if (this.loading.has(key)) {
      return this.loading.get(key)!;
    }

    // The URL actually fetched may be a smaller device variant of the logical
    // one (utils/textureVariants.ts). The key stays logical, so every caller
    // keeps asking for the URL it knows.
    let fetchUrl = textureFileUrl(url, this.halfResolutionSprites());

    // Start loading
    const promise = (async () => {
      await this.unloading.get(fetchUrl);
      await downloadInFlight(fetchUrl);
      const original = resolveTextureUrl(url, this.halfResolutionSprites());
      if (fetchUrl === original) return Assets.load<Texture>(fetchUrl);
      return Assets.load<Texture>(fetchUrl).catch(() => {
        // The WebP copy is only a smaller download; the PNG is always there.
        fetchUrl = original;
        return Assets.load<Texture>(original);
      });
    })()
      .then((texture) => {
        this.applyPolicy(texture);

        // Cache texture
        this.textures.set(key, texture);
        this.urls.set(key, fetchUrl);
        this.loading.delete(key);

        return texture;
      })
      .catch((error) => {
        console.error(`[TextureManager] Failed to load ${key}:`, error);
        this.loading.delete(key);
        throw error;
      });

    this.loading.set(key, promise);
    return promise;
  }

  /**
   * Batch load multiple textures.
   *
   * Concurrency is bounded by the device's performance settings. The previous
   * implementation started every request in the same tick — 434 of them at
   * startup — which mobile WebKit responds to by terminating requests with
   * "TypeError: Load failed". Each texture is still loaded independently, so
   * one corrupt file cannot fail the batch.
   */
  async loadBatch(
    assets: Record<string, string>,
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const urls = [...new Set(Object.values(assets))];
    await this.loadUrls(urls, onProgress);
  }

  /**
   * Load a list of URLs (keyed by URL) with bounded concurrency.
   * Returns once every URL has either loaded or definitively failed — or once
   * the batch has stalled: a request that never settles (a phone changing
   * networks) otherwise held the player on the black loading screen for good.
   * The rest keep loading, and layers re-render as they arrive.
   */
  async loadUrls(
    urls: string[],
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const pending = urls.filter((url) => !this.cached(url));
    const total = pending.length;
    if (total === 0) {
      onProgress?.(0, 0);
      return;
    }

    const limit = getCachedPerformanceSettings().maxConcurrentTextureLoads;
    debugLog('TextureManager', `Loading ${total} textures (max ${limit} at a time)...`);
    const startTime = performance.now();

    let cursor = 0;
    let loadedCount = 0;
    const failures: Array<{ url: string; reason: unknown }> = [];

    let stalled = false;
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    let giveUp = (): void => {};
    const stall = new Promise<void>((resolve) => {
      giveUp = () => {
        stalled = true;
        resolve();
      };
    });
    const restartStallTimer = (): void => {
      clearTimeout(stallTimer);
      if (!stalled) stallTimer = setTimeout(giveUp, BATCH_STALL_MS);
    };

    // Fixed pool of workers pulling from a shared cursor. Simpler than chunking
    // and it keeps every worker busy when load times vary wildly (a 4KB icon
    // and a 1MB background are in the same queue).
    const worker = async (): Promise<void> => {
      while (cursor < pending.length) {
        const url = pending[cursor++]!;
        try {
          await this.loadTexture(url, url);
          if (stalled) this.loadListeners.forEach((listener) => listener());
        } catch (reason) {
          failures.push({ url, reason });
        }
        loadedCount++;
        if (stalled) continue;
        restartStallTimer();
        onProgress?.(loadedCount, total);
      }
    };

    const finishDiagnostic = startDiagnosticOperation('texture_batch');
    try {
      restartStallTimer();
      await Promise.race([
        Promise.all(Array.from({ length: Math.min(limit, total) }, worker)),
        stall,
      ]);
      finishDiagnostic(failures.length === 0 && !stalled);
    } catch (error) {
      finishDiagnostic(false);
      throw error;
    } finally {
      clearTimeout(stallTimer);
    }

    if (stalled) {
      console.warn(
        `[TextureManager] ${loadedCount}/${total} textures after ${BATCH_STALL_MS}ms without progress — continuing without the rest`
      );
      return;
    }

    const loadTime = (performance.now() - startTime).toFixed(0);
    const loaded = total - failures.length;

    if (failures.length > 0) {
      console.warn(
        `[TextureManager] ${loaded}/${total} textures loaded in ${loadTime}ms — ${failures.length} failed (game continues with fallback sprites)`
      );
      failures.forEach(({ url, reason }) => {
        console.warn(`[TextureManager] Failed: ${url}`, reason);
      });
    } else {
      debugLog(
        'TextureManager',
        `✓ Loaded ${loaded} textures in ${loadTime}ms (${this.getEstimatedMemoryMB().toFixed(0)}MB resident)`
      );
    }
  }

  /**
   * Upload only decoded sources for this map. Pixi 8.14's getGlSource creates
   * on a miss, so peek at its per-context table to skip sources already drawn
   * and count actual uploads. If that internal layout changes, fall back to
   * normal first-draw uploads. Never retain a second cache across unloads.
   */
  async warmTextures(
    urls: readonly string[],
    renderer?: { gl?: Pick<WebGLRenderingContext, 'isContextLost' | 'texImage2D'>; texture?: unknown },
    cancelled: () => boolean = () => false
  ): Promise<void> {
    const gl = renderer?.gl;
    const system = renderer?.texture as
      | { _glTextures?: Record<number, unknown>; initSource?: (source: Texture['source']) => void }
      | undefined;
    if (
      typeof gl?.texImage2D !== 'function' ||
      typeof gl.isContextLost !== 'function' ||
      typeof system?.initSource !== 'function' ||
      !system._glTextures ||
      typeof requestAnimationFrame !== 'function'
    ) {
      return;
    }

    let finish: ReturnType<typeof startDiagnosticOperation> | undefined;
    let uploaded = 0;
    let batch = 0;
    let started = performance.now();
    try {
      for (const url of urls) {
        const source = this.cached(url)?.source;
        if (!source || system._glTextures[source.uid]) continue;

        // Bound both cheap batches and expensive uploads on slower devices.
        if (batch >= 8 || (batch > 0 && performance.now() - started >= 6)) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          batch = 0;
          started = performance.now();
        }
        if (cancelled() || gl.isContextLost()) {
          finish?.(false, uploaded);
          return;
        }
        // Pixi may have drawn or released the source during the yield.
        if (source.destroyed || system._glTextures[source.uid]) continue;
        finish ??= startDiagnosticOperation('texture_warmup');
        system.initSource(source);
        uploaded++;
        batch++;
      }
      finish?.(true, uploaded);
    } catch {
      // A lost context or partial renderer must never strand the loading screen.
      finish?.(false, uploaded);
    }
  }

  /**
   * Ask for a texture without waiting for it.
   *
   * This is the safety net for per-map prefetching: layers resolve textures
   * synchronously via getTexture() and skip drawing on a miss, so any URL the
   * prefetch failed to predict — a `getImage()` resolver, a seasonal variant, a
   * placed item — would otherwise render as nothing, permanently. Calling this
   * on the miss path means the worst case is the sprite appearing a frame or
   * two late instead of never.
   *
   * Safe to call every frame: already-loaded, in-flight and repeatedly-failed
   * URLs all return immediately (a cooled-down URL re-arms at most once per
   * cooldown window, so the render loop still costs nothing per frame).
   */
  requestTexture(url: string | undefined | null): void {
    if (!url) return;
    if (this.cached(url) || this.loading.has(url)) return;

    let attempts = this.attempts.get(url) ?? 0;
    if (attempts >= MAX_ON_DEMAND_ATTEMPTS) {
      // Retry budget exhausted. Not forever, though: once the cooldown elapses the
      // URL gets a fresh budget, so a transient failure recovers without the
      // render loop ever retry-storming (issue #107).
      const exhaustedAt = this.exhaustedAt.get(url);
      if (exhaustedAt !== undefined && Date.now() - exhaustedAt < ON_DEMAND_RETRY_COOLDOWN_MS) {
        return;
      }
      attempts = 0;
      this.exhaustedAt.delete(url);
    }
    this.attempts.set(url, attempts + 1);

    this.loadTexture(url, url)
      .then(() => {
        this.attempts.delete(url);
        this.exhaustedAt.delete(url);
        this.loadListeners.forEach((listener) => listener());
      })
      .catch(() => {
        // loadTexture already logged it; the attempt counter stops the retry storm.
        if ((this.attempts.get(url) ?? 0) >= MAX_ON_DEMAND_ATTEMPTS) {
          this.exhaustedAt.set(url, Date.now());
        }
      });
  }

  /**
   * Subscribe to on-demand texture arrivals. Returns an unsubscribe function.
   */
  onTextureLoaded(listener: () => void): () => void {
    this.loadListeners.add(listener);
    return () => this.loadListeners.delete(listener);
  }

  /**
   * Get a cached texture by URL. Returns undefined if not loaded.
   *
   * A miss also schedules the load. That side effect is deliberate and is what
   * makes per-map prefetching safe: every layer resolves textures through here
   * and skips drawing when it gets undefined, so without it any URL the
   * prefetch did not predict — a getImage() resolver, a just-planted crop, a
   * newly placed item — would render as nothing for the rest of the session.
   * With it, the worst case is a sprite appearing a frame or two late.
   *
   * Cheap to call from a render loop: requestTexture() returns immediately for
   * URLs that are loaded, in flight, or cooling down after exhausting their
   * retry budget. Use hasTexture() when you want a pure presence check with
   * no loading.
   */
  getTexture(url: string): Texture | undefined {
    const texture = this.cached(url);
    if (!texture) this.requestTexture(url);
    return texture;
  }

  /**
   * Check if texture is loaded
   */
  hasTexture(url: string): boolean {
    return !!this.cached(url);
  }

  /**
   * Mark URLs as never-evictable. Used for the core set (player, weather, UI,
   * inventory icons) which every map needs regardless of where you are.
   */
  pin(urls: Iterable<string>): void {
    for (const url of urls) this.pinned.add(url);
  }

  /** Estimated resident GPU texture memory, in MB. */
  getEstimatedMemoryMB(): number {
    let bytes = 0;
    const sources = new Set();
    for (const texture of this.textures.values()) {
      if (!texture.source || sources.has(texture.source)) continue;
      sources.add(texture.source);
      bytes += this.textureBytes(texture);
    }
    return bytes / (1024 * 1024);
  }

  /**
   * Free textures that are neither pinned nor in `keep`, but only once the
   * budget is actually exceeded — evicting early just causes a reload on the
   * next map change.
   *
   * MUST be called after the layers have rebuilt for the new map. Destroying a
   * texture that a live sprite still points at is the same class of bug as
   * destroying an assigned mask: the crash surfaces later, somewhere else.
   */
  evictExcept(keep: Iterable<string>, stage?: Container): number {
    const budgetMB = getCachedPerformanceSettings().textureBudgetMB;
    if (this.getEstimatedMemoryMB() <= budgetMB) return 0;

    const keepSet = new Set(keep);
    let freedBytes = 0;
    let evicted = 0;
    const protectedSources = new Set(
      [...this.textures]
        .filter(
          ([key]) =>
            keepSet.has(key) ||
            keepSet.has(this.urls.get(key) ?? key) ||
            this.pinned.has(key) ||
            this.pinned.has(this.urls.get(key) ?? key)
        )
        .map(([, texture]) => texture.source)
    );
    // The map manifest cannot predict dynamic furniture, decorations or textures
    // retained by a layer during async loading. Include hidden sprites: they can
    // become visible again without acquiring a new texture.
    const protectScene = (node: Container): void => {
      const texture = (node as Container & { texture?: Texture }).texture;
      if (texture?.source) protectedSources.add(texture.source);
      for (const child of node.children) protectScene(child);
    };
    if (stage) protectScene(stage);
    const releasedSources = new Set();

    for (const [url, texture] of this.textures) {
      if (texture.source && protectedSources.has(texture.source)) continue;
      const source = texture.source;
      const bytes = source && !releasedSources.has(source) ? this.textureBytes(texture) : 0;
      if (source) releasedSources.add(source);
      void this.unloadUrl(this.urls.get(url) ?? url);
      this.textures.delete(url);
      this.urls.delete(url);
      freedBytes += bytes;
      evicted++;
    }

    if (evicted > 0) {
      debugLog(
        'TextureManager',
        `Evicted ${evicted} textures (${(freedBytes / 1024 / 1024).toFixed(0)}MB freed, ${this.getEstimatedMemoryMB().toFixed(0)}MB resident, budget ${budgetMB}MB)`
      );
      // Sentry timeline for issue #107: pink-square reports need the eviction
      // context to be confirmable (or dismissible) from production data.
      logTextureEviction(evicted, freedBytes / 1024 / 1024, this.getEstimatedMemoryMB());
    }
    return evicted;
  }

  /**
   * Get cache statistics
   */
  getStats(): { loaded: number; loading: number; memoryMB: number } {
    return {
      loaded: this.textures.size,
      loading: this.loading.size,
      memoryMB: this.getEstimatedMemoryMB(),
    };
  }

  /**
   * Check if any textures are still loading
   */
  isLoading(): boolean {
    return this.loading.size > 0;
  }

  /**
   * Wait for all pending textures to finish loading
   */
  async waitForAllLoaded(): Promise<void> {
    if (this.loading.size === 0) return;
    await Promise.allSettled(this.loading.values());
  }

  /**
   * Clear all cached textures
   * WARNING: Only use for testing/hot-reload
   */
  clear(): void {
    this.textures.clear();
    this.loading.clear();
    this.urls.clear();
    this.pinned.clear();
    this.attempts.clear();
    this.exhaustedAt.clear();
    debugLog('TextureManager', 'Cache cleared');
  }

  /**
   * Preload specific textures before they're needed
   * Useful for lazy loading map-specific assets
   */
  async preload(urls: string[]): Promise<void> {
    await this.loadUrls(urls);
  }
}

// Singleton instance
export const textureManager = new TextureManager();
