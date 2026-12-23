/**
 * BackgroundImageLayer - PixiJS-based background image rendering for interiors
 *
 * Renders large background images instead of tile-by-tile for interior rooms.
 * Uses a unified layer system where images and NPCs can be defined together
 * with explicit z-ordering.
 *
 * Features:
 * - Large background images (hand-painted rooms)
 * - Unified layers array with images and NPCs
 * - Z-index ordering for precise depth control
 * - Parallax scrolling (layers move at different speeds)
 *
 * Usage:
 *   const bgLayer = new BackgroundImageLayer();
 *   bgLayer.setStage(app.stage);
 *   await bgLayer.loadLayers(map, mapId);
 *   bgLayer.updateCamera(cameraX, cameraY);
 */

import * as PIXI from 'pixi.js';
import { TILE_SIZE, TIMING } from '../../constants';
import { textureManager } from '../TextureManager';
import {
  type MapDefinition,
  type RoomLayer,
  type ImageRoomLayer,
  type NPC,
  type LayerCondition,
  type TimeLayerCondition,
} from '../../types';
import { RoomLights } from './RoomLights';
import { getRoomLayerUrls, matchesTimeCondition } from '../timeLayerCondition';
import { Z_PARALLAX_FAR, Z_PLAYER } from '../../zIndex';
import { npcManager } from '../../NPCManager';
import { gameState } from '../../GameState';
import { eventBus, GameEvent } from '../EventBus';
import { getCobwebsCleaned } from '../../data/questHandlers/altheaChoresHandler';
import { getMessCleaned } from '../../data/questHandlers/mrFoxPicnicHandler';
import { getBouldersCleared } from '../../data/questHandlers/wizardTrialsStrengthHandler';
import { TimeManager } from '../TimeManager';
import { debugLog } from '../debugLog';

interface LayerSprite {
  sprite: PIXI.Sprite;
  parallaxFactor: number;
  baseX: number;
  baseY: number;
  centered: boolean;
  width: number;
  height: number;
}

interface ViewportDimensions {
  width: number;
  height: number;
}

interface ScalingConfig {
  viewportScale: number;
  referenceWidth: number;
  referenceHeight: number;
  /** Pre-zoom viewport dimensions (CSS viewport divided by stage zoom) */
  viewportWidth: number;
  viewportHeight: number;
}

export class BackgroundImageLayer {
  // Background container for layers behind everything
  private backgroundContainer: PIXI.Container;
  // Foreground sprites added directly to stage (not in container) for proper z-index sorting
  private foregroundSpritesOnStage: PIXI.Sprite[] = [];
  private backgroundSprites: LayerSprite[] = [];
  private foregroundSprites: LayerSprite[] = [];
  private currentMapId: string | null = null;
  private loadGeneration = 0;
  private pendingLoad: { mapId: string; promise: Promise<void> } | null = null;
  private viewportDimensions: ViewportDimensions = { width: 0, height: 0 };
  private stageRef: PIXI.Container | null = null;
  // NPCs extracted from unified layers (with zIndexOverride set)
  private layerNPCs: NPC[] = [];
  // Viewport scaling configuration
  private scalingConfig: ScalingConfig | null = null;
  // Offset from dead centre for centered layers, so the crop that `cover`
  // scaling introduces follows the player instead of sitting static (issue #26).
  // Owned by App.tsx (getRoomPan) and pushed in every frame via setCenteredPan.
  private centeredPan: { x: number; y: number } = { x: 0, y: 0 };
  // Individual cobweb sprites tracked for dynamic show/hide on clean
  private cobwebLayerEntries: Array<{ sprite: PIXI.Sprite; cobwebId: number }> = [];
  // Individual mess pile sprites tracked for dynamic show/hide on clean
  private messPileLayerEntries: Array<{ sprite: PIXI.Sprite; pileId: number }> = [];
  // Individual boulder sprites tracked for dynamic show/hide on clear
  private boulderLayerEntries: Array<{ sprite: PIXI.Sprite; boulderId: number }> = [];
  // Wallpaper overlay sprites tracked for dynamic show on apply
  private wallpaperLayerEntries: Array<{
    sprite: PIXI.Sprite;
    mapId: string;
    wallpaperId: string;
  }> = [];
  // Time-conditioned sprites (day/sunset/night and seasonal backgrounds) tracked for periodic
  // re-check - the same poll also catches a season rolling over while the player is in the room
  private timeLayerEntries: Array<{ sprite: PIXI.Sprite; condition: TimeLayerCondition }> = [];
  // Paintings for another hour or season: not downloaded until the clock reaches them
  private laterTimeLayers: Array<{ layer: ImageRoomLayer; map: MapDefinition }> = [];
  private changingTimeLayers = false;
  // Flickering candles, each set lying over the painting it was cut from
  private roomLights: RoomLights[] = [];
  // Interval polling the game clock to toggle timeLayerEntries visibility, cleared in dispose()
  private timeCheckIntervalId: ReturnType<typeof setInterval> | null = null;
  // Unsubscribe functions for this instance's EventBus listeners, released in dispose()
  private eventUnsubscribers: Array<() => void> = [];

