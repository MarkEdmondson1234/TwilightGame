/**
 * TileLayer - PixiJS-based tile rendering for high performance
 *
 * Replaces DOM-based TileRenderer with GPU-accelerated rendering.
 *
 * Performance improvements:
 * - 10-100x faster rendering (WebGL vs DOM)
 * - Sprite reuse (no creation/destruction)
 * - Viewport culling (hides off-screen tiles)
 * - Efficient batch rendering
 *
 * Features:
 * - Background color rendering for tiles without images
 * - BaseType support (grass under trees, etc.)
 * - Color scheme integration
 *
 * Usage:
 *   const tileLayer = new TileLayer();
 *   app.stage.addChild(tileLayer.getContainer());
 *   tileLayer.renderTiles(currentMap, visibleRange);
 */

import * as PIXI from 'pixi.js';
import { TILE_SIZE, TIMING } from '../../constants';
import { textureManager } from '../TextureManager';
import { getTileData } from '../mapUtils';
import {
  type MapDefinition,
  TileType,
  type TileData,
  FarmPlotState,
  CropGrowthStage,
} from '../../types';
import { getColorHexByName } from '../../palette';
import { calculateTileTransforms } from '../tileRenderUtils';
import { TimeManager } from '../TimeManager';
import type { VisibleRange } from '../viewportUtils';
import { farmManager } from '../farmManager';
import { farmingAssets, lookupFarmingAsset } from '../../assets';
import { selectVariant, getPositionHash } from '../spriteVariantUtils';
import { metadataCache } from '../MetadataCache';
import { eventBus, GameEvent } from '../EventBus';
import { PixiLayer } from './PixiLayer';
import { LavaLight } from './LavaLight';
import { LavaSea, isUnderLava } from './LavaSea';
import { MineWalls, isMineRock } from './MineWalls';
import { Thicket } from './Thicket';
import { RetainedTileGrid, type TileDisplayObject, type TileEntry } from './RetainedTileGrid';
import {
  Z_TILE_BASE,
  Z_TILE_BASE_SPRITE,
  Z_TILE_BACKGROUND,
  Z_FARM_SOIL,
  Z_TILE_SPRITES,
  Z_MINE_ORE,
  Z_SPRITE_BACKGROUND,
  Z_PLAYER,
  Z_DEPTH_SORTED_BASE,
} from '../../zIndex';
import { debugLog } from '../debugLog';
import { performanceMonitor } from '../PerformanceMonitor';

/** Check if a tile type is any farm soil variant (fallow through dead) */
const isSoilTile = (type: TileType): boolean =>
  type >= TileType.SOIL_FALLOW && type <= TileType.SOIL_DEAD;

/**
 * Sickly yellow-brown tint for wilting crops. A wilting crop otherwise renders
 * identical to a healthy one, so players get no warning it needs water before
 * it dies. Dead crops use the wilted_plant sprite instead — no tint there.
 */
const WILTING_TINT = 0xa8925f;
/**
 * Crop sprite sizing configuration per growth stage
 * Crops grow from seedling (small) to adult (large multi-tile sprite)
 */
export interface CropSpriteConfig {
  width: number; // Width in tiles
  height: number; // Height in tiles
  offsetX: number; // Horizontal offset (negative = extend left)
  offsetY: number; // Vertical offset (negative = extend upward)
  zIndex: number; // Render layer (higher = in front)
}

/**
 * Per-crop adult size overrides
 * Allows specific crops to have custom sizes when fully grown
 *
 * Offset guide:
 * - offsetY = 0: Sprite bottom aligns with soil tile bottom (plant sits on soil)
 * - offsetY = -1: Sprite extends 1 tile ABOVE soil (for 2x2 tall crops)
 * - offsetY = -0.5: Sprite extends half tile above soil (for 1.5x1.5 medium crops)
 */
export const CROP_ADULT_SIZES: Record<
  string,
  { width: number; height: number; offsetX: number; offsetY: number }
> = {
  // Large crops (2.5x2.5 tiles) - spill over neighbouring tiles for a lush, abundant look
  tomato: { width: 2.5, height: 2.5, offsetX: -0.75, offsetY: -1.5 },
  corn: { width: 2.5, height: 2.5, offsetX: -0.75, offsetY: -1.5 },
  sunflower: { width: 2.5, height: 2.5, offsetX: -0.75, offsetY: -1.5 },
  pea: { width: 3, height: 3, offsetX: -1, offsetY: -2 },
  cucumber: { width: 3, height: 3, offsetX: -1, offsetY: -2 },

  // Magical crops (2.5x2.5 tiles) - high resolution sprites
  fairy_bluebell: { width: 2.5, height: 2.5, offsetX: -0.75, offsetY: -1.5 },
  // Giant beanstalk (8x8 tiles) - towers far above every other crop, quest-only.
  // magic_bean_stalk.png is a square 1000x1000 canvas (the vine art sits inside
  // transparent padding); the render box must stay square too or the whole
  // canvas gets stretched non-uniformly, distorting the vine.
  magic_bean: { width: 8, height: 8, offsetX: -3.5, offsetY: -7 },

  // Medium crops (2x2 tiles) - extend 1 tile up from soil
  pumpkin: { width: 2, height: 2, offsetX: -0.5, offsetY: -1 },
  melon: { width: 2, height: 2, offsetX: -0.5, offsetY: -1 },
  broccoli: { width: 2, height: 2, offsetX: -0.5, offsetY: -1 },
  cauliflower: { width: 2, height: 2, offsetX: -0.5, offsetY: -1 },
  chili: { width: 2, height: 2, offsetX: -0.5, offsetY: -1 },

  // Herbs (1.2x1.2 tile) - slightly oversized for a lush look
  thyme: { width: 1.2, height: 1.2, offsetX: -0.1, offsetY: -0.125 },
  lavender: { width: 1.8, height: 1.8, offsetX: -0.4, offsetY: -0.65 },
  mint: { width: 1.4, height: 1.4, offsetX: -0.2, offsetY: -0.3 },

  // Small crops (1x1 tile) - centred on soil tile
  spinach: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  salad: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  radish: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  carrot: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  onion: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  potato: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
  strawberry: { width: 1, height: 1, offsetX: 0, offsetY: 0 },
};

export const CROP_SPRITE_CONFIG: Record<CropGrowthStage, CropSpriteConfig> = {
  [CropGrowthStage.SEEDLING]: {
    width: 1,
    height: 1,
    offsetX: 0,
    offsetY: 0,
    zIndex: Z_TILE_SPRITES,
  },
  [CropGrowthStage.YOUNG]: {
    width: 1.5,
    height: 1.5,
    offsetX: -0.25, // Center horizontally: -(width-1)/2
    offsetY: -0.5, // Extend upward from soil
    zIndex: Z_SPRITE_BACKGROUND,
  },
  [CropGrowthStage.ADULT]: {
    width: 1, // Default size (overridden by CROP_ADULT_SIZES)
    height: 1,
    offsetX: 0, // Center horizontally: -(width-1)/2
    offsetY: -0.5, // Extend half a tile upward from soil
    zIndex: Z_PLAYER,
  },
};

type TileSprite = TileDisplayObject;

// Fence checks revisit neighbouring tiles. Share their resolved data for this pass only.
function tileLookup(width: number) {
  const time = TimeManager.getCurrentTime();
  const tiles = new Map<number, TileData | null>();
  return (x: number, y: number, override?: TileType) => {
    if (override !== undefined) return getTileData(x, y, override, time);
    // Allow one neighbour beyond each edge without aliasing the adjacent row.
    const key = y * (width + 2) + x;
    const cached = tiles.get(key);
    if (cached !== undefined) return cached;
    const tile = getTileData(x, y, undefined, time);
    tiles.set(key, tile);
    return tile;
  };
}

