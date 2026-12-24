/**
 * Map Types
 *
 * Types related to map definitions and transitions:
 * - Transition (map exit/entrance definitions)
 * - MapRenderMode ('tiled' or 'background-image')
 * - RoomLayer (unified layer system for background-image rooms)
 * - WindowView (windows showing outside scenes)
 * - MapDefinition (complete map definition)
 * - GridString (character-based grid for map editing)
 */

import { type TileType, type Position } from './core';
import { type NPC } from './npc';

// Size tier type for transition restrictions (-3 to +3)
export type SizeTier = -3 | -2 | -1 | 0 | 1 | 2 | 3;

// Map transition/exit definition
export interface Transition {
  fromPosition: Position;
  tileType: TileType;
  toMapId: string; // Target map ID, or "RANDOM_FOREST", "RANDOM_CAVE", etc.
  toPosition: Position;
  label?: string; // Optional description like "To Village"
  // Conditional access - transition only available if quest condition is met
  requiresQuest?: string; // Quest ID that must be started
  blockedMessage?: string; // Player-facing explanation when a quest gate is closed
  requiresQuestStage?: number; // Specific quest stage required (optional, defaults to any stage > 0)
  // Size restrictions - player must be within tier range to use transition
  minSizeTier?: SizeTier; // Minimum size tier required (e.g., -2 = must be at least "Very Small")
  maxSizeTier?: SizeTier; // Maximum size tier allowed (e.g., 1 = cannot be larger than "Large")
  // Audio hint - plays door sound when transitioning (for building entries/exits)
  hasDoor?: boolean;
  // If set, using this transition plays the named cutscene instead of transitioning
  // immediately — the cutscene's own onComplete (or a dialogue choice's triggerCutscene)
  // decides where the player actually ends up.
  precedingCutsceneId?: string;
}

// ============================================================================
// Background Interior System Types
// ============================================================================

/**
 * Render mode for maps
 * - 'tiled': Traditional tile-based rendering (default)
 * - 'background-image': Large background image with walkmesh collision grid
 */
export type MapRenderMode = 'tiled' | 'background-image';

// ============================================================================
// Unified Room Layer System
// ============================================================================

/**
 * Condition for showing/hiding a room layer based on quest state
 */
export interface QuestLayerCondition {
  type: 'quest';
  questId: string;
  /** When to show the layer: 'active' (started but not completed), 'not_started', or 'completed' */
  showWhen: 'active' | 'not_started' | 'completed';
}

/**
 * Condition for showing/hiding a room layer based on individual cobweb cleaned state
 * The layer is visible when the cobweb has NOT been cleaned yet
 */
export interface CobwebLayerCondition {
  type: 'cobweb';
  cobwebId: number; // 0–4
  showWhen: 'not_cleaned';
}

/**
 * Condition for showing/hiding a mess pile overlay (Mr Fox's Picnic quest).
 * The layer is visible when the pile has NOT been cleaned yet.
 */
export interface MessPileLayerCondition {
  type: 'mess_pile';
  pileId: number; // 0–2
  showWhen: 'not_cleaned';
}

/**
 * Condition for showing/hiding a boulder overlay (Wizard Trials — Strength Trial).
 * The layer is visible when the boulder has NOT been cleared yet.
 */
export interface BoulderLayerCondition {
  type: 'boulder';
  boulderId: number; // 0–5
  showWhen: 'not_cleared';
}

/**
 * Condition for showing/hiding a room layer based on an applied wallpaper.
 * The layer is visible when the specified wallpaper is currently applied to the map.
 */
export interface WallpaperLayerCondition {
  type: 'wallpaper';
  wallpaperId: string; // e.g. 'furniture_strawberry_wallpaper'
}

/** Fixed game-clock window - see TimeManager.getFixedDayPhase. */
export type FixedDayPhase = 'day' | 'sunset' | 'night';

/** Season names as TimeManager's Season enum spells them. */
export type LayerSeason = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

/**
 * Condition for showing/hiding a room layer based on a fixed game-clock window
 * and/or the season.
 * 'day' = 6am-8pm, 'sunset' = 8pm-9pm, 'night' = 9pm-6am (see TimeManager.getFixedDayPhase).
 * This is a fixed clock window, independent of the seasonal TimeOfDay (dawn/dusk)
 * system used for lighting. Both fields are optional so a layer can be seasonal
 * only (e.g. winter foreground rocks shown at every hour).
 */
export interface TimeLayerCondition {
  type: 'time';
  /** Omitted = any time of day */
  showWhen?: FixedDayPhase | FixedDayPhase[];
  /** Omitted = every season */
  seasons?: LayerSeason[];
}

