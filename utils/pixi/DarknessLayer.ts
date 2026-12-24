/**
 * DarknessLayer - Global darkness overlay with torch lighting for caves/mines
 *
 * Adds a semi-transparent dark overlay to create atmosphere:
 * - Caves/Mines: 40% darkness during day, 60% at night
 * - Forests: 20-30% during day (varies by season), 50-60% at night
 *
 * LIGHTING SYSTEM
 * ---------------
 * Renders everything to an offscreen Canvas2D using `destination-out` compositing
 * to punch smooth radial gradient holes in the darkness. The result is uploaded
 * to a single PIXI.Sprite each frame — no PixiJS blend mode quirks.
 *
 * Each torch has independent organic flicker driven by layered sine waves
 * (cheap Perlin-like noise) affecting radius, intensity, and position jitter.
 * This produces natural, fire-like variation rather than mechanical toggling.
 *
 * A separate warm amber glow container (additive blend) sits above the darkness
 * to give torch-lit areas a warm colour cast, also flickering per-torch.
 */

import * as PIXI from 'pixi.js';
import { Season, TimeOfDay, TimeManager } from '../TimeManager';
import { Z_WEATHER_TINT } from '../../zIndex';
import { TILE_SIZE } from '../../constants';
import { debugLog } from '../debugLog';
import { performanceMonitor } from '../PerformanceMonitor';

/** Light source descriptor — passed from the renderer to describe each active light */
export interface LightSource {
  x: number; // Tile X
  y: number; // Tile Y
  radius?: number; // Light radius in pixels (default: TORCH_LIGHT_RADIUS)
  color?: number; // Glow tint hex (default: GLOW_COLOR)
  intensity?: number; // Base brightness 0-1 (default: 1.0)
  flickerAmount?: number; // Flicker intensity 0-1 (default: FLICKER_INTENSITY_RANGE)
  offsetX?: number; // Horizontal offset in tile units
  offsetY?: number; // Vertical offset in tile units for glow origin (negative = up, for tall sprites)
}

// Darkness multipliers for each time of day
const TIME_OF_DAY_MULTIPLIERS: Record<TimeOfDay, number> = {
  [TimeOfDay.DAY]: 1.0,
  [TimeOfDay.DAWN]: 1.4,
  [TimeOfDay.DUSK]: 1.4,
  [TimeOfDay.NIGHT]: 2.0,
};

// Darkness configuration by color scheme
const DARKNESS_CONFIG: Record<
  string,
  {
    baseDarkness: number;
    nightMultiplier: number;
    seasonModifiers?: Record<string, number>;
    /** Override final darkness for specific times of day, bypassing baseDarkness * multiplier */
    timeOfDayOverrides?: Partial<Record<TimeOfDay, number>>;
    /**
     * When set, darkness ignores season/TimeOfDay entirely and is a hard on/off cut at
     * TimeManager.isFixedNightWindow's fixed 9pm-6am clock window: this value at night,
     * 0 otherwise. Use this to stay in lockstep with a paired night-only background image
     * that swaps on the same fixed window rather than the seasonal dawn/dusk/night
     * boundaries (which can disagree with it - e.g. Summer's 5am sunrise).
     */
    fixedNightValue?: number;
  }