export class TileLayer extends PixiLayer {
  private sprites = new Map<string, { sprite: TileSprite; tileX: number; tileY: number }>();
  private readonly tileGrid = new RetainedTileGrid();
  private lastCull: VisibleRange | null = null;
  private currentMapId: string | null = null;
  private currentMap: MapDefinition | null = null;
  private currentSeason: string | null = null;
  private currentTimeOfDay: 'day' | 'night' | null = null;
  private currentWeather: string | undefined = undefined;
  private hasRenderedEnvironment = false;
  private farmUpdateTrigger: number = 0;
  private lastFarmUpdateTrigger: number | null = null;
  private targetedDirtyCount = 0;
  private bulkFarmDirty = false;
  private terrainOverlaysDirty = true;
  private mapHasMineRock = false;
  private mapHasLavaSea = false;
  private mapHasThicket = false;
  private activeBuildEntry: TileEntry | null = null;
  private readonly unsubscribers: Array<() => void> = [];
  // Cache colors to avoid unnecessary redraws (key -> hex color)
  private colorCache: Map<string, number> = new Map();
  // Cache hex color conversions (colorClass -> hex)
  private static hexColorCache: Map<string, number> = new Map();
  // Track animated tile positions for sequential frame cycling
  private animatedTiles: Map<
    string,
    {
      x: number;
      y: number;
      frames: string[];
      speed: number;
      currentFrame: number;
      lastFrameTime: number;
    }
  > = new Map();
  // Single map-wide background texture sprite (for maps with backgroundTexture config)
  private bgTextureSprite: PIXI.TilingSprite | null = null;
  // Shared container for depth-sorted entities (sprites, player, NPCs). When set, crop
  // sprites are parented here instead of this.container — see getCropContainer().
  private depthContainer: PIXI.Container | null = null;

  private readonly mineWalls: MineWalls;
  private readonly lavaSea: LavaSea;
  private readonly thicket: Thicket;
  private readonly lavaLight = new LavaLight();

  constructor() {
    super(0, true); // Z-index 0: Base tile layer
    // Its own render group: scrolling moves it as one piece, and somebody changing
    // depth on the stage does not rebuild the draw list of ~1,600 ground objects.
    this.container.isRenderGroup = true;
    this.mineWalls = new MineWalls(this.container);
    this.lavaSea = new LavaSea(this.container);
    this.thicket = new Thicket(this.container);
  }

  /**
   * Set shared depth-sorted container for cross-layer z-index sorting.
   *
   * Grown crops (CROP_ADULT_SIZES) render taller than one tile and get a
   * Y-based zIndex so they sort against buildings/player/NPCs like any other
   * depth-sorted sprite — but PixiJS only sorts zIndex among siblings under the
   * same parent. Left in this.container (a sibling added to the stage before
   * the shared depth container), a tall crop's zIndex is compared against
   * nothing but other tiles, so it always renders behind every building and
   * tree regardless of its computed value — visible as a sunflower whose top
   * half vanishes behind a house it should be standing in front of.
   */
  setDepthContainer(container: PIXI.Container): void {
    if (this.depthContainer !== container) {
      this.depthContainer = container;
      this.tileGrid.markAllDirty();
    }
    this.lavaLight.setParent(container);
  }

  private getCropContainer(): PIXI.Container {
    return this.depthContainer ?? this.container;
  }

  /** Move a sprite to its correct parent if it isn't already there. */
  private setSpriteParent(sprite: PIXI.Container, target: PIXI.Container): void {
    if (sprite.parent !== target) {
      sprite.parent?.removeChild(sprite);
      target.addChild(sprite);
    }
  }

  private ensureSubscribed(): void {
    if (this.unsubscribers.length > 0) return;
    this.unsubscribers.push(
      eventBus.on(GameEvent.MAP_TILE_CHANGED, ({ mapId, x, y }) => {
        if (mapId !== this.currentMapId) return;
        this.tileGrid.markDirtyWithCardinals(x, y);
        this.terrainOverlaysDirty = true;
        this.targetedDirtyCount++;
      }),
      eventBus.on(GameEvent.FARM_PLOT_CHANGED, ({ position }) => {
        if (position) {
          this.tileGrid.markDirtyWithCardinals(position.x, position.y);
          this.targetedDirtyCount++;
        } else {
          this.bulkFarmDirty = true;
        }
      }),
      eventBus.on(GameEvent.FARM_CROP_GREW, ({ position }) => {
        this.tileGrid.markDirtyWithCardinals(position.x, position.y);
        this.targetedDirtyCount++;
      })
    );
  }

  private syncTerrainOverlayFlags(map: MapDefinition): void {
    if (!this.terrainOverlaysDirty) return;
    let hasRock = false;
    let hasLava = false;
    let hasThicket = false;
    for (let y = 0; y < map.grid.length; y++) {
      const row = map.grid[y];
      for (let x = 0; x < row.length; x++) {
        const tile = row[x];
        if (isMineRock(tile)) hasRock = true;
        else if (tile === TileType.LAVA_SEA) hasLava = true;
        else if (tile === TileType.THICKET) hasThicket = true;
      }
    }
    this.mapHasMineRock = hasRock;
    this.mapHasLavaSea = hasLava;
    this.mapHasThicket = hasThicket;
    if (!hasRock) this.mineWalls.clear();
    if (!hasLava) this.lavaSea.clear();
    if (!hasThicket) this.thicket.clear();
    this.terrainOverlaysDirty = false;
  }

  private resolveTexture(url: string): PIXI.Texture | undefined {
    const texture = textureManager.getTexture(url);
    if (this.activeBuildEntry) {
      this.activeBuildEntry.textures.push({ url, texture });
    }
    return texture;
  }

  private hasTextureChange(entry: TileEntry): boolean {
    const bindings = entry.textures;
    for (let i = 0; i < bindings.length; i++) {
      const { url, texture } = bindings[i];
      if (texture?.destroyed || textureManager.getTexture(url) !== texture) {
        return true;
      }
    }
    return false;
  }

  private rebuildEntry(
    entry: TileEntry,
    lookup: ReturnType<typeof tileLookup>,
    seasonKey: 'spring' | 'summer' | 'autumn' | 'winter',
    timeOfDay: 'day' | 'night',
    map: MapDefinition,
    mapId: string,
    currentWeather?: 'clear' | 'rain' | 'snow' | 'fog' | 'mist' | 'storm' | 'cherry_blossoms'
  ): void {
    if (entry.ownedKeys) {
      for (const key of entry.ownedKeys) {
        const s = this.sprites.get(key)?.sprite;
        if (s) s.visible = false;
      }
    }
    entry.textures = [];
    entry.hasFarmOrSoil = false;
    this.activeBuildEntry = entry;
    try {
      this.renderTile(lookup, entry.x, entry.y, seasonKey, timeOfDay, map, mapId, currentWeather);
    } finally {
      this.activeBuildEntry = null;
    }

    const active: TileSprite[] = [];
    if (entry.ownedKeys) {
      for (const key of entry.ownedKeys) {
        const s = this.sprites.get(key)?.sprite;
        if (s?.visible) active.push(s);
      }
    }
    entry.activeSprites = active;
    entry.built = true;
    entry.dirty = false;
  }