  constructor() {
    // Background container - behind all game content
    this.backgroundContainer = new PIXI.Container();
    this.backgroundContainer.sortableChildren = true;
    this.backgroundContainer.zIndex = Z_PARALLAX_FAR; // -100

    // Hide individual cobweb sprites when a cobweb is cleaned mid-room
    this.eventUnsubscribers.push(
      eventBus.on(GameEvent.COBWEB_CLEANED, ({ cobwebId }) => {
        for (const entry of this.cobwebLayerEntries) {
          if (entry.cobwebId === cobwebId) {
            entry.sprite.visible = false;
          }
        }
      })
    );

    // Hide mess pile sprites when cleaned (Mr Fox's Picnic)
    this.eventUnsubscribers.push(
      eventBus.on(GameEvent.MESS_PILE_CLEANED, ({ pileId }) => {
        for (const entry of this.messPileLayerEntries) {
          if (entry.pileId === pileId) {
            entry.sprite.visible = false;
          }
        }
      })
    );

    // Hide boulder sprites when cleared (Wizard Trials — Strength Trial)
    this.eventUnsubscribers.push(
      eventBus.on(GameEvent.BOULDER_CLEARED, ({ boulderId }) => {
        for (const entry of this.boulderLayerEntries) {
          if (entry.boulderId === boulderId) {
            entry.sprite.visible = false;
          }
        }
      })
    );

    // Show wallpaper overlay when applied (while player is already in the room)
    this.eventUnsubscribers.push(
      eventBus.on(GameEvent.WALLPAPER_APPLIED, ({ mapId, wallpaperId }) => {
        for (const entry of this.wallpaperLayerEntries) {
          if (entry.mapId === mapId && entry.wallpaperId === wallpaperId) {
            entry.sprite.visible = true;
          }
        }
      })
    );

    // Hide wallpaper overlay when removed
    this.eventUnsubscribers.push(
      eventBus.on(GameEvent.WALLPAPER_REMOVED, ({ mapId }) => {
        for (const entry of this.wallpaperLayerEntries) {
          if (entry.mapId === mapId) {
            entry.sprite.visible = false;
          }
        }
      })
    );

    // Periodically re-check day/night layer visibility against the game clock.
    // Nothing emits a regular "clock ticked" event, so this owns its own poll.
    this.timeCheckIntervalId = setInterval(
      () => void this.updateTimeLayers(),
      TIMING.TIME_LAYER_CHECK_MS
    );
  }

  /**
   * Set the stage reference for adding foreground sprites directly
   * This allows foreground layers to have individual z-indices that sort with player/NPCs
   */
  setStage(stage: PIXI.Container): void {
    this.stageRef = stage;
  }

  /**
   * Set viewport dimensions for centering calculations
   * Use canvas dimensions, not window dimensions, to handle browser zoom correctly
   */
  setViewportDimensions(width: number, height: number): void {
    this.viewportDimensions = { width, height };
  }

  /**
   * Set how far centered layers are offset from dead centre.
   *
   * `cover` scaling makes the artwork larger than the viewport on one axis; this
   * pan slides the crop so it follows the player, exactly as the camera does in
   * a tiled room. Pass the value App.tsx already folds into effectiveGridOffset,
   * so the artwork and everything positioned on top of it move together — a
   * mismatch here would slide the room out from under the collision grid.
   */
  setCenteredPan(x: number, y: number): void {
    if (this.centeredPan.x === x && this.centeredPan.y === y) return;
    this.centeredPan = { x, y };
    this.updateSpritesForScale();
  }