> = {
  cave: {
    baseDarkness: 0.4,
    nightMultiplier: 1.5,
  },
  forest: {
    baseDarkness: 0.25,
    nightMultiplier: 2.0,
    seasonModifiers: {
      [Season.SUMMER]: 0.2,
      [Season.SPRING]: 0.25,
      [Season.AUTUMN]: 0.3,
      [Season.WINTER]: 0.22,
    },
  },
  village: {
    baseDarkness: 0,
    nightMultiplier: 2.0,
    timeOfDayOverrides: {
      [TimeOfDay.DAY]: 0,
      [TimeOfDay.DAWN]: 0.15,
      [TimeOfDay.DUSK]: 0.15,
      [TimeOfDay.NIGHT]: 0.4,
    },
  },
  outdoor: {
    baseDarkness: 0,
    nightMultiplier: 2.0,
    timeOfDayOverrides: {
      [TimeOfDay.DAY]: 0,
      [TimeOfDay.DAWN]: 0.15,
      [TimeOfDay.DUSK]: 0.15,
      [TimeOfDay.NIGHT]: 0.4,
    },
  },
  bear_cave: {
    baseDarkness: 0,
    nightMultiplier: 2.0,
    timeOfDayOverrides: {
      [TimeOfDay.DAY]: 0,
      [TimeOfDay.DAWN]: 0.15,
      [TimeOfDay.DUSK]: 0.15,
      [TimeOfDay.NIGHT]: 0.4,
    },
  },
  // Milder than village/outdoor - pairs with a purpose-painted night background image
  // (seaSide), so the overlay only needs to tint characters, not re-darken the art.
  // Uses fixedNightValue (not timeOfDayOverrides) so it stays in lockstep with the
  // night background's own fixed 9pm-6am swap, regardless of season.
  seaside: {
    baseDarkness: 0,
    nightMultiplier: 2.0,
    fixedNightValue: 0.3,
  },
};

const MAX_DARKNESS = 0.7;
export const DEFAULT_DARKNESS_COLOR = 0x241e3b;
/**
 * For places darker than night. The usual purple, laid on this thickly, is a fog
 * that hides walls and floor alike; near-black dims them and leaves them distinct.
 */
const PITCH_COLOR = 0x07060d;
const PITCH_FROM = 0.6;

// Darkness transition — linear lerp per 50ms tick
// Step size chosen so a typical Day→Night transition (~0.25 change) takes ~3 seconds
const DARKNESS_LERP_STEP = 0.004;

// Torch light settings
const TORCH_LIGHT_RADIUS = TILE_SIZE * 3.5;

// Flicker noise settings — layered sine waves for organic fire-like variation
const FLICKER_TICK_MS = 50; // ~20 fps for flicker updates (plenty smooth)
const FLICKER_RADIUS_RANGE = 0.12; // ±12% radius variation
const FLICKER_INTENSITY_RANGE = 0.15; // ±15% intensity (centre alpha) variation
const FLICKER_JITTER_PX = 2.5; // ±2.5px position wobble

// Warm glow settings
const GLOW_COLOR = 0xffa54f;
const GLOW_BASE_ALPHA = 0.12;
const GRADIENT_TEXTURE_SIZE = 128;

// Margin (px) added to each edge of the offscreen canvas to prevent edge clipping
const CANVAS_MARGIN = 100;

/**
 * Resolution of the offscreen darkness canvas relative to the viewport.
 *
 * The canvas is nothing but a flat fill with soft radial holes, which looks the
 * same drawn at a quarter of the size and scaled up, and it is re-uploaded to
 * the GPU (a full texImage2D) on every camera frame while any light is on
 * screen. At 1366×904 that was a 7.7 MB upload per frame; at 0.25 it is 0.5 MB.
 * Tier-dependent — see utils/performanceTier.ts (mobile gets the smallest).
 */
export const DEFAULT_DARKNESS_COMPOSITE_SCALE = 0.5;

// ─── Per-torch flicker state ──────────────────────────────────────────────────

interface TorchFlicker {
  /** Random phase offsets so each torch flickers independently */
  phaseA: number;
  phaseB: number;
  phaseC: number;
  /** Current computed values (updated every tick) */
  radiusScale: number; // Multiplier around 1.0
  intensity: number; // Multiplier around 1.0 (affects gradient centre alpha)
  jitterX: number; // Pixel offset
  jitterY: number; // Pixel offset
  /** Per-light overrides (from LightSource) */
  baseRadius: number; // Pixel radius for this light
  glowColor: number; // Glow tint for this light
  baseIntensity: number; // Base brightness for this light
  flickerRange: number; // Flicker intensity range for this light
}