  /**
   * Render all tiles in visible range
   * Retains coordinate-keyed tile entries on map load and only rebuilds dirty or newly visited tiles.
   */
  renderTiles(
    map: MapDefinition,
    mapId: string,
    visibleRange: { minX: number; maxX: number; minY: number; maxY: number },
    seasonKey: 'spring' | 'summer' | 'autumn' | 'winter',
    farmUpdateTrigger: number,
    timeOfDay: 'day' | 'night',
    currentWeather?: 'clear' | 'rain' | 'snow' | 'fog' | 'mist' | 'storm' | 'cherry_blossoms'
  ): void {
    // Store farmUpdateTrigger for use in renderTile
    this.farmUpdateTrigger = farmUpdateTrigger;

    // Clear all sprites and pre-populate retained coordinate slots if map changed
    if (this.currentMapId !== mapId || this.currentMap !== map) {
      this.clear();
      this.currentMapId = mapId;
      this.currentMap = map;
      if (map.renderMode !== 'background-image') {
        this.tileGrid.resetForMap(map.width, map.height);
      }
    }

    // Skip tile rendering for background-image maps
    // BackgroundImageLayer handles rendering, collision still uses grid
    if (map.renderMode === 'background-image') {
      debugLog('TileLayer', `Skipping tile rendering for background-image map: ${mapId}`);
      return;
    }

    this.ensureSubscribed();

    if (!this.hasRenderedEnvironment) {
      this.currentSeason = seasonKey;
      this.currentTimeOfDay = timeOfDay;
      this.currentWeather = currentWeather;
      this.lastFarmUpdateTrigger = farmUpdateTrigger;
      this.targetedDirtyCount = 0;
      this.bulkFarmDirty = false;
      this.hasRenderedEnvironment = true;
    } else {
      if (this.currentSeason !== seasonKey) {
        this.colorCache.clear();
        this.currentSeason = seasonKey;
        this.tileGrid.markAllDirty();
      }
      if (this.currentTimeOfDay !== timeOfDay) {
        this.colorCache.clear();
        this.currentTimeOfDay = timeOfDay;
        this.tileGrid.markAllDirty();
      }
      if (this.currentWeather !== currentWeather) {
        this.currentWeather = currentWeather;
        this.tileGrid.markAllDirty();
      }
      if (this.bulkFarmDirty) {
        this.tileGrid.markFarmAndPlotsDirty(
          farmManager.getPlotsForMap(mapId).map((p) => p.position)
        );
      } else if (this.lastFarmUpdateTrigger !== farmUpdateTrigger && this.targetedDirtyCount === 0) {
        this.tileGrid.markAllDirty();
      }
      this.lastFarmUpdateTrigger = farmUpdateTrigger;
      this.targetedDirtyCount = 0;
      this.bulkFarmDirty = false;
    }

    // Update map-wide background texture (single TilingSprite covering full map)
    this.updateBackgroundTexture(map, seasonKey);

    // Toggle visibility for retained entries leaving/entering visibleRange
    this.cullSprites(visibleRange);

    this.syncTerrainOverlayFlags(map);
    if (this.mapHasMineRock) this.mineWalls.render(map, mapId);
    if (this.mapHasLavaSea) this.lavaSea.render(map, mapId);
    if (this.mapHasThicket) this.thicket.render(map, mapId, seasonKey);
    this.lavaLight.render(map, mapId);

    const bounds = this.tileGrid.clampRange(visibleRange);
    let lookup: ReturnType<typeof tileLookup> | null = null;
    let rebuiltAny = false;
    for (let y = bounds.startY; y <= bounds.endY; y++) {
      for (let x = bounds.startX; x <= bounds.endX; x++) {
        const entry = this.tileGrid.getOrCreate(x, y);
        if (entry.built && !entry.dirty && !this.hasTextureChange(entry)) {
          continue;
        }
        lookup ??= tileLookup(map.width);
        this.rebuildEntry(entry, lookup, seasonKey, timeOfDay, map, mapId, currentWeather);
        rebuiltAny = true;
      }
    }
    if (rebuiltAny) {
      performanceMonitor.count('sceneRebuilds');
    }
  }