/** Union of all supported layer condition types */
export type LayerCondition = QuestLayerCondition | CobwebLayerCondition | MessPileLayerCondition | BoulderLayerCondition | WallpaperLayerCondition | TimeLayerCondition;

/**
 * Base properties shared by all room layer types
 */
interface BaseRoomLayer {
  zIndex: number; // Layer order - see zIndex.ts for constants
  parallaxFactor?: number; // Camera scroll multiplier (default: 1.0)
  opacity?: number; // 0.0 - 1.0 (default: 1.0)
  /** Optional condition - layer only renders when condition is met */
  condition?: LayerCondition;
}

/**
 * Image layer - renders a background/foreground image
 */
export interface ImageRoomLayer extends BaseRoomLayer {
  type: 'image';
  image: string; // Path to image
  offsetX?: number; // Position offset in pixels
  offsetY?: number;
  scale?: number; // Scale multiplier
  useNativeSize?: boolean; // Use image's natural dimensions
  width?: number; // Override width in pixels
  height?: number; // Override height in pixels
  centered?: boolean; // Center image in viewport
  /** Painted flames that flicker. Needs `artWidth`. */
  lights?: RoomLight[];
  /** Width of the full-size painting in pixels, which `lights` are measured in */
  artWidth?: number;
}

/** An oval of a room's painting that brightens and dims like firelight (see RoomLights). */
export interface RoomLight {
  /** Middle of the oval, in pixels of the full-size painting */
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  /** Most light it can add: 0 = none, 1 = the painting's own brightness again */
  strength: number;
}

/**
 * NPC layer - places an NPC at a specific z-depth
 * The NPC's zIndexOverride will be set from the layer's zIndex
 */
export interface NPCRoomLayer extends BaseRoomLayer {
  type: 'npc';
  npc: NPC; // The NPC definition (from factory function)
}

/**
 * Unified room layer - can be an image or an NPC
 * Layers are rendered in zIndex order, allowing precise control over depth
 *
 * Example usage in shop.ts:
 * ```
 * layers: [
 *   { type: 'image', image: 'back.png', zIndex: Z_PARALLAX_FAR, ... },
 *   { type: 'npc', npc: createShopkeeperNPC(...), zIndex: Z_SPRITE_BACKGROUND },
 *   { type: 'image', image: 'counter.png', zIndex: Z_INTERIOR_FOREGROUND, ... },
 *   // Player is implicitly at Z_PLAYER (100)
 * ]
 * ```
 */
export type RoomLayer = ImageRoomLayer | NPCRoomLayer;

/**
 * Window view showing outside scenes through interior windows
 * Creates depth by showing parallax-scrolled outside view masked by window shape
 */
/** A single slow-drifting decorative cloud, rendered as a viewport-fixed DOM overlay. */
export interface AmbientCloudConfig {
  image: string; // Cloud sprite path
  topPercent: number; // Vertical position, % of viewport height
  durationSeconds: number; // Time for one full crossing - larger = slower
  widthPx?: number; // Rendered width in px (default 320)
  opacity?: number; // 0-1 (default 1)
  delaySeconds?: number; // Stagger start when using multiple clouds (default 0)
}

export interface WindowView {
  x: number; // Window position in tiles
  y: number;
  width: number; // Window size in tiles
  height: number;
  outsideImage?: string; // Static image to show through window
  outsideMapId?: string; // Alternative: reference another map (future)
  parallaxFactor?: number; // How slowly the outside moves (default: 0.3 = far away)
  tint?: number; // Colour tint as hex (e.g., 0xAADDFF for blue sky)
  blur?: number; // Gaussian blur amount (0-10)
}

/**
 * One piece of a room prop. Geometry is in fractions of the prop's box
 * (0..1 from its top-left corner), so a prop can be resized as a whole.
 */
export type RoomPropPart =
  | {
      kind: 'image';
      image: string; // Asset URL (assets-optimized)
      left: number;
      top: number;
      width: number;
      height: number;
      rotationDeg?: number; // Rotated about the part's own centre
    }
  | {
      /** A flat painted panel, e.g. the blank canvas resting on the easel */
      kind: 'panel';
      left: number;
      top: number;
      width: number;
      height: number;
      fill: number; // 0xRRGGBB
      stroke: number; // 0xRRGGBB
    };

/**
 * Static scenery drawn on top of a background-image room and depth-sorted with
 * the player. Anything that must pass behind or in front of a walking character
 * has to live in the PixiJS depth-sorted container: the DOM world layer sits
 * above the whole canvas, so no CSS z-index can put DOM art behind the player.
 */
export interface RoomProp {
  id: string;
  /** Bottom-centre of the prop, in tiles. Its y is the depth line the player sorts against. */
  anchor: Position;
  width: number; // tiles
  height: number; // tiles
  parts: RoomPropPart[]; // Drawn in order, back to front
}