/**
 * Cheap layered sine noise — three incommensurate frequencies summed and normalised to [-1, 1].
 * Each torch gets unique phase offsets so they drift independently.
 */
function flickerNoise(t: number, phaseA: number, phaseB: number, phaseC: number): number {
  return (
    Math.sin(t * 3.7 + phaseA) * 0.5 +
    Math.sin(t * 7.3 + phaseB) * 0.3 +
    Math.sin(t * 13.1 + phaseC) * 0.2
  );
}

function hexToRGB(hex: number): string {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return `rgb(${r},${g},${b})`;
}

function createGlowGradientTexture(): PIXI.Texture {
  const size = GRADIENT_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255,255,255,1.0)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  gradient.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return PIXI.Texture.from(canvas);
}

// ─── DarknessLayer class ──────────────────────────────────────────────────────

export class DarknessLayer {
  private container: PIXI.Container;
  private darknessSprite: PIXI.Sprite;
  private darknessTexture: PIXI.Texture | null = null;

  private offCanvas: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;

  private glowContainer: PIXI.Container;
  private glowSprites: PIXI.Sprite[] = [];
  private glowTexture: PIXI.Texture | null = null;

  // Per-torch flicker state
  private torchFlickers: TorchFlicker[] = [];
  private flickerTimer: ReturnType<typeof setInterval> | null = null;
  private flickerTime = 0;

  // Torch positions in screen space (updated every camera frame)
  private torchScreenPositions: { x: number; y: number }[] = [];

  // Screen pixels per world pixel (zoom × room tile scale) — scales radius and jitter
  private currentZoom = 1;

  // State tracking
  private currentDarkness = 0;
  private targetDarkness = 0;
  private transitionTimer: ReturnType<typeof setInterval> | null = null;
  private viewportWidth = 0;
  private viewportHeight = 0;
  private lastColorScheme = '';
  private lastTimeOfDay = '';
  private darknessColor: number = DEFAULT_DARKNESS_COLOR;
  private fixedDarkness = false;
  private hasLights = false;
  private compositeScale = DEFAULT_DARKNESS_COMPOSITE_SCALE;
  private lastCompositeAt = 0;