  /**
   * Render a single tile at grid position (x, y)
   * Uses deterministic hash for tile variation (matches DOM renderer)
   */
  private renderTile(
    lookup: ReturnType<typeof tileLookup>,
    x: number,
    y: number,
    seasonKey: 'spring' | 'summer' | 'autumn' | 'winter',
    timeOfDay: 'day' | 'night',
    map: MapDefinition,
    mapId: string,
    currentWeather?: 'clear' | 'rain' | 'snow' | 'fog' | 'mist' | 'storm' | 'cherry_blossoms'
  ): void {
    const key = `${x},${y}`;
    let tileData = lookup(x, y);

    if (!tileData) {
      // No tile data, hide sprite if it exists
      const sprite = this.sprites.get(key)?.sprite;
      if (sprite) sprite.visible = false;
      return;
    }

    // MineWalls draws the rock; its rough edge needs floor to show beside it.
    if (isMineRock(tileData.type)) {
      tileData = lookup(x, y, TileType.MINE_FLOOR) ?? tileData;
    } else if (isUnderLava(tileData.type)) {
      tileData = lookup(x, y, TileType.LAVA_ROCK) ?? tileData;
    } else if (tileData.type === TileType.THICKET) {
      tileData = lookup(x, y, TileType.GRASS_PLAIN) ?? tileData;
    }

    // Determine if we should hide this sprite during snowfall
    let hideSpriteDuringSnow =
      currentWeather === 'snow' &&
      (tileData.type === TileType.GRASS ||
        tileData.type === TileType.TUFT ||
        tileData.type === TileType.PATH ||
        tileData.type === TileType.TUFT_SPARSE);

    // Check for farm plot override (farmUpdateTrigger forces re-evaluation)
    let growthStage: number | null = null;
    let cropType: string | null = null;
    let isHerbDormant = false;
    if (mapId && this.farmUpdateTrigger >= 0) {
      const plot = farmManager.getPlot(mapId, { x, y });
      if (plot) {
        if (this.activeBuildEntry) this.activeBuildEntry.hasFarmOrSoil = true;
        // Get the tile type for this plot's state
        const plotTileType = farmManager.getTileTypeForPlot(plot);
        // Get the visual data for this tile type
        const plotTileData = lookup(x, y, plotTileType);
        if (plotTileData) {
          tileData = plotTileData;
        }
        // Get growth stage for all growing crops (planted, watered, ready, wilting, dead)
        // Also include herb post-harvest states (HERB_COOLDOWN, HERB_DORMANT) — they show the adult sprite
        if (
          plot.state === FarmPlotState.PLANTED ||
          plot.state === FarmPlotState.WATERED ||
          plot.state === FarmPlotState.READY ||
          plot.state === FarmPlotState.WILTING ||
          plot.state === FarmPlotState.DEAD ||
          plot.state === FarmPlotState.HERB_COOLDOWN ||
          plot.state === FarmPlotState.HERB_DORMANT
        ) {
          // Dead plants render at ADULT size (they were grown before dying)
          growthStage =
            plot.state === FarmPlotState.DEAD
              ? CropGrowthStage.ADULT
              : farmManager.getGrowthStage(plot);
          cropType = plot.cropType;
          isHerbDormant = plot.state === FarmPlotState.HERB_DORMANT;
        }
      }
    }

    // Soil tiles get buried under snow too (fallow through fully grown crops)
    if (currentWeather === 'snow' && isSoilTile(tileData.type)) {
      hideSpriteDuringSnow = true;
    }

    // Render farm fence overlays at edges of farm plot sections
    if (isSoilTile(tileData.type)) {
      if (this.activeBuildEntry) this.activeBuildEntry.hasFarmOrSoil = true;
      if (hideSpriteDuringSnow) {
        // Snowed in — bury the fence posts along with the soil/crop
        for (const suffix of ['_fence', '_fence_top', '_fence_left', '_fence_right']) {
          const s = this.sprites.get(`${x},${y}${suffix}`)?.sprite;
          if (s) s.visible = false;
        }
      } else {
        // Bottom fence: soil tile with non-soil below
        const tileBelow = lookup(x, y + 1);
        if (!tileBelow || !isSoilTile(tileBelow.type)) {
          this.renderFarmFence(x, y);
        } else {
          const fenceSprite = this.sprites.get(`${x},${y}_fence`)?.sprite;
          if (fenceSprite) fenceSprite.visible = false;
        }

        // Top fence: soil tile with non-soil above
        const tileAbove = lookup(x, y - 1);
        if (!tileAbove || !isSoilTile(tileAbove.type)) {
          this.renderFarmFenceTop(x, y);
        } else {
          const fenceTopSprite = this.sprites.get(`${x},${y}_fence_top`)?.sprite;
          if (fenceTopSprite) fenceTopSprite.visible = false;
        }

        // Left fence: soil tile with non-soil to the left
        const tileLeft = lookup(x - 1, y);
        if (!tileLeft || !isSoilTile(tileLeft.type)) {
          this.renderFarmFenceSide(x, y, 'left');
        } else {
          const s = this.sprites.get(`${x},${y}_fence_left`)?.sprite;
          if (s) s.visible = false;
        }

        // Right fence: soil tile with non-soil to the right
        const tileRight = lookup(x + 1, y);
        if (!tileRight || !isSoilTile(tileRight.type)) {
          this.renderFarmFenceSide(x, y, 'right');
        } else {
          const s = this.sprites.get(`${x},${y}_fence_right`)?.sprite;
          if (s) s.visible = false;
        }
      }
    }

    // Check if this tile has a baseType (e.g., grass under tree)
    // IMPORTANT: Check !== undefined because TileType.GRASS = 0 (falsy!)
    if (tileData.baseType !== undefined) {
      // Render base tile first (underneath)
      const ground = this.lavaSea.groundUnder(tileData.baseType);
      this.renderBaseTile(lookup, x, y, ground, seasonKey, map, tileData.baseVisible ?? false);
    }

    // Check if this tile has a multi-tile sprite definition
    // Multi-tile sprites (cherry trees, beds, sofas) are rendered by SpriteLayer
    // TileLayer only needs to render the color background, not the image
    if (metadataCache.isMultiTileSprite(tileData.type)) {
      // Only render color background - SpriteLayer will render the sprite
      const resolvedColor = tileData.color;
      this.renderColorTile(x, y, resolvedColor, map);
      return;
    }

    // Check if this tile has animation frames (e.g., cauldron)
    if (tileData.animationFrames && tileData.animationFrames.length > 0) {
      this.renderAnimatedTile(x, y, tileData, map);
      return;
    }

    // Determine which image array to use
    // Priority: timeOfDayImages > weatherImages > seasonalImages > image
    let imageData: string[] | string | undefined;

    if (tileData.timeOfDayImages && seasonKey in tileData.timeOfDayImages) {
      // Time-of-day conditional images (e.g., moonpetal opens at night)
      const timeOfDaySet = tileData.timeOfDayImages[seasonKey];
      imageData = timeOfDaySet[timeOfDay];
    } else if (tileData.weatherImages) {
      // Weather-conditional images (e.g., frost flower only visible when snowing)
      const weatherKey = currentWeather || 'clear';
      imageData =
        tileData.weatherImages[weatherKey as keyof typeof tileData.weatherImages] ??
        tileData.weatherImages.default;
    } else if (tileData.seasonalImages) {
      // Seasonal images (standard case)
      imageData =
        seasonKey in tileData.seasonalImages
          ? tileData.seasonalImages[seasonKey]
          : tileData.seasonalImages.default;
    } else {
      // Fallback to simple image array
      imageData = tileData.image;
    }

    // Normalize to array (handle both single strings and arrays)
    const imageArray = Array.isArray(imageData) ? imageData : imageData ? [imageData] : [];

    // Select image variant using deterministic hash
    let imageUrl: string | null = null;

    if (imageArray.length > 0) {
      // For grass tiles, only show image on 30% of tiles (sparse grass tufts)
      // For other tiles, always show image
      const isGrassTile =
        tileData.type === TileType.GRASS ||
        tileData.type === TileType.TREE ||
        tileData.type === TileType.TREE_BIG;
      const showImage = (isGrassTile ? getPositionHash(x, y) < 0.3 : true) && !hideSpriteDuringSnow;

      if (showImage) {
        // Override sprite for farm plot growth stages
        if (
          growthStage !== null &&
          cropType &&
          (tileData.type === TileType.SOIL_PLANTED ||
            tileData.type === TileType.SOIL_WATERED ||
            tileData.type === TileType.SOIL_READY ||
            tileData.type === TileType.SOIL_WILTING ||
            tileData.type === TileType.SOIL_DEAD)
        ) {
          // Dead plants use wilted_plant sprite at ADULT size
          if (tileData.type === TileType.SOIL_DEAD) {
            imageUrl = farmingAssets.wilted_plant;
          } else if (growthStage === 0) {
            // SEEDLING
            imageUrl = farmingAssets.seedling;
          } else if (growthStage === 1) {
            // YOUNG
            // Use crop-specific young sprite if available, otherwise use generic
            imageUrl = lookupFarmingAsset(`plant_${cropType}_young`) || farmingAssets.seedling;
          } else {
            // ADULT — dormant herbs may use a winter-specific sprite
            const winterKey = `plant_${cropType}_winter`;
            const adultKey = `plant_${cropType}_adult`;
            imageUrl =
              (isHerbDormant && lookupFarmingAsset(winterKey)) ||
              lookupFarmingAsset(adultKey) ||
              farmingAssets.seedling;
          }
        } else {
          // Select image variant deterministically
          imageUrl = imageArray[selectVariant(x, y, imageArray.length)];
        }
      }
    }

    const texture = imageUrl ? this.resolveTexture(imageUrl) : undefined;
    const colorKey = `${key}_color`;
    if (tileData.opaque && tileData.baseType === undefined) {
      // Mining can leave the old rock's ground behind, even after scrolling back.
      const base = this.sprites.get(`${key}_base`)?.sprite;
      const visibleBase = this.sprites.get(`${key}_base_visible`)?.sprite;
      if (base) base.visible = false;
      if (visibleBase) visibleBase.visible = false;
    }
    if (tileData.opaque && texture) {
      // A fallback from an earlier pass may still be in the display list.
      const fallback = this.sprites.get(colorKey)?.sprite;
      if (fallback) fallback.visible = false;
    } else {
      const colour =
        hideSpriteDuringSnow && isSoilTile(tileData.type) ? 'bg-palette-snow' : tileData.color;
      this.renderColorTile(x, y, colour, map, colorKey);
    }

    // Render soil texture under crop sprites (tilled for dry, tilled_wet for watered)
    const soilKey = `${x},${y}_soil`;
    const needsSoilBg = growthStage !== null && cropType && !hideSpriteDuringSnow;
    const soilImageUrl = needsSoilBg
      ? tileData.type === TileType.SOIL_WATERED || tileData.type === TileType.SOIL_READY
        ? farmingAssets.tilled_wet
        : farmingAssets.tilled
      : null;

    if (soilImageUrl) {
      const soilTexture = this.resolveTexture(soilImageUrl);
      if (soilTexture) {
        let soilSprite = this.sprites.get(soilKey)?.sprite;
        if (!soilSprite || soilSprite instanceof PIXI.Graphics) {
          if (soilSprite instanceof PIXI.Graphics) {
            this.removeTrackedSprite(soilKey);
          }
          soilSprite = new PIXI.Sprite(soilTexture);
          soilSprite.x = x * TILE_SIZE;
          soilSprite.y = y * TILE_SIZE;
          soilSprite.width = TILE_SIZE;
          soilSprite.height = TILE_SIZE;
          soilSprite.zIndex = Z_FARM_SOIL;
          this.container.addChild(soilSprite);
          this.trackSprite(soilKey, soilSprite, x, y);
        } else if (soilSprite instanceof PIXI.Sprite) {
          soilSprite.visible = true;
          // Update texture if soil state changed (e.g. planted → watered)
          if (soilSprite.texture !== soilTexture) {
            soilSprite.texture = soilTexture;
          }
        }
      }
    } else {
      // Hide soil sprite when not on a crop tile
      const existingSoil = this.sprites.get(soilKey)?.sprite;
      if (existingSoil) {
        existingSoil.visible = false;
      }
    }

    if (!imageUrl) {
      // No sprite image to render, but hide existing sprite if present
      const spriteKey = `${x},${y}_sprite`;
      const existingSprite = this.sprites.get(spriteKey)?.sprite;
      if (existingSprite) {
        existingSprite.visible = false;
      }
      return;
    }

    // Check if this is a crop sprite that needs multi-tile rendering
    const isCropSprite =
      growthStage !== null &&
      cropType &&
      (tileData.type === TileType.SOIL_PLANTED ||
        tileData.type === TileType.SOIL_WATERED ||
        tileData.type === TileType.SOIL_READY ||
        tileData.type === TileType.SOIL_WILTING ||
        tileData.type === TileType.SOIL_DEAD);

    // Get crop sprite config if applicable
    const cropConfig = isCropSprite
      ? { ...CROP_SPRITE_CONFIG[growthStage as CropGrowthStage] }
      : null;

    // Apply per-crop size overrides for adult stage
    if (
      cropConfig &&
      growthStage === CropGrowthStage.ADULT &&
      cropType &&
      CROP_ADULT_SIZES[cropType]
    ) {
      const override = CROP_ADULT_SIZES[cropType];
      cropConfig.width = override.width;
      cropConfig.height = override.height;
      cropConfig.offsetX = override.offsetX;
      cropConfig.offsetY = override.offsetY;
    }

    // Get or create sprite (will be rendered on top of color background)
    // Use separate key for sprite vs color background
    const spriteKey = `${x},${y}_sprite`;
    let sprite = this.sprites.get(spriteKey)?.sprite;

    // A mined rock becomes floor (TilingSprite), and vice versa. Replace when sprite class changes.
    const spansTiles = !cropConfig && (tileData.textureGridSize ?? 1) > 1;
    if (
      sprite &&
      !(sprite instanceof PIXI.Graphics) &&
      (sprite instanceof PIXI.TilingSprite) !== spansTiles
    ) {
      this.removeTrackedSprite(spriteKey);
      sprite = undefined;
    }

    if (!sprite || sprite instanceof PIXI.Graphics) {
      // Create new sprite (or replace Graphics with Sprite)
      if (sprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(spriteKey);
      }

      if (!texture) {
        // Fires every frame while the miss lasts — gated like the other render-loop
        // diagnostics; TextureManager logs each load attempt once.
        debugLog('TileLayer', `Texture not loaded: ${imageUrl}`);
        // No stale sprite to hide here: this branch only runs with no sprite or a
        // just-removed Graphics. Evicted textures on live sprites are hidden in the
        // update branches below (issue #107).
        // Color background already rendered
        return;
      }

      // Position and size based on whether this is a crop sprite
      if (cropConfig) {
        sprite = new PIXI.Sprite(texture);
        // Multi-tile crop sprite rendering
        sprite.x = (x + cropConfig.offsetX) * TILE_SIZE;
        sprite.y = (y + cropConfig.offsetY) * TILE_SIZE;
        sprite.width = cropConfig.width * TILE_SIZE;
        sprite.height = cropConfig.height * TILE_SIZE;
        // Depth-sort crops by Y position (like player/NPCs)
        // Seedlings stay flat; taller crops use soil bottom as "feet"
        sprite.zIndex =
          growthStage === CropGrowthStage.SEEDLING
            ? Z_TILE_SPRITES
            : Z_DEPTH_SORTED_BASE + Math.floor((y + 1) * 10);
      } else {
        const gridSize = tileData.textureGridSize;
        if (gridSize && gridSize > 1) {
          // Use TilingSprite so the texture tiles seamlessly at a larger scale.
          // Each tile shows its portion of the pattern via tilePosition offset.
          const ts = new PIXI.TilingSprite({ texture, width: TILE_SIZE, height: TILE_SIZE });
          const tileScale = (TILE_SIZE * gridSize) / texture.width;
          ts.tileScale.set(tileScale);
          ts.tilePosition.set(-(x % gridSize) * TILE_SIZE, -(y % gridSize) * TILE_SIZE);
          ts.x = x * TILE_SIZE;
          ts.y = y * TILE_SIZE;
          ts.zIndex = Z_TILE_SPRITES;
          sprite = ts as unknown as PIXI.Sprite;
        } else {
          sprite = new PIXI.Sprite(texture);
          // Standard single-tile rendering
          sprite.x = x * TILE_SIZE;
          sprite.y = y * TILE_SIZE;
          // Calculate scale based on texture size vs desired render size
          const textureScale = TILE_SIZE / texture.width;
          sprite.scale.set(textureScale, textureScale);
          sprite.zIndex = tileData.baseType === TileType.MINE_FLOOR ? Z_MINE_ORE : Z_TILE_SPRITES;
        }
      }

      this.setSpriteParent(sprite, cropConfig ? this.getCropContainer() : this.container);
      this.trackSprite(spriteKey, sprite, x, y);
    } else if (sprite instanceof PIXI.TilingSprite) {
      // Update existing TilingSprite (used for tiles with textureGridSize > 1)
      if (!texture) {
        // Evicted or still loading — hide rather than render a destroyed texture
        // (garbage-coloured square, issue #107). It re-shows once the texture lands.
        sprite.visible = false;
        return;
      }
      if (sprite.texture !== texture) {
        sprite.texture = texture;
      }
      const gridSize = tileData.textureGridSize ?? 1;
      const tileScale = (TILE_SIZE * gridSize) / texture.width;
      sprite.tileScale.set(tileScale);
      sprite.tilePosition.set(-(x % gridSize) * TILE_SIZE, -(y % gridSize) * TILE_SIZE);
      sprite.x = x * TILE_SIZE;
      sprite.y = y * TILE_SIZE;
      sprite.visible = true;
    } else if (sprite instanceof PIXI.Sprite) {
      // Update existing sprite if texture changed
      if (!texture) {
        // Texture evicted or still loading — hide rather than render a destroyed
        // texture (garbage-coloured square, issue #107). Re-shows when it lands.
        sprite.visible = false;
        return;
      }
      if (sprite.texture !== texture) {
        sprite.texture = texture;
      }

      // Always update position/size for crop sprites (growth stage may have changed)
      if (cropConfig) {
        sprite.x = (x + cropConfig.offsetX) * TILE_SIZE;
        sprite.y = (y + cropConfig.offsetY) * TILE_SIZE;
        sprite.width = cropConfig.width * TILE_SIZE;
        sprite.height = cropConfig.height * TILE_SIZE;
        sprite.zIndex =
          growthStage === CropGrowthStage.SEEDLING
            ? Z_TILE_SPRITES
            : Z_DEPTH_SORTED_BASE + Math.floor((y + 1) * 10);
        sprite.anchor.set(0, 0);
        // Don't reset scale - width/height already set the correct scale internally
      } else {
        // Recalculate scale for new texture size
        const textureScale = TILE_SIZE / texture.width;
        sprite.scale.set(textureScale, textureScale);
        // Reset position and anchor
        sprite.anchor.set(0, 0);
        sprite.x = x * TILE_SIZE;
        sprite.y = y * TILE_SIZE;
      }
      this.setSpriteParent(sprite, cropConfig ? this.getCropContainer() : this.container);
      sprite.visible = true;
    }

    // Apply herb dormancy visual (desaturated, dimmed) and wilting droop tint.
    // This is the single place sprite tint is decided — every render, so state
    // changes (wilted → watered → harvested) can never leave a stale tint.
    if (sprite instanceof PIXI.Sprite) {
      if (isHerbDormant) {
        sprite.tint = 0x8898aa; // Cool grey-blue tint for dormancy
        sprite.alpha = 0.75;
      } else if (cropConfig && tileData.type === TileType.SOIL_WILTING) {
        // Sickly yellow-brown: a wilting crop otherwise renders identical to a
        // healthy one, so players get no warning it needs water before it dies.
        sprite.tint = WILTING_TINT;
        sprite.alpha = 1.0;
      } else {
        sprite.tint = 0xffffff; // Reset tint
        sprite.alpha = 1.0;
      }
    }

    // Apply transforms (flip, rotation, scale, brightness)
    // Skip transforms for crop sprites - they handle their own positioning
    if (sprite instanceof PIXI.Sprite && !cropConfig) {
      const transforms = calculateTileTransforms(tileData, x, y, 0);

      // Apply horizontal flip by negating scale.x (preserves magnitude)
      const shouldFlip = transforms.transform.includes('scaleX(-1)');
      if (shouldFlip) {
        sprite.scale.x = -Math.abs(sprite.scale.x);
      } else {
        sprite.scale.x = Math.abs(sprite.scale.x);
      }

      // Always use center anchor to keep sprite centered on tile
      // This prevents position shifts when flip transform is applied
      sprite.anchor.set(0.5, 0.5);
      sprite.x = (x + 0.5) * TILE_SIZE;
      sprite.y = (y + 0.5) * TILE_SIZE;
    }
  }