/** A light placed on a map in tile units (see MapDefinition.lights). */
export interface MapLight {
  x: number; // Tile X of the glow's centre (fractional allowed)
  y: number; // Tile Y of the glow's centre (fractional allowed)
  radiusTiles?: number; // Glow radius in tiles (default: 3.5)
  color?: number; // Glow tint hex (default: 0xFFA54F amber)
  intensity?: number; // Base brightness (default: 1.0); above 1 brightens the glow further
  flickerAmount?: number; // Flicker intensity 0-1 (default: 0.15)
}

// Map definition
export interface MapDefinition {
  id: string;
  name: string;
  width: number;
  height: number;
  grid: TileType[][]; // 2D array of tiles (collision in background-image mode)
  colorScheme: string; // References a ColorScheme by name
  isRandom: boolean; // True if procedurally generated
  spawnPoint: Position; // Default spawn position
  transitions: Transition[]; // Exit/entrance definitions
  npcs?: NPC[]; // NPCs in this map (optional)
  hasClouds?: boolean; // Show cloud shadows (default: false, set true for outdoor areas)
  /**
   * Show the parallax tree crowns framing the bottom of the screen. Defaults
   * by colour scheme (village, forest, water_area — see data/foregroundParallax.ts);
   * set explicitly to override.
   */
  foregroundParallax?: boolean;
  ambientClouds?: AmbientCloudConfig[]; // Slow-drifting decorative sky clouds (optional)
  borderTileType?: TileType; // Tile rendered outside map bounds (e.g. OAK_TREE for a forest clearing)

  // Background interior system (optional)
  renderMode?: MapRenderMode; // Default: 'tiled'
  layers?: RoomLayer[]; // All layers (images + NPCs) in z-order
  /** Override colorScheme used ONLY for DarknessLayer's night-tint lookup
   *  (see DARKNESS_CONFIG in utils/pixi/DarknessLayer.ts). Use this when a room needs
   *  outdoor-style night darkening but must keep its real `colorScheme` for tile-colour
   *  and indoor/outdoor placement rules (e.g. a background-image outdoor room whose
   *  colorScheme is 'indoor'). Falls back to `colorScheme` when unset. */
  darknessColorScheme?: string;
  /** How dark it is here at any hour, 0 to 1, in place of the colour scheme's usual darkness. */
  darkness?: number;
  /** Lava levels only: how dark it is away from the lava, from 0 (bright) to 1 (utils/pixi/LavaLight.ts). */
  lavaDarkness?: number;
  /**
   * Flickering lights that belong to the map rather than a tile — candles and
   * lamps painted into a background room's artwork. Positions may be
   * fractional; F3 → click shows the exact spot under the pointer.
   */
  lights?: MapLight[];
  windowViews?: WindowView[]; // Windows showing outside scenes
  sourceMapId?: string; // For window views: which map player came from
  characterScale?: number; // Scale multiplier for player/NPCs (default: 1.0)
  gridOffset?: Position; // Offset for grid/player/NPC rendering (pixels) - use with centered images
  gridTileSize?: number; // Override TILE_SIZE for this map (pixels) - useful for background-image rooms

  // Viewport-relative scaling (for background-image rooms)
  // If set, content scales to fill the viewport while maintaining aspect ratio
  referenceViewport?: {
    width: number; // Viewport width the room was designed for (e.g., 1920)
    height: number; // Viewport height the room was designed for (e.g., 1080)
  };

  /**
   * Fixed scenery placed on the walk grid (the easel in the player’s room). Rendered by PixiJS
   * in the depth-sorted container, so it sorts against the player's feet like a
   * placed item — see utils/pixi/RoomPropsLayer.ts. Not interactive and not part
   * of the save: an interaction on the same tile comes from its own provider.
   */
  props?: RoomProp[];

  /** Force the player to render as a DOM element (z-index sorted) instead of via PixiJS.
   *  No map needs this any more: it existed for the hearth fire, which was a DOM GIF
   *  that had to sort behind the player, and that is a PixiJS AnimatedSprite now. It
   *  costs a React commit on every frame the player moves (see useMovementController's
   *  snapshotEveryFrame), so think twice before setting it. */
  useDOMPlayer?: boolean;

  /** Map-wide tileable background texture, rendered between the solid colour layer and tile sprites.
   *  Transparent parts of tile sprites let this texture show through. */
  backgroundTexture?: {
    image: string; // Asset URL
    gridSize?: number; // Tiles per texture repeat (default 4)
    seasons?: ('spring' | 'summer' | 'autumn' | 'winter')[]; // Seasons to show; if omitted, always visible
  };
}

// Simple character-based grid for child-friendly map editing
export type GridString = string; // Multi-line string with character codes