  /**
   * Pre-zoom stage position of a centered layer of the given scaled size: centred in the
   * viewport, then panned. One place, so every caller agrees.
   */
  private centeredPosition(scaledWidth: number, scaledHeight: number): { x: number; y: number } {
    const viewportWidth = this.scalingConfig?.viewportWidth ?? window.innerWidth;
    const viewportHeight = this.scalingConfig?.viewportHeight ?? window.innerHeight;
    return {
      x: (viewportWidth - scaledWidth) / 2 + this.centeredPan.x,
      y: (viewportHeight - scaledHeight) / 2 + this.centeredPan.y,
    };
  }

  /**
   * Set scaling configuration for viewport-relative rendering
   * When set, images scale to fill the viewport while maintaining aspect ratio
   */
  setScalingConfig(config: ScalingConfig | null): void {
    this.scalingConfig = config;
    // If scaling changed and we have sprites, update their positions/sizes
    if (config && (this.backgroundSprites.length > 0 || this.foregroundSprites.length > 0)) {
      this.updateSpritesForScale();
    }
  }

  /**
   * Update all sprite positions and sizes when viewport scale changes
   */
  private updateSpritesForScale(): void {
    if (!this.scalingConfig) return;

    const { viewportScale } = this.scalingConfig;

    // Update all sprites
    const allSprites = [...this.backgroundSprites, ...this.foregroundSprites];
    for (const layerSprite of allSprites) {
      // Scale the dimensions
      const scaledWidth = layerSprite.width * viewportScale;
      const scaledHeight = layerSprite.height * viewportScale;
      layerSprite.sprite.width = scaledWidth;
      layerSprite.sprite.height = scaledHeight;

      // Recalculate position for centered sprites
      if (layerSprite.centered) {
        const { x, y } = this.centeredPosition(scaledWidth, scaledHeight);
        layerSprite.sprite.x = x;
        layerSprite.sprite.y = y;
      } else {
        // Scale offset position too
        layerSprite.sprite.x = layerSprite.baseX * viewportScale;
        layerSprite.sprite.y = layerSprite.baseY * viewportScale;
      }
    }
    for (const lights of this.roomLights) lights.follow();
  }

  /**
   * Get the current viewport scale (for external components to use)
   */
  getViewportScale(): number {
    return this.scalingConfig?.viewportScale ?? 1.0;
  }

  /**
   * Load and render background layers for a map
   * Should be called when entering a background-image room
   *
   * @param map - The map definition
   * @param mapId - The map ID
   * @param _skipForeground - Ignored; retained for call compatibility. Foreground layers
   *   always load here and render as DOM for proper NPC z-ordering.
   */
  async loadLayers(
    map: MapDefinition,
    mapId: string,
    _skipForeground: boolean = true
  ): Promise<void> {
    if (this.pendingLoad?.mapId === mapId) return this.pendingLoad.promise;

    // Skip if already loaded for this map
    if (this.currentMapId === mapId && this.backgroundSprites.length > 0) {
      debugLog('BackgroundImageLayer', `Already loaded for ${mapId}, skipping`);
      return;
    }

    // Clear existing layers if map changed
    if (this.currentMapId !== mapId) {
      this.clear();
      this.currentMapId = mapId;
    }

    // Skip if not a background-image map
    if (map.renderMode !== 'background-image') {
      return;
    }

    const generation = this.loadGeneration;
    this.layerNPCs = [];
    const promise = (async () => {
      if (!map.layers?.length) return;
      await this.processUnifiedLayers(map.layers, map, generation);
      if (generation !== this.loadGeneration) return;
      if (this.layerNPCs.length > 0) {
        const existingNPCs = npcManager.getNPCsForMap(mapId);
        const layerIds = new Set(this.layerNPCs.map((npc) => npc.id));
        npcManager.registerNPCs(mapId, [
          ...existingNPCs.filter((npc) => !layerIds.has(npc.id)),
          ...this.layerNPCs,
        ]);
      }
    })();
    this.pendingLoad = { mapId, promise };
    try {
      await promise;
    } finally {
      if (this.pendingLoad?.promise === promise) this.pendingLoad = null;
    }
  }