  /**
   * Render a base tile (e.g., grass under tree)
   * Uses getTileData() for dynamic color resolution
   */
  private renderBaseTile(
    lookup: ReturnType<typeof tileLookup>,
    x: number,
    y: number,
    baseType: number,
    seasonKey: 'spring' | 'summer' | 'autumn' | 'winter',
    map: MapDefinition,
    baseVisible: boolean = false
  ): void {
    const baseKey = baseVisible ? `${x},${y}_base_visible` : `${x},${y}_base`;

    // Use getTileData() to get dynamic color resolution (scheme/season/time)
    const baseTileData = lookup(x, y, baseType);

    if (!baseTileData) {
      return;
    }

    // Get base tile image
    let imageUrl: string | null = null;

    if (baseTileData.seasonalImages) {
      const seasonalArray =
        seasonKey in baseTileData.seasonalImages
          ? baseTileData.seasonalImages[seasonKey]
          : baseTileData.seasonalImages.default;
      if (seasonalArray && seasonalArray.length > 0) {
        imageUrl = seasonalArray[selectVariant(x, y, seasonalArray.length)];
      }
    } else if (baseTileData.image && baseTileData.image.length > 0) {
      imageUrl = baseTileData.image[selectVariant(x, y, baseTileData.image.length)];
    }

    if (!imageUrl) {
      // No image - render base color (now with dynamic color from getTileData!)
      const resolvedColor = baseTileData.color;
      this.renderColorTile(x, y, resolvedColor, map, baseKey);
      return;
    }

    const texture = this.resolveTexture(imageUrl);
    if (!texture) {
      // Evicted or still loading — replace any live base sprite with dynamic fallback colour
      const existing = this.sprites.get(baseKey)?.sprite;
      if (existing && !(existing instanceof PIXI.Graphics)) {
        this.removeTrackedSprite(baseKey);
      }
      this.renderColorTile(x, y, baseTileData.color, map, baseKey);
      return;
    }

    // Get or create base sprite
    let baseSprite = this.sprites.get(baseKey)?.sprite;

    if (!baseSprite || baseSprite instanceof PIXI.Graphics) {
      if (baseSprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(baseKey);
        this.colorCache.delete(baseKey);
      }

      const gridSize = baseTileData.textureGridSize;
      if (gridSize && gridSize > 1) {
        const ts = new PIXI.TilingSprite({ texture, width: TILE_SIZE, height: TILE_SIZE });
        const tileScale = (TILE_SIZE * gridSize) / texture.width;
        ts.tileScale.set(tileScale);
        ts.tilePosition.set(-(x % gridSize) * TILE_SIZE, -(y % gridSize) * TILE_SIZE);
        ts.x = x * TILE_SIZE;
        ts.y = y * TILE_SIZE;
        ts.zIndex = baseVisible ? Z_TILE_BASE_SPRITE : Z_TILE_BASE;
        baseSprite = ts as unknown as PIXI.Sprite;
      } else {
        baseSprite = new PIXI.Sprite(texture);
        baseSprite.x = x * TILE_SIZE;
        baseSprite.y = y * TILE_SIZE;
        baseSprite.width = TILE_SIZE;
        baseSprite.height = TILE_SIZE;
        baseSprite.zIndex = baseVisible ? Z_TILE_BASE_SPRITE : Z_TILE_BASE;
      }

      this.container.addChild(baseSprite);
      this.trackSprite(baseKey, baseSprite, x, y);
    } else if (baseSprite instanceof PIXI.TilingSprite) {
      if (baseSprite.texture !== texture) baseSprite.texture = texture;
      baseSprite.visible = true;
    } else if (baseSprite instanceof PIXI.Sprite) {
      if (baseSprite.texture !== texture) baseSprite.texture = texture;
      baseSprite.visible = true;
    }
  }