  constructor(color?: number, compositeScale = DEFAULT_DARKNESS_COMPOSITE_SCALE) {
    if (color !== undefined) this.darknessColor = color;
    this.compositeScale = compositeScale;

    this.container = new PIXI.Container();
    this.container.zIndex = Z_WEATHER_TINT;

    this.darknessSprite = new PIXI.Sprite();
    this.darknessSprite.x = -CANVAS_MARGIN;
    this.darknessSprite.y = -CANVAS_MARGIN;
    this.container.addChild(this.darknessSprite);

    this.offCanvas = document.createElement('canvas');
    this.offCtx = this.offCanvas.getContext('2d')!;

    this.glowContainer = new PIXI.Container();
    this.glowContainer.zIndex = Z_WEATHER_TINT + 1;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  update(
    colorScheme: string,
    season: Season | string,
    timeOfDay: TimeOfDay | string,
    hour: number,
    viewportWidth: number,
    viewportHeight: number,
    instant = false,
    /** The map's own darkness, whatever the hour (MapDefinition.darkness). */
    fixedDarkness?: number
  ): void {
    const config = DARKNESS_CONFIG[colorScheme];

    if (!config) {
      if (this.darknessSprite.visible) {
        debugLog('DarknessLayer', `No config for '${colorScheme}', hiding overlay`);
      }
      this.darknessSprite.visible = false;
      this.currentDarkness = 0;
      this.targetDarkness = 0;
      this.lastColorScheme = colorScheme;
      // Lights are left alone: a lit room with no darkness (candles in the magic
      // shop) still shows their warm glow, and updateLights() clears them when a
      // map has none. Clearing here dropped the glow until the camera next moved.
      return;
    }

    this.fixedDarkness = fixedDarkness !== undefined;
    let darkness: number;
    if (fixedDarkness !== undefined) {
      darkness = fixedDarkness;
    } else if (config.fixedNightValue !== undefined) {
      darkness = TimeManager.isFixedNightWindow(hour) ? config.fixedNightValue : 0;
    } else {
      let baseDarkness = config.baseDarkness;
      if (config.seasonModifiers?.[season] !== undefined) {
        baseDarkness = config.seasonModifiers[season];
      }

      const todOverride = config.timeOfDayOverrides?.[timeOfDay as TimeOfDay];
      const todMultiplier = TIME_OF_DAY_MULTIPLIERS[timeOfDay as TimeOfDay] ?? 1.0;
      darkness =
        todOverride !== undefined
          ? todOverride
          : Math.min(baseDarkness * todMultiplier, MAX_DARKNESS);
    }

    const sizeChanged =
      viewportWidth !== this.viewportWidth || viewportHeight !== this.viewportHeight;
    const schemeChanged = colorScheme !== this.lastColorScheme;
    const timeChanged = timeOfDay !== this.lastTimeOfDay;

    if (darkness === this.targetDarkness && !sizeChanged && !schemeChanged && !timeChanged) {
      return;
    }

    if (schemeChanged || timeChanged || Math.abs(darkness - this.targetDarkness) > 0.01) {
      debugLog(
        'DarknessLayer',
        `scheme=${colorScheme} season=${season} tod=${timeOfDay} darkness=${(darkness * 100).toFixed(0)}%`
      );
    }

    this.targetDarkness = darkness;

    // On map transitions, snap immediately rather than lerping
    if (instant) {
      this.currentDarkness = darkness;
      this._stopTransitionTicker();
    }

    // Ensure continuous lerp updates when flicker timer isn't running (no lights on screen)
    if (this.targetDarkness !== this.currentDarkness && !this.flickerTimer) {
      this._startTransitionTicker();
    }
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.lastColorScheme = colorScheme;
    this.lastTimeOfDay = String(timeOfDay);

    if (sizeChanged) {
      this.offCanvas.width = Math.ceil((viewportWidth + CANVAS_MARGIN * 2) * this.compositeScale);
      this.offCanvas.height = Math.ceil((viewportHeight + CANVAS_MARGIN * 2) * this.compositeScale);
      // The sprite covers the viewport at full size whatever the canvas resolution.
      this.darknessSprite.scale.set(1 / this.compositeScale);
    }

    this._compositeDarkness();
  }

  /**
   * Follow a window resize. The overlay is composited into an offscreen canvas
   * sized to the viewport; left at the old size after a resize, the newly
   * revealed strip of screen stays undarkened (a visible "frame" at night).
   */
  resize(viewportWidth: number, viewportHeight: number): void {
    if (viewportWidth === this.viewportWidth && viewportHeight === this.viewportHeight) return;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.offCanvas.width = Math.ceil((viewportWidth + CANVAS_MARGIN * 2) * this.compositeScale);
    this.offCanvas.height = Math.ceil((viewportHeight + CANVAS_MARGIN * 2) * this.compositeScale);
    this.darknessSprite.scale.set(1 / this.compositeScale);
    this._compositeDarkness();
  }

  /**
   * @param tileSize On-screen size of one tile before zoom. TILE_SIZE on tiled
   *   maps; background rooms scale their grid, and the lights (radius included)
   *   scale with it so a candle stays on its flame at any window size.
   */
  updateLights(
    lightSources: LightSource[],
    cameraX: number,
    cameraY: number,
    zoom = 1,
    tileSize = TILE_SIZE
  ): void {
    const hasLightSources = lightSources.length > 0;
    const hadLights = this.hasLights;
    this.hasLights = hasLightSources;
    this.currentZoom = zoom * (tileSize / TILE_SIZE);

    // Convert tile world coordinates to screen-pixel coordinates.
    // The DarknessLayer container has scale 1/zoom to counteract the stage zoom,
    // so its local coordinates ARE screen pixels. We must apply zoom here so
    // the glow tracks the zoomed sprite position rather than the unzoomed one.
    this.torchScreenPositions = lightSources.map((ls) => ({
      x: ((ls.x + 0.5 + (ls.offsetX ?? 0)) * tileSize - cameraX) * zoom,
      y: ((ls.y + 0.5 + (ls.offsetY ?? 0)) * tileSize - cameraY) * zoom,
    }));

    // Ensure we have flicker state for each light (with per-light config)
    this._syncFlickerPool(lightSources);

    if (hasLightSources) {
      this._compositeDarkness();
      this._updateGlowSprites();
      if (!this.flickerTimer) this._startFlicker();
    } else {
      this._clearLights();
      if (hadLights) this._compositeDarkness();
    }
  }

  updateCamera(_cameraX: number, _cameraY: number): void {
    // Darkness overlay is viewport-fixed — intentionally no-op
  }

  hide(): void {
    this.darknessSprite.visible = false;
    this.currentDarkness = 0;
    this.targetDarkness = 0;
    this._stopTransitionTicker();
    this._clearLights();
  }

  getContainer(): PIXI.Container {
    return this.container;
  }
  getGlowContainer(): PIXI.Container {
    return this.glowContainer;
  }
  getCurrentDarkness(): number {
    return this.currentDarkness;
  }
  getColor(): number {
    return this.darknessColor;
  }

  setColor(color: number): void {
    this.darknessColor = color;
    this.viewportWidth = 0;
  }

  destroy(): void {
    this._stopFlicker();
    this._stopTransitionTicker();
    this.darknessSprite.destroy();
    if (this.darknessTexture) {
      this.darknessTexture.destroy(true);
      this.darknessTexture = null;
    }
    this._destroyGlowSprites();
    if (this.glowTexture) {
      this.glowTexture.destroy(true);
      this.glowTexture = null;
    }
    this.glowContainer.destroy();
    this.container.destroy();
  }

  // ─── Private: Per-torch flicker noise ───────────────────────────────────────

  /**
   * Ensure the flicker pool matches the torch count.
   * New torches get random phase offsets so they start at different points in the noise cycle.
   */
  private _syncFlickerPool(sources: LightSource[]): void {
    const count = sources.length;
    while (this.torchFlickers.length < count) {
      this.torchFlickers.push({
        phaseA: Math.random() * Math.PI * 2,
        phaseB: Math.random() * Math.PI * 2,
        phaseC: Math.random() * Math.PI * 2,
        radiusScale: 1.0,
        intensity: 1.0,
        jitterX: 0,
        jitterY: 0,
        baseRadius: TORCH_LIGHT_RADIUS,
        glowColor: GLOW_COLOR,
        baseIntensity: 1.0,
        flickerRange: FLICKER_INTENSITY_RANGE,
      });
    }
    // Trim surplus (if lights were removed)
    if (this.torchFlickers.length > count) {
      this.torchFlickers.length = count;
    }
    // Update per-light config from sources
    for (let i = 0; i < count; i++) {
      const src = sources[i];
      const f = this.torchFlickers[i];
      f.baseRadius = src.radius ?? TORCH_LIGHT_RADIUS;
      f.glowColor = src.color ?? GLOW_COLOR;
      f.baseIntensity = src.intensity ?? 1.0;
      f.flickerRange = src.flickerAmount ?? FLICKER_INTENSITY_RANGE;
    }
  }

  /**
   * Advance flicker time and recompute per-torch noise values.
   */
  private _tickFlicker(): void {
    this.flickerTime += FLICKER_TICK_MS / 1000; // Convert to seconds for sine frequencies

    for (const f of this.torchFlickers) {
      const t = this.flickerTime;

      // Radius: layered sine noise scaled to ±FLICKER_RADIUS_RANGE
      f.radiusScale = 1.0 + flickerNoise(t, f.phaseA, f.phaseB, f.phaseC) * FLICKER_RADIUS_RANGE;

      // Intensity: different phase combination so it doesn't correlate perfectly with radius
      f.intensity = 1.0 + flickerNoise(t * 1.3, f.phaseB, f.phaseC, f.phaseA) * f.flickerRange;

      // Position jitter: two independent noise channels for X and Y
      f.jitterX = flickerNoise(t * 0.9, f.phaseC, f.phaseA, f.phaseB) * FLICKER_JITTER_PX;
      f.jitterY =
        flickerNoise(t * 1.1, f.phaseA + 1, f.phaseB + 2, f.phaseC + 3) * FLICKER_JITTER_PX;
    }
  }

  // ─── Private: Canvas2D compositing ──────────────────────────────────────────

  private _compositeDarkness(): void {
    // Lerp currentDarkness toward target for smooth time-of-day transitions
    if (this.currentDarkness !== this.targetDarkness) {
      const diff = this.targetDarkness - this.currentDarkness;
      if (Math.abs(diff) < 0.001) {
        this.currentDarkness = this.targetDarkness;
      } else {
        this.currentDarkness += Math.sign(diff) * Math.min(Math.abs(diff), DARKNESS_LERP_STEP);
      }
    }

    if (this.currentDarkness <= 0) {
      this.darknessSprite.visible = false;
      return;
    }

    const w = this.offCanvas.width;
    const h = this.offCanvas.height;
    const ctx = this.offCtx;

    this.lastCompositeAt = performance.now();
    const k = this.compositeScale;

    // 1. Fill with darkness colour at darkness alpha
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = this.currentDarkness;
    ctx.fillStyle = hexToRGB(
      this.targetDarkness > PITCH_FROM && this.fixedDarkness ? PITCH_COLOR : this.darknessColor
    );
    ctx.fillRect(0, 0, w, h);

    // 2. Punch light holes — per-torch radius, intensity, and position jitter
    if (this.hasLights && this.torchScreenPositions.length > 0) {
      ctx.globalCompositeOperation = 'destination-out';

      for (let i = 0; i < this.torchScreenPositions.length; i++) {
        const pos = this.torchScreenPositions[i];
        const f = this.torchFlickers[i];
        if (!f) continue;

        const radius = f.baseRadius * f.radiusScale * this.currentZoom * k;
        const cx = (pos.x + CANVAS_MARGIN + f.jitterX * this.currentZoom) * k;
        const cy = (pos.y + CANVAS_MARGIN + f.jitterY * this.currentZoom) * k;
        if (cx < -radius || cy < -radius || cx > w + radius || cy > h + radius) continue;

        // Intensity affects the centre alpha of the gradient
        const centreAlpha = Math.min(f.intensity * f.baseIntensity, 1.0);
        const midAlpha = (0.85 * centreAlpha).toFixed(3);
        const halfAlpha = (0.5 * centreAlpha).toFixed(3);
        const edgeAlpha = (0.2 * centreAlpha).toFixed(3);

        ctx.globalAlpha = 1.0;
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        gradient.addColorStop(0, `rgba(0,0,0,${centreAlpha})`);
        gradient.addColorStop(0.25, `rgba(0,0,0,${midAlpha})`);
        gradient.addColorStop(0.5, `rgba(0,0,0,${halfAlpha})`);
        gradient.addColorStop(0.75, `rgba(0,0,0,${edgeAlpha})`);
        gradient.addColorStop(1, 'rgba(0,0,0,0.0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Upload canvas to PixiJS texture
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;

    performanceMonitor.count('darknessUploads');
    if (this.darknessTexture) {
      this.darknessTexture.source.resource = this.offCanvas;
      this.darknessTexture.source.update();
    } else {
      this.darknessTexture = PIXI.Texture.from(this.offCanvas);
      // Without this the sprite is not told when the canvas changes size, and
      // after a phone is turned round the night ends partway across the screen.
      this.darknessTexture.dynamic = true;
    }

    this.darknessSprite.texture = this.darknessTexture;
    this.darknessSprite.visible = true;
  }

  // ─── Private: Warm glow sprites ─────────────────────────────────────────────

  private _ensureGlowTexture(): PIXI.Texture {
    if (!this.glowTexture) this.glowTexture = createGlowGradientTexture();
    return this.glowTexture;
  }

  private _updateGlowSprites(): void {
    const tex = this._ensureGlowTexture();
    const count = this.torchScreenPositions.length;

    // Grow pool
    while (this.glowSprites.length < count) {
      const sprite = new PIXI.Sprite(tex);
      sprite.anchor.set(0.5);
      sprite.tint = GLOW_COLOR;
      sprite.blendMode = 'add';
      this.glowContainer.addChild(sprite);
      this.glowSprites.push(sprite);
    }

    this.glowContainer.visible = true;

    for (let i = 0; i < count; i++) {
      const s = this.glowSprites[i];
      const pos = this.torchScreenPositions[i];
      const f = this.torchFlickers[i];

      const lightRadius = f?.baseRadius ?? TORCH_LIGHT_RADIUS;
      const diameter = lightRadius * 2 * (f?.radiusScale ?? 1.0) * this.currentZoom;
      s.x = pos.x + (f?.jitterX ?? 0) * this.currentZoom;
      s.y = pos.y + (f?.jitterY ?? 0) * this.currentZoom;
      s.width = diameter;
      s.height = diameter;
      s.tint = f?.glowColor ?? GLOW_COLOR;
      s.alpha = GLOW_BASE_ALPHA * (f?.intensity ?? 1.0) * (f?.baseIntensity ?? 1.0);
      s.visible = true;
    }

    for (let i = count; i < this.glowSprites.length; i++) {
      this.glowSprites[i].visible = false;
    }
  }

  // ─── Private: Flicker timer ─────────────────────────────────────────────────

  private _startFlicker(): void {
    this.flickerTimer = setInterval(() => {
      this._tickFlicker();
      if (this.hasLights) {
        // While the camera is moving, updateLights() already composites every
        // frame and will pick up this tick's flicker values; compositing here
        // as well was a second full upload on top of that one.
        if (performance.now() - this.lastCompositeAt >= FLICKER_TICK_MS - 1) {
          this._compositeDarkness();
        }
        this._updateGlowSprites();
      }
    }, FLICKER_TICK_MS);
  }

  private _stopFlicker(): void {
    if (this.flickerTimer !== null) {
      clearInterval(this.flickerTimer);
      this.flickerTimer = null;
    }
    this.flickerTime = 0;
  }

  /**
   * Transition ticker — drives darkness lerp when the flicker timer isn't running
   * (i.e. when there are no torch lights on screen). Stops automatically once
   * the transition completes.
   */
  private _startTransitionTicker(): void {
    if (this.transitionTimer) return;
    this.transitionTimer = setInterval(() => {
      this._compositeDarkness();
      if (this.currentDarkness === this.targetDarkness) {
        this._stopTransitionTicker();
      }
    }, FLICKER_TICK_MS);
  }

  private _stopTransitionTicker(): void {
    if (this.transitionTimer !== null) {
      clearInterval(this.transitionTimer);
      this.transitionTimer = null;
    }
  }

  // ─── Private: Cleanup ───────────────────────────────────────────────────────

  private _destroyGlowSprites(): void {
    for (const s of this.glowSprites) s.destroy();
    this.glowSprites = [];
  }

  private _clearLights(): void {
    this._stopFlicker();
    this.torchScreenPositions = [];
    this.torchFlickers = [];
    this.hasLights = false;
    for (const s of this.glowSprites) s.visible = false;
    this.glowContainer.visible = false;
  }
}