  /**
   * Check if a layer's condition is met (returns true if layer should be shown)
   * A layer without a condition is always shown
   */
  private checkLayerCondition(condition: LayerCondition | undefined): boolean {
    if (!condition) {
      return true; // No condition = always show
    }

    if (condition.type === 'quest') {
      const isStarted = gameState.isQuestStarted(condition.questId);
      const isCompleted = gameState.isQuestCompleted(condition.questId);
      const isActive = isStarted && !isCompleted;

      switch (condition.showWhen) {
        case 'active':
          return isActive;
        case 'not_started':
          return !isStarted;
        case 'completed':
          return isCompleted;
        default:
          return true;
      }
    }

    if (condition.type === 'cobweb') {
      const cleaned = getCobwebsCleaned();
      return !cleaned[condition.cobwebId]; // show when NOT cleaned
    }

    if (condition.type === 'mess_pile') {
      const cleaned = getMessCleaned();
      return !cleaned[condition.pileId]; // show when NOT cleaned
    }

    if (condition.type === 'boulder') {
      const cleared = getBouldersCleared();
      return !cleared[condition.boulderId]; // show when NOT cleared
    }

    if (condition.type === 'wallpaper') {
      return gameState.getAppliedWallpaper(this.currentMapId ?? '') === condition.wallpaperId;
    }

    if (condition.type === 'time') {
      const { hour, season } = TimeManager.getCurrentTime();
      return matchesTimeCondition(condition, TimeManager.getFixedDayPhase(hour), season);
    }

    return true; // Unknown condition type = show by default
  }

  /**
   * Process unified layers array - handles both images and NPCs
   * All elements are added directly to stage with their z-index for proper sorting
   * Layers with conditions are only added if the condition is met
   */
  private async processUnifiedLayers(
    layers: RoomLayer[],
    map: MapDefinition,
    generation: number
  ): Promise<void> {
    if (!this.stageRef) {
      console.warn('[BackgroundImageLayer] Stage reference not set, cannot process unified layers');
      return;
    }

    // Ask for every painting at once; the loop below then places them in order.
    for (const url of getRoomLayerUrls(map)) textureManager.requestTexture(url);

    for (const layer of layers) {
      if (generation !== this.loadGeneration) return;
      if (
        layer.type === 'image' &&
        layer.condition?.type === 'time' &&
        !this.checkLayerCondition(layer.condition)
      ) {
        this.laterTimeLayers.push({ layer, map });
        continue;
      }
      const isCobwebLayer = layer.condition?.type === 'cobweb';
      const isMessPileLayer = layer.condition?.type === 'mess_pile';
      const isBoulderLayer = layer.condition?.type === 'boulder';
      const isWallpaperLayer = layer.condition?.type === 'wallpaper';
      const isTimeLayer = layer.condition?.type === 'time';
      const isDynamicLayer =
        isCobwebLayer || isMessPileLayer || isBoulderLayer || isWallpaperLayer || isTimeLayer;

      // For quest conditions: skip the layer entirely if condition not met.
      // For dynamic layers (cobweb/mess_pile/boulder/wallpaper/time): always create so they can be
      // shown/hidden at runtime.
      if (!isDynamicLayer && !this.checkLayerCondition(layer.condition)) {
        continue;
      }

      if (layer.type === 'image') {
        // Image layer - add directly to stage for proper z-index sorting
        const layerSprite = await this.createImageLayerSprite(layer, map);
        if (generation !== this.loadGeneration) {
          layerSprite?.sprite.destroy();
          return;
        }
        if (layerSprite) {
          // Cobweb layers: set initial visibility and register for live toggling
          if (isCobwebLayer && layer.condition?.type === 'cobweb') {
            const cobwebId = layer.condition.cobwebId;
            layerSprite.sprite.visible = this.checkLayerCondition(layer.condition);
            this.cobwebLayerEntries.push({ sprite: layerSprite.sprite, cobwebId });
          }

          // Mess pile layers: set initial visibility and register for live toggling
          if (isMessPileLayer && layer.condition?.type === 'mess_pile') {
            const pileId = layer.condition.pileId;
            layerSprite.sprite.visible = this.checkLayerCondition(layer.condition);
            this.messPileLayerEntries.push({ sprite: layerSprite.sprite, pileId });
          }

          // Boulder layers: set initial visibility and register for live toggling
          if (isBoulderLayer && layer.condition?.type === 'boulder') {
            const boulderId = layer.condition.boulderId;
            layerSprite.sprite.visible = this.checkLayerCondition(layer.condition);
            this.boulderLayerEntries.push({ sprite: layerSprite.sprite, boulderId });
          }

          // Wallpaper layers: set initial visibility and register for live show on apply
          if (isWallpaperLayer && layer.condition?.type === 'wallpaper') {
            const wallpaperId = layer.condition.wallpaperId;
            layerSprite.sprite.visible = this.checkLayerCondition(layer.condition);
            this.wallpaperLayerEntries.push({
              sprite: layerSprite.sprite,
              mapId: this.currentMapId ?? '',
              wallpaperId,
            });
          }

          this.addLayerSprite(layer, layerSprite);
        }
      } else if (layer.type === 'npc') {
        // NPC layer - extract NPC with zIndexOverride set from layer's zIndex
        const npcWithZIndex: NPC = {
          ...layer.npc,
          zIndexOverride: layer.zIndex,
        };
        this.layerNPCs.push(npcWithZIndex);
      }
    }
  }