  /**
   * Render a solid color tile (for tiles without images)
   * Uses caching to avoid expensive redraws when color hasn't changed
   */
  private renderColorTile(
    x: number,
    y: number,
    colorClass: string,
    map: MapDefinition,
    customKey?: string
  ): void {
    const key = customKey || `${x},${y}`;

    // Convert Tailwind class to hex color (cached)
    const hexColor = this.getHexFromTailwind(colorClass, map);

    // Check if color has changed since last render
    const cachedColor = this.colorCache.get(key);
    const colorChanged = cachedColor !== hexColor;

    // Get or create Graphics object
    let graphics = this.sprites.get(key)?.sprite;

    if (!graphics || graphics instanceof PIXI.Sprite || graphics instanceof PIXI.TilingSprite) {
      // Create new Graphics (or replace Sprite with Graphics)
      if (graphics) {
        this.removeTrackedSprite(key);
      }

      graphics = new PIXI.Graphics();
      this.container.addChild(graphics);
      this.trackSprite(key, graphics, x, y);
    }

    if (graphics instanceof PIXI.Graphics) {
      // Only redraw if color changed or graphics was just created
      if (colorChanged || !cachedColor) {
        graphics.clear();
        graphics.rect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        graphics.fill(hexColor);
        graphics.zIndex =
          customKey && customKey.includes('_base_visible')
            ? Z_TILE_BASE_SPRITE
            : customKey && customKey.includes('_base')
              ? Z_TILE_BASE
              : Z_TILE_BACKGROUND;
        this.colorCache.set(key, hexColor);
      }
      graphics.visible = true;
    }
  }

  /**
   * Render an animated tile (cycles through frames based on time)
   * Used for tiles like the bubbling cauldron
   */
  private renderAnimatedTile(x: number, y: number, tileData: TileData, map: MapDefinition): void {
    const key = `${x},${y}`;
    const spriteKey = `${x},${y}_sprite`;
    const frames = tileData.animationFrames as string[];
    const speed = tileData.animationSpeed || TIMING.DEFAULT_TILE_ANIMATION_MS;
    const currentTime = Date.now();

    // Always render background color first
    const resolvedColor = tileData.color;
    this.renderColorTile(x, y, resolvedColor, map, `${x},${y}_color`);

    // Get existing animation state or create new one
    const existing = this.animatedTiles.get(key);
    const currentFrame = existing?.currentFrame ?? 0;
    const lastFrameTime = existing?.lastFrameTime ?? currentTime;

    // Register/update animation tracking (preserves frame state)
    this.animatedTiles.set(key, { x, y, frames, speed, currentFrame, lastFrameTime });

    // Get current frame image
    const imageUrl = frames[currentFrame];
    const texture = this.resolveTexture(imageUrl);

    // Get or create sprite
    let sprite = this.sprites.get(spriteKey)?.sprite;

    if (!sprite || sprite instanceof PIXI.Graphics) {
      // Create new sprite (or replace Graphics with Sprite)
      if (sprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(spriteKey);
      }

      if (!texture) {
        // Gated like the other render-loop diagnostics (fires every frame on a miss);
        // TextureManager logs each load attempt once.
        debugLog('TileLayer', `Animated texture not loaded: ${imageUrl}`);
        return;
      }

      sprite = new PIXI.Sprite(texture);
      sprite.anchor.set(0.5, 0.5);
      sprite.x = (x + 0.5) * TILE_SIZE;
      sprite.y = (y + 0.5) * TILE_SIZE;

      // Calculate scale based on texture size vs desired render size
      const textureScale = TILE_SIZE / texture.width;
      sprite.scale.set(textureScale, textureScale);
      sprite.zIndex = Z_TILE_SPRITES;

      this.container.addChild(sprite);
      this.trackSprite(spriteKey, sprite, x, y);
    } else if (sprite instanceof PIXI.Sprite) {
      // Update texture for current animation frame
      if (!texture) {
        // Texture evicted or still loading — hide rather than render a destroyed
        // texture (garbage-coloured square, issue #107). Re-shows when it lands.
        sprite.visible = false;
        return;
      }
      if (sprite.texture !== texture) {
        sprite.texture = texture;
        // Recalculate scale for new texture size
        const textureScale = TILE_SIZE / texture.width;
        sprite.scale.set(textureScale, textureScale);
      }
      sprite.visible = true;
    }
  }

  /**
   * Render a farm fence overlay at the bottom edge of a farm plot section.
   * Called when a soil tile has a non-soil tile below it (section boundary).
   * Fence renders ON TOP of crops so plants appear to grow behind the fence.
   */
  private renderFarmFence(x: number, y: number): void {
    const fenceKey = `${x},${y}_fence`;
    let sprite = this.sprites.get(fenceKey)?.sprite;

    const imageUrl = farmingAssets.farm_fence;
    const texture = this.resolveTexture(imageUrl);
    if (!texture) return;

    if (!sprite || sprite instanceof PIXI.Graphics) {
      if (sprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(fenceKey);
      }

      sprite = new PIXI.Sprite(texture);
      sprite.x = x * TILE_SIZE;
      sprite.y = y * TILE_SIZE + TILE_SIZE * 0.05;
      sprite.width = TILE_SIZE;
      sprite.height = TILE_SIZE;
      // Depth-sort as if feet are at bottom of tile — renders in front of crops above
      sprite.zIndex = Z_DEPTH_SORTED_BASE + (y + 1) * 10;

      this.container.addChild(sprite);
      this.trackSprite(fenceKey, sprite, x, y);
    } else if (sprite instanceof PIXI.Sprite) {
      if (sprite.texture !== texture) sprite.texture = texture;
      sprite.visible = true;
      sprite.zIndex = Z_DEPTH_SORTED_BASE + (y + 1) * 10;
    }
  }

  /**
   * Render a farm fence overlay at the top edge of a farm plot section.
   * Called when a soil tile has a non-soil tile above it (section boundary).
   * Fence overlaps the top of the dirt plot by ~20px so crops render in front.
   */
  private renderFarmFenceTop(x: number, y: number): void {
    const fenceKey = `${x},${y}_fence_top`;
    let sprite = this.sprites.get(fenceKey)?.sprite;

    const imageUrl = farmingAssets.farm_fence;
    const texture = this.resolveTexture(imageUrl);
    if (!texture) return;

    if (!sprite || sprite instanceof PIXI.Graphics) {
      if (sprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(fenceKey);
      }

      sprite = new PIXI.Sprite(texture);
      sprite.x = x * TILE_SIZE;
      // Position so the fence overlaps the top of the soil tile by ~5px
      sprite.y = y * TILE_SIZE - TILE_SIZE + 5;
      sprite.width = TILE_SIZE;
      sprite.height = TILE_SIZE;
      // Depth-sort behind the first row of crops
      sprite.zIndex = Z_DEPTH_SORTED_BASE + y * 10;

      this.container.addChild(sprite);
      this.trackSprite(fenceKey, sprite, x, y);
    } else if (sprite instanceof PIXI.Sprite) {
      if (sprite.texture !== texture) sprite.texture = texture;
      sprite.visible = true;
      sprite.zIndex = Z_DEPTH_SORTED_BASE + y * 10;
    }
  }

  /**
   * Render a farm fence side post at the left or right edge of a farm plot section.
   * The sprite is centred on the tile boundary; the right variant is a horizontal flip.
   */
  private renderFarmFenceSide(x: number, y: number, side: 'left' | 'right'): void {
    const fenceKey = `${x},${y}_fence_${side}`;
    let sprite = this.sprites.get(fenceKey)?.sprite;

    const imageUrl = farmingAssets.farm_fence_side;
    const texture = this.resolveTexture(imageUrl);
    if (!texture) return;

    if (!sprite || sprite instanceof PIXI.Graphics) {
      if (sprite instanceof PIXI.Graphics) {
        this.removeTrackedSprite(fenceKey);
      }

      sprite = new PIXI.Sprite(texture);
      sprite.width = TILE_SIZE;
      // Extend 5px beyond each end of the tile so the post reaches the fence rails
      sprite.height = TILE_SIZE + 10;

      if (side === 'left') {
        // Centre the post on the left edge of this tile
        // (sprite extends TILE_SIZE/2 into the non-soil tile on the left)
        sprite.x = x * TILE_SIZE - TILE_SIZE / 2;
        sprite.y = y * TILE_SIZE - 5;
      } else {
        // Flip horizontally, then centre on the right edge.
        // After negating scale.x, PixiJS draws from sprite.x leftward by TILE_SIZE,
        // so sprite.x = right edge + TILE_SIZE/2 puts the post centre on the boundary.
        sprite.scale.x = -sprite.scale.x;
        sprite.x = (x + 1) * TILE_SIZE + TILE_SIZE / 2;
        sprite.y = y * TILE_SIZE - 5;
      }

      // Depth-sort at the bottom of the tile (same as bottom fence)
      sprite.zIndex = Z_DEPTH_SORTED_BASE + (y + 1) * 10;

      this.container.addChild(sprite);
      this.trackSprite(fenceKey, sprite, x, y);
    } else if (sprite instanceof PIXI.Sprite) {
      if (sprite.texture !== texture) sprite.texture = texture;
      sprite.visible = true;
      sprite.zIndex = Z_DEPTH_SORTED_BASE + (y + 1) * 10;
    }
  }