  /** Put a finished layer on the stage, and register it with the clock if it follows the time. */
  private addLayerSprite(layer: ImageRoomLayer, layerSprite: LayerSprite): void {
    if (layer.condition?.type === 'time') {
      layerSprite.sprite.visible = this.checkLayerCondition(layer.condition);
      this.timeLayerEntries.push({ sprite: layerSprite.sprite, condition: layer.condition });
    }
    // Categorize by z-index for reference (background vs foreground)
    if (layer.zIndex < Z_PLAYER) this.backgroundSprites.push(layerSprite);
    else this.foregroundSprites.push(layerSprite);
    this.stageRef?.addChild(layerSprite.sprite);
    this.foregroundSpritesOnStage.push(layerSprite.sprite);
    if (layer.lights && layer.artWidth) {
      const lights = new RoomLights(layerSprite.sprite, layer.lights, layer.artWidth);
      this.stageRef?.addChild(lights.container);
      this.roomLights.push(lights);
    }
  }

  /**
   * Re-check the game clock and toggle visibility of any time-conditioned layers
   * (e.g. day/sunset/night backgrounds). Called on a periodic interval since nothing
   * emits a regular "clock ticked" event.
   *
   * A painting whose hour has come is downloaded first; the old one stays up
   * until it is here, so sunset never begins with an empty sky.
   */
  private async updateTimeLayers(): Promise<void> {
    if (this.changingTimeLayers) return;
    const due = this.laterTimeLayers.filter(({ layer }) => this.checkLayerCondition(layer.condition));
    if (due.length > 0) {
      const generation = this.loadGeneration;
      this.changingTimeLayers = true;
      const arrived = await Promise.all(
        due.map(async (entry) => ({
          entry,
          layerSprite: await this.createImageLayerSprite(entry.layer, entry.map),
        }))
      ).finally(() => {
        this.changingTimeLayers = false;
      });
      if (generation !== this.loadGeneration) {
        arrived.forEach(({ layerSprite }) => layerSprite?.sprite.destroy());
        return;
      }
      for (const { entry, layerSprite } of arrived) {
        if (!layerSprite) continue;
        this.addLayerSprite(entry.layer, layerSprite);
        this.laterTimeLayers = this.laterTimeLayers.filter((later) => later !== entry);
      }
      // A failed download keeps the old painting up and is tried again at the next check.
      if (arrived.some(({ layerSprite }) => !layerSprite)) return;
    }
    if (this.timeLayerEntries.length === 0) return;
    const { hour, season } = TimeManager.getCurrentTime();
    const phase = TimeManager.getFixedDayPhase(hour);
    for (const entry of this.timeLayerEntries) {
      entry.sprite.visible = matchesTimeCondition(entry.condition, phase, season);
    }
  }

  /**
   * Get NPCs extracted from unified layers (with zIndexOverride set)
   * Call this after loadLayers to get NPCs that should be rendered
   * @param forMapId - Only return NPCs if they belong to this map (prevents stale data)
   */
  getLayerNPCs(forMapId?: string): NPC[] {
    // If a map ID is provided, only return NPCs if they belong to that map
    // This prevents stale NPCs from appearing on wrong maps during transitions
    if (forMapId && this.currentMapId !== forMapId) {
      return [];
    }
    return this.layerNPCs;
  }