  /**
   * Convert palette color class to hex color
   * Only supports palette colors: 'bg-palette-sage' → '#87AE73'
   * Results are cached for performance
   */
  private getHexFromTailwind(colorClass: string, _map: MapDefinition): number {
    // Check cache first
    const cached = TileLayer.hexColorCache.get(colorClass);
    if (cached !== undefined) {
      return cached;
    }

    // Extract palette color name: bg-palette-colorname
    const paletteMatch = colorClass.match(/bg-palette-(\w+)/);

    let result: number;
    if (paletteMatch) {
      const colorName = paletteMatch[1];
      const hex = getColorHexByName(colorName);

      if (!hex || hex === '#000000') {
        console.warn(
          `[TileLayer] Palette color "${colorName}" not found in palette.ts, defaulting to black`
        );
        result = 0x000000;
      } else {
        result = parseInt(hex.replace('#', ''), 16);
      }
    } else {
      // If not a palette color, warn and default to black
      console.warn(
        `[TileLayer] Invalid color format: "${colorClass}" - must use bg-palette-* format`
      );
      result = 0x000000;
    }

    // Cache the result
    TileLayer.hexColorCache.set(colorClass, result);
    return result;
  }

  private trackSprite(key: string, sprite: TileSprite, tileX: number, tileY: number): void {
    this.sprites.set(key, { sprite, tileX, tileY });
    this.tileGrid.attachKey(tileX, tileY, key, sprite, this.activeBuildEntry !== null);
  }

  private removeTrackedSprite(key: string): void {
    const tracked = this.sprites.get(key);
    if (!tracked) return;
    tracked.sprite.parent?.removeChild(tracked.sprite);
    tracked.sprite.destroy();
    this.sprites.delete(key);
    this.tileGrid.detachKey(tracked.tileX, tracked.tileY, key, tracked.sprite);
  }

  private cullSprites(range: VisibleRange): void {
    // Only toggle coordinates leaving or entering visibleRange.
    if (!this.tileGrid.applyRange(this.lastCull, range)) return;
    this.lastCull = { ...range };
  }

  /**
   * Update animated tiles (call every frame from game loop)
   * Advances frames sequentially based on elapsed time
   */
  updateAnimations(): void {
    if (this.animatedTiles.size === 0) return;

    const currentTime = Date.now();

    this.animatedTiles.forEach((animData, key) => {
      const spriteKey = `${key}_sprite`;
      const sprite = this.sprites.get(spriteKey)?.sprite;
      if (!sprite || !sprite.visible || sprite instanceof PIXI.Graphics) return;

      // Check if enough time has passed for next frame
      const elapsed = currentTime - animData.lastFrameTime;
      if (elapsed < animData.speed) return;

      // Advance to next frame (sequential, wrapping around)
      const nextFrame = (animData.currentFrame + 1) % animData.frames.length;

      // Update animation state
      animData.currentFrame = nextFrame;
      animData.lastFrameTime = currentTime;

      // Update texture and keep retained entry binding aligned with the active frame
      const imageUrl = animData.frames[nextFrame];
      const newTexture = textureManager.getTexture(imageUrl);
      const entry = this.tileGrid.get(animData.x, animData.y);
      if (entry) {
        entry.textures = [{ url: imageUrl, texture: newTexture }];
      }
      if (!newTexture) {
        sprite.visible = false;
        return;
      }
      if (sprite.texture !== newTexture) {
        sprite.texture = newTexture;
      }
    });
  }

  /**
   * Render (or update) a single map-wide TilingSprite for maps with backgroundTexture config.
   * Sits at Z_TILE_BASE_SPRITE (0.5) — above solid colour tiles (0) but below tile sprites (1).
   * Transparent areas of tile sprites let this texture show through.
   */
  private updateBackgroundTexture(
    map: MapDefinition,
    seasonKey: 'spring' | 'summer' | 'autumn' | 'winter'
  ): void {
    const config = map.backgroundTexture;

    if (!config) {
      if (this.bgTextureSprite) {
        this.bgTextureSprite.destroy();
        this.bgTextureSprite = null;
      }
      return;
    }

    const isVisible = !config.seasons || config.seasons.includes(seasonKey);
    const texture = textureManager.getTexture(config.image);

    if (!texture) {
      if (this.bgTextureSprite) this.bgTextureSprite.visible = false;
      return;
    }

    const gridSize = config.gridSize ?? 4;
    const mapWidth = map.width * TILE_SIZE;
    const mapHeight = map.height * TILE_SIZE;

    if (!this.bgTextureSprite) {
      this.bgTextureSprite = new PIXI.TilingSprite({ texture, width: mapWidth, height: mapHeight });
      this.bgTextureSprite.zIndex = Z_TILE_BASE_SPRITE;
      this.bgTextureSprite.x = 0;
      this.bgTextureSprite.y = 0;
      this.container.addChild(this.bgTextureSprite);
    } else {
      if (this.bgTextureSprite.texture !== texture) this.bgTextureSprite.texture = texture;
      this.bgTextureSprite.width = mapWidth;
      this.bgTextureSprite.height = mapHeight;
    }

    const tileScale = (TILE_SIZE * gridSize) / texture.width;
    this.bgTextureSprite.tileScale.set(tileScale);
    this.bgTextureSprite.visible = isVisible;
  }

  /**
   * Clear all sprites (when changing maps)
   */
  clear(): void {
    while (this.unsubscribers.length > 0) {
      this.unsubscribers.pop()?.();
    }
    // Crop sprites may be parented to the shared depth container rather than
    // this.container — remove from whichever parent they actually have before
    // destroying, mirroring SpriteLayer.clear().
    this.sprites.forEach(({ sprite }) => {
      sprite.parent?.removeChild(sprite);
      sprite.destroy();
    });
    this.sprites.clear();
    this.tileGrid.clear();
    this.lastCull = null;
    this.currentMap = null;
    this.hasRenderedEnvironment = false;
    this.currentSeason = null;
    this.currentTimeOfDay = null;
    this.currentWeather = undefined;
    this.lastFarmUpdateTrigger = null;
    this.targetedDirtyCount = 0;
    this.bulkFarmDirty = false;
    this.terrainOverlaysDirty = true;
    this.mapHasMineRock = false;
    this.mapHasLavaSea = false;
    this.mapHasThicket = false;
    this.activeBuildEntry = null;
    this.mineWalls.clear();
    this.lavaSea.clear();
    this.thicket.clear();
    this.lavaLight.clear();
    if (this.bgTextureSprite) {
      this.bgTextureSprite.destroy();
      this.bgTextureSprite = null;
    }
    this.colorCache.clear(); // Clear color cache when map changes
    this.animatedTiles.clear(); // Clear animated tile tracking
    debugLog('TileLayer', 'Cleared all sprites');
  }

  /**
   * Get sprite count (for debugging)
   */
  getSpriteCount(): { total: number; visible: number } {
    let visible = 0;
    this.sprites.forEach(({ sprite }) => {
      if (sprite.visible) visible++;
    });
    return {
      total: this.sprites.size,
      visible,
    };
  }
}