  /**
   * Create a sprite for an image layer
   * Sprites are added directly to stage for proper z-index sorting with player/NPCs
   */
  private async createImageLayerSprite(
    layer: ImageRoomLayer,
    map: MapDefinition
  ): Promise<LayerSprite | null> {
    // Ensure texture is loaded
    let texture = textureManager.getTexture(layer.image);

    if (!texture) {
      try {
        texture = await textureManager.loadTexture(layer.image, layer.image);
      } catch (err) {
        console.error(
          `[BackgroundImageLayer] Failed to load foreground texture: ${layer.image}`,
          err
        );
        return null;
      }
    }

    if (!texture) {
      console.warn(`[BackgroundImageLayer] Foreground texture not available: ${layer.image}`);
      return null;
    }

    const sprite = new PIXI.Sprite(texture);

    // Determine sprite size based on layer options
    let targetWidth: number;
    let targetHeight: number;

    if (layer.width && layer.height) {
      targetWidth = layer.width;
      targetHeight = layer.height;
    } else if (layer.useNativeSize) {
      // Native size of the full-resolution art, not of the @half variant a
      // phone may have loaded in its place.
      const variantScale = textureManager.getVariantScale(layer.image);
      targetWidth = texture.width * variantScale;
      targetHeight = texture.height * variantScale;
    } else {
      const mapWidthPx = map.width * TILE_SIZE;
      const mapHeightPx = map.height * TILE_SIZE;
      targetWidth = mapWidthPx;
      targetHeight = mapHeightPx;
    }

    const scale = layer.scale ?? 1.0;
    // Base dimensions (before viewport scaling)
    const baseWidth = targetWidth * scale;
    const baseHeight = targetHeight * scale;

    // Apply viewport scaling if configured
    const viewportScale = this.scalingConfig?.viewportScale ?? 1.0;
    const finalWidth = baseWidth * viewportScale;
    const finalHeight = baseHeight * viewportScale;
    sprite.width = finalWidth;
    sprite.height = finalHeight;

    // Calculate position
    let baseX = layer.offsetX ?? 0;
    let baseY = layer.offsetY ?? 0;

    if (layer.centered) {
      // Use scaling config viewport dimensions for consistent centering
      const centred = this.centeredPosition(finalWidth, finalHeight);
      baseX = centred.x;
      baseY = centred.y;
    } else {
      // Scale offset positions too
      baseX *= viewportScale;
      baseY *= viewportScale;
    }

    sprite.x = baseX;
    sprite.y = baseY;

    // IMPORTANT: Use the layer's z-index for proper depth sorting with player/NPCs
    // The shop counter (z-index 65) will sort between fox (50) and player (100)
    sprite.zIndex = layer.zIndex;
    sprite.alpha = layer.opacity ?? 1.0;

    return {
      sprite,
      parallaxFactor: layer.parallaxFactor ?? 1.0,
      baseX: layer.offsetX ?? 0, // Store original base position (before viewport scaling)
      baseY: layer.offsetY ?? 0,
      centered: layer.centered ?? false,
      width: baseWidth, // Store base width (before viewport scaling)
      height: baseHeight, // Store base height (before viewport scaling)
    };
  }

  /**
   * Update camera position with parallax effect
   * Different layers move at different speeds based on parallaxFactor
   * Centered layers stay fixed in the viewport center
   */
  updateCamera(cameraX: number, cameraY: number): void {
    // Use scaling config viewport dimensions for consistent positioning
    const viewportScale = this.scalingConfig?.viewportScale ?? 1.0;

    // Update background sprites
    for (const layerSprite of this.backgroundSprites) {
      // Apply viewport scale to dimensions
      const scaledWidth = layerSprite.width * viewportScale;
      const scaledHeight = layerSprite.height * viewportScale;

      if (layerSprite.centered) {
        // Centered layers ignore the tiled-room camera; they sit in the viewport
        // centre, offset by the pan that follows the player through the crop.
        const { x, y } = this.centeredPosition(scaledWidth, scaledHeight);
        layerSprite.sprite.x = x;
        layerSprite.sprite.y = y;
      } else {
        // Normal parallax scrolling (with scaled positions)
        const offsetX = cameraX * (1 - layerSprite.parallaxFactor);
        const offsetY = cameraY * (1 - layerSprite.parallaxFactor);
        layerSprite.sprite.x = layerSprite.baseX * viewportScale + offsetX - cameraX;
        layerSprite.sprite.y = layerSprite.baseY * viewportScale + offsetY - cameraY;
      }

      // Update sprite dimensions
      layerSprite.sprite.width = scaledWidth;
      layerSprite.sprite.height = scaledHeight;
    }

    // Update foreground sprites
    for (const layerSprite of this.foregroundSprites) {
      // Apply viewport scale to dimensions
      const scaledWidth = layerSprite.width * viewportScale;
      const scaledHeight = layerSprite.height * viewportScale;

      if (layerSprite.centered) {
        // Centered layers ignore the tiled-room camera; they sit in the viewport
        // centre, offset by the pan that follows the player through the crop.
        const { x, y } = this.centeredPosition(scaledWidth, scaledHeight);
        layerSprite.sprite.x = x;
        layerSprite.sprite.y = y;
      } else {
        // Normal parallax scrolling (with scaled positions)
        const offsetX = cameraX * (1 - layerSprite.parallaxFactor);
        const offsetY = cameraY * (1 - layerSprite.parallaxFactor);
        layerSprite.sprite.x = layerSprite.baseX * viewportScale + offsetX - cameraX;
        layerSprite.sprite.y = layerSprite.baseY * viewportScale + offsetY - cameraY;
      }

      // Update sprite dimensions
      layerSprite.sprite.width = scaledWidth;
      layerSprite.sprite.height = scaledHeight;
    }
    for (const lights of this.roomLights) lights.follow();
  }

  /**
   * Check if this layer is active (has loaded sprites)
   */
  isActive(): boolean {
    return this.backgroundSprites.length > 0 || this.foregroundSprites.length > 0;
  }

  /**
   * Get render mode status
   */
  getRenderMode(): 'tiled' | 'background-image' | null {
    if (this.backgroundSprites.length > 0 || this.foregroundSprites.length > 0) {
      return 'background-image';
    }
    return null;
  }

  /**
   * Clear all sprites (when leaving a background-image room)
   */
  clear(): void {
    this.loadGeneration++;
    this.pendingLoad = null;
    for (const lights of this.roomLights) lights.destroy();
    this.roomLights = [];
    // Destroy background sprites
    for (const layerSprite of this.backgroundSprites) {
      layerSprite.sprite.destroy();
    }
    this.backgroundSprites = [];

    // Remove foreground sprites from stage and destroy them
    for (const sprite of this.foregroundSpritesOnStage) {
      if (this.stageRef && sprite.parent === this.stageRef) {
        this.stageRef.removeChild(sprite);
      }
      sprite.destroy();
    }
    this.foregroundSpritesOnStage = [];
    this.foregroundSprites = [];

    // Clear layer NPCs
    this.layerNPCs = [];

    // Reset the pan so the next room starts centred rather than inheriting the
    // previous room's crop offset for a frame.
    this.centeredPan = { x: 0, y: 0 };

    // Clear cobweb sprite tracking (sprites already destroyed above)
    this.cobwebLayerEntries = [];
    // Clear mess pile sprite tracking
    this.messPileLayerEntries = [];
    // Clear boulder sprite tracking
    this.boulderLayerEntries = [];
    // Clear wallpaper sprite tracking
    this.wallpaperLayerEntries = [];
    // Clear time-conditioned sprite tracking (the interval itself keeps running)
    this.timeLayerEntries = [];
    this.laterTimeLayers = [];

    this.currentMapId = null;
  }

  /**
   * Permanently discard this instance: clears sprites and unsubscribes its
   * EventBus listeners. Use this (not clear()) when the instance itself is
   * being thrown away — e.g. on WebGL context-loss re-initialization or
   * component unmount — since clear() alone leaves the constructor's
   * COBWEB_CLEANED/MESS_PILE_CLEANED/WALLPAPER_* listeners subscribed forever.
   */
  dispose(): void {
    this.clear();
    this.eventUnsubscribers.forEach((unsubscribe) => unsubscribe());
    this.eventUnsubscribers = [];
    if (this.timeCheckIntervalId !== null) {
      clearInterval(this.timeCheckIntervalId);
      this.timeCheckIntervalId = null;
    }
  }

  /**
   * Get the background container for adding to stage (behind game content)
   */
  getContainer(): PIXI.Container {
    return this.backgroundContainer;
  }

  /**
   * Get layer counts (for debugging)
   */
  getLayerCounts(): { background: number; foreground: number } {
    return {
      background: this.backgroundSprites.length,
      foreground: this.foregroundSprites.length,
    };
  }
}
