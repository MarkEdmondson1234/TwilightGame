/**
 * Sprite Metadata Definitions
 *
 * Multi-tile sprite definitions for foreground/background rendering.
 * Each entry defines the visual size, collision box, and rendering properties
 * for sprites that span multiple tiles.
 *
 * Extracted from constants.ts for better organisation.
 */

import { TileType, type SpriteMetadata } from '../types';
import { tileAssets, orchardAssets } from '../assets';

export const SPRITE_METADATA: SpriteMetadata[] = [
  {
    tileType: TileType.RUG,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall
    offsetX: -0.5, // Center horizontally (extend 0.5 tiles left)
    offsetY: -0.5, // Center vertically (extend 0.5 tiles up)
    image: tileAssets.rug_cottagecore,
    // No collision - rugs are walkable
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.BED,
    spriteWidth: 3, // 3 tiles wide (square bed)
    spriteHeight: 3, // 3 tiles tall (square aspect ratio)
    offsetX: -1, // Center horizontally (extend 1 tile left)
    offsetY: -1, // Center vertically (extend 1 tile up)
    image: tileAssets.cottage_bed,
    // Disable all CSS transforms for clean furniture rendering
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision: 2x2 centered on the mattress area
    collisionWidth: 1.5,
    collisionHeight: 2,
    collisionOffsetX: -0.2, // Centered
    collisionOffsetY: 0, // Centered
  },
  {
    tileType: TileType.BUSH,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.hawthorn_summer, // Seasonal images handled by TILE_LEGEND
    // Collision only at the base (1x1)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle scaling only, no rotation/brightness for bushes
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.98, max: 1.02 },
  },
  {
    tileType: TileType.BRAMBLES,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.brambles_summer, // Seasonal images handled by TILE_LEGEND
    // Collision at the base (1x1)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle scaling, flipping for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  {
    tileType: TileType.HAZEL_BUSH,
    spriteWidth: 4, // 4 tiles wide
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center horizontally on tile
    offsetY: -3, // Extends 3 tiles upward
    image: tileAssets.hazel_bush_summer, // Seasonal images handled by TILE_LEGEND
    // Collision at the base (1x1)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle scaling, flipping for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  {
    tileType: TileType.BLUEBERRY_BUSH,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall
    offsetX: -1, // Center horizontally on tile
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.blueberry_bush_summer, // Seasonal images handled by TILE_LEGEND
    // Collision at the base (1x1)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle scaling, flipping for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  {
    tileType: TileType.VILLAGE_FLOWERS,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.village_flowers_summer, // Seasonal images handled by TILE_LEGEND
    // Collision: walkable (no collision)
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    depthLineOffset: 1, // Depth line at sprite base so player can walk behind flowers
    // Transform controls: flipping for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation
  },
  {
    tileType: TileType.ROSEBUSH_PINK,
    spriteWidth: 2,
    spriteHeight: 2,
    offsetX: -0.5,
    offsetY: -1,
    image: tileAssets.rosebush_pink,
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 },
    depthLineOffset: 1, // Depth line at base so bush renders in front of player
  },
  {
    tileType: TileType.ROSEBUSH_RED,
    spriteWidth: 2,
    spriteHeight: 2,
    offsetX: -0.5,
    offsetY: -1,
    image: tileAssets.rosebush_red,
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 },
    depthLineOffset: 1,
  },
  // ============================================
  // Deep Forest Plants (Sacred Grove)
  // ============================================
  {
    tileType: TileType.MOONPETAL,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall
    offsetX: -1, // Center horizontally on tile (extend 1 tile left)
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.moonpetal_spring_summer_day, // Default image (time-of-day handled by TileLayer)
    // Collision: walkable (no collision) - magical plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  {
    tileType: TileType.ADDERSMEAT,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall
    offsetX: -1, // Center horizontally on tile (extend 1 tile left)
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.addersmeat_spring_summer_day, // Default image (time-of-day handled by TileLayer)
    // Collision: walkable (no collision) - magical plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  {
    tileType: TileType.WOLFSBANE,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: 0, // No horizontal offset (2x2 centered on anchor)
    offsetY: -1, // Extends 1 tile upward from anchor
    image: tileAssets.wolfsbane,
    // Collision: walkable (no collision) - forageable plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
  },
  // ============================================
  // Common Forageable Plants (Multiple Maps)
  // ============================================
  {
    tileType: TileType.FOREST_MUSHROOM,
    spriteWidth: 1, // 1 tile wide (single tile)
    spriteHeight: 1, // 1 tile tall (square image)
    offsetX: 0, // No offset needed for 1x1
    offsetY: 0, // No offset needed for 1x1
    image: tileAssets.forest_mushrooms,
    // Collision: walkable (no collision) - forageable plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: true,
    scaleRange: { min: 0.9, max: 1.1 },
    brightnessRange: { min: 0.95, max: 1.05 },
  },
  {
    tileType: TileType.MUSTARD_FLOWER,
    spriteWidth: 1, // 1 tile wide (small wildflower)
    spriteHeight: 1, // 1 tile tall (square image)
    offsetX: 0, // No offset needed for 1x1
    offsetY: 0, // No offset needed for 1x1
    image: tileAssets.mustard_flower,
    // Collision: walkable (no collision) - forageable plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Slight variation: 90% to 110%
  },
  {
    tileType: TileType.SHRINKING_VIOLET,
    spriteWidth: 1, // 1 tile wide (small wildflower)
    spriteHeight: 1, // 1 tile tall (square image)
    offsetX: 0, // No offset needed for 1x1
    offsetY: 0, // No offset needed for 1x1
    image: tileAssets.shrinking_violet,
    // Collision: walkable (no collision) - forageable plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Slight variation: 90% to 110%
  },
  {
    tileType: TileType.FROST_FLOWER,
    spriteWidth: 1, // 1 tile wide (small magical flower)
    spriteHeight: 1, // 1 tile tall (square image)
    offsetX: 0, // No offset needed for 1x1
    offsetY: 0, // No offset needed for 1x1
    image: tileAssets.frost_flower_bloom,
    // Collision: walkable (no collision) - forageable plant
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Slight variation: 90% to 110%
  },
  {
    tileType: TileType.HEATHER,
    spriteWidth: 1,
    spriteHeight: 1,
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.heather_spring_summer,
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 },
  },
  {
    tileType: TileType.MUSHROOM_CLUSTER,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall (square image)
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.mushroom_cluster,
    // Collision: walkable (no collision) - decorative ground cover
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: true,
    scaleRange: { min: 0.9, max: 1.1 }, // Slight variation: 90% to 110%
    brightnessRange: { min: 0.95, max: 1.05 }, // Subtle brightness variation
  },
  {
    tileType: TileType.PILE_OF_LEAVES,
    spriteWidth: 2,
    spriteHeight: 2,
    offsetX: -0.5,
    offsetY: -1,
    image: tileAssets.pile_of_leaves,
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 },
  },
  // ============================================
  // Mushroom Forest Plants
  // ============================================
  {
    tileType: TileType.LUMINESCENT_TOADSTOOL,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall (square image)
    offsetX: -1, // Center horizontally on tile (extend 1 tile left)
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.luminescent_toadstool,
    // Collision: walkable (no collision) - decorative glowing mushrooms
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: subtle flipping and scaling for variety
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Slight variation: 90% to 110%
    // Luminescent glow effect - soft cyan aura like Mother Sea
    glow: {
      color: 0x66ffff, // Soft cyan (matches toadstool colour)
      radius: 2.5, // Subtle glow radius in tiles
      dayIntensity: 0.08, // Very subtle during day
      nightIntensity: 0.12, // Softly visible at night
    },
  },
  {
    tileType: TileType.MUSHROOM_HOUSE,
    spriteWidth: 8, // 8 tiles wide (square image)
    spriteHeight: 8, // 8 tiles tall (square image preserves aspect ratio)
    offsetX: -3.5, // Center horizontally on tile
    offsetY: -6.5, // Extends upward from anchor (door at bottom)
    image: tileAssets.mushroom_house_01, // Default image (overridden by animationFrames)
    // No transforms - this is a unique building structure
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the base of the house (player cannot walk through)
    collisionWidth: 2.8,
    collisionHeight: 2,
    collisionOffsetX: -1,
    collisionOffsetY: -2.5,
    // Animation frames (subtle house animation - chimney smoke, lights, etc.)
    animationFrames: [
      tileAssets.mushroom_house_01,
      tileAssets.mushroom_house_02,
    ],
    animationSpeed: 500, // 500ms per frame = slow subtle animation
  },
  {
    tileType: TileType.FERN,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.forest_fern3,
    // No collision - ferns are walkable ground cover
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    depthLineOffset: 1, // Depth line at sprite base so player can walk behind ferns
    // Transform controls: variety for natural forest floor
    enableFlip: true,
    enableRotation: true,
    enableScale: true,
    enableBrightness: true,
    scaleRange: { min: 0.8, max: 1.2 }, // Size variation
    rotationRange: { min: -15, max: 15 }, // Slight rotation
  },
  {
    tileType: TileType.TREE,
    spriteWidth: 6, // 6 tiles wide
    spriteHeight: 6, // 6 tiles tall (maintains 1:1 aspect ratio of 1000x1000 source image)
    offsetX: -2.5, // Center horizontally on tile
    offsetY: -5, // Extends 5 tiles upward
    image: tileAssets.birch_summer, // Use birch tree (seasonal handled by TILE_LEGEND)
    // Collision only at the base (1x1)
    collisionWidth: 0.2,
    collisionHeight: 0.2,
    collisionOffsetX: 0.3,
    collisionOffsetY: 1,
    // Transform controls: subtle scaling only, no rotation/brightness for trees
    enableFlip: true,
    enableRotation: false, // No rotation for trees
    enableScale: true,
    enableBrightness: false, // No brightness variation for trees
    scaleRange: { min: 0.98, max: 1.02 }, // Very subtle: 98% to 102%
  },
  {
    tileType: TileType.TREE_BIG,
    spriteWidth: 6, // 6 tiles wide (matches birch 1:1 aspect ratio)
    spriteHeight: 6, // 6 tiles tall
    offsetX: -2.5, // Center horizontally on tile
    offsetY: -5, // Extends 5 tiles upward
    image: tileAssets.birch_summer, // Use birch tree (seasonal handled by TILE_LEGEND)
    // Collision only at the base (1x1)
    collisionWidth: 0.2,
    collisionHeight: 0.2,
    collisionOffsetX: 0.3,
    collisionOffsetY: 1,
    // Transform controls: subtle scaling only, no rotation/brightness for trees
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.98, max: 1.02 },
  },
  {
    tileType: TileType.PLAYER_HOME,
    spriteWidth: 13, // 13 tiles wide (large seasonal home)
    spriteHeight: 13, // 13 tiles tall
    offsetX: -5.5, // Shifted +0.5 right so door aligns to whole tile
    offsetY: -12, // Anchor at door (bottom): sprite spans y=anchor-12 to y=anchor+1
    image: tileAssets.home_spring,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Block the main building body; leave bottom open for the door area
    collisionWidth: 11,
    collisionHeight: 5,
    collisionOffsetX: -4.5,
    collisionOffsetY: -6, // Upper portion of sprite (walls, windows, roof)
  },
  {
    tileType: TileType.COTTAGE,
    spriteWidth: 6, // 6 tiles wide (actual cottage width)
    spriteHeight: 6, // 5 tiles tall (actual cottage height)
    offsetX: -2.5, // Shifted +0.5 right so door aligns to whole tile
    offsetY: -4, // Extends upward from K tile
    image: tileAssets.cottage_wooden,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the front wall (full width, but only bottom 2 rows)
    collisionWidth: 4.0,
    collisionHeight: 2.5,
    collisionOffsetX: -1.2,
    collisionOffsetY: -1.2, // Just the bottom 2 rows (player can walk behind roof/chimney)
  },
  {
    tileType: TileType.OLD_COTTAGE,
    spriteWidth: 6,
    spriteHeight: 6,
    offsetX: -3,
    offsetY: -4,
    image: tileAssets.old_cottage,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 4.0,
    collisionHeight: 2.5,
    collisionOffsetX: -1.7,
    collisionOffsetY: -1.2,
  },

  {
    tileType: TileType.SAKURA_TREE,
    spriteWidth: 4, // 4 tiles wide (larger than regular tree)
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center horizontally on tile
    offsetY: -3, // Extends 3 tiles upward
    image: tileAssets.sakura_tree_autumn, // Default image (will be overridden by seasonal logic)
    // Collision only at the base trunk (1x1)
    collisionWidth: 0.3,
    collisionHeight: 0.3,
    collisionOffsetX: 0.35,
    collisionOffsetY: 0.35,
    // Transform controls: subtle scaling only, no rotation/brightness for trees
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.98, max: 1.02 },
    // Rounded shadow for cherry tree canopy
    shadowWidthRatio: 0.55,
    shadowHeightRatio: 0.25,
  },

  // Lake edge tiles - need to be foreground sprites so baseType (grass) renders underneath
  {
    tileType: TileType.WATER_LEFT,
    spriteWidth: 1,
    spriteHeight: 1,
    offsetX: 0,
    offsetY: 0,
    image: [
      tileAssets.water_left,
      tileAssets.water_right,
      tileAssets.water_top,
      tileAssets.water_bottom,
    ],
    collisionWidth: 1.0,
    collisionHeight: 1.0,
    enableRotation: true,
    rotationMode: 'lake_edge_left',
  },
  {
    tileType: TileType.WATER_RIGHT,
    spriteWidth: 1,
    spriteHeight: 1,
    offsetX: 0,
    offsetY: 0,
    image: [
      tileAssets.water_left,
      tileAssets.water_right,
      tileAssets.water_top,
      tileAssets.water_bottom,
    ],
    collisionWidth: 1.0,
    collisionHeight: 1.0,
    enableRotation: true,
    rotationMode: 'lake_edge_right',
  },
  {
    tileType: TileType.WATER_TOP,
    spriteWidth: 1,
    spriteHeight: 1,
    offsetX: 0,
    offsetY: 0,
    image: [
      tileAssets.water_left,
      tileAssets.water_right,
      tileAssets.water_top,
      tileAssets.water_bottom,
    ],
    collisionWidth: 1.0,
    collisionHeight: 1.0,
    enableRotation: true,
    rotationMode: 'lake_edge_top',
  },
  {
    tileType: TileType.WATER_BOTTOM,
    spriteWidth: 1,
    spriteHeight: 1,
    offsetX: 0,
    offsetY: 0,
    image: [
      tileAssets.water_left,
      tileAssets.water_right,
      tileAssets.water_top,
      tileAssets.water_bottom,
    ],
    collisionWidth: 1.0,
    collisionHeight: 1.0,
    enableRotation: true,
    rotationMode: 'lake_edge_bottom',
  },
  {
    tileType: TileType.SOFA,
    spriteWidth: 3, // 3 tiles wide
    spriteHeight: 3, // 3 tiles tall (matching bed size)
    offsetX: -0.4, // Start at anchor tile
    offsetY: -1, // Extends 2 tiles upward
    image: [tileAssets.sofa_01, tileAssets.sofa_02],
    // Disable all CSS transforms for clean furniture rendering
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision covers the sofa seating area (front edge)
    collisionWidth: 2.4,
    collisionHeight: 1.1,
    collisionOffsetX: -0.1,
    collisionOffsetY: 0.4,
  },
  {
    tileType: TileType.TABLE,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall (square coffee table)
    offsetX: 0, // Start at anchor tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.sofa_table,
    // Collision covers the table surface
    collisionWidth: 1.5,
    collisionHeight: 0.5,
    collisionOffsetX: 0.3,
    collisionOffsetY: -0.4,
  },
  {
    tileType: TileType.CHIMNEY,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall
    offsetX: -1, // Start at anchor tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.chimney,
    // Disable all CSS transforms for clean furniture rendering
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision - chimney blocks movement
    collisionWidth: 2,
    collisionHeight: 2,
    collisionOffsetX: 0,
    collisionOffsetY: -1,
  },
  {
    tileType: TileType.STOVE,
    spriteWidth: 3, // 2 tiles wide
    spriteHeight: 3, // 3 tiles tall (includes chimney pipe on top)
    offsetX: -0.8, // Start at anchor tile
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.stove,
    // Disable all CSS transforms for clean furniture rendering
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision - stove blocks movement (full footprint)
    collisionWidth: 1.6,
    collisionHeight: 3, // Only block the base, allow walking behind
    collisionOffsetX: 0,
    collisionOffsetY: -2,
  },
  {
    tileType: TileType.COTTAGE_STONE,
    // Source art is a square 1024×1024 canvas, so the tile box must be square too or the
    // cottage is drawn 13% too wide. Was 9×8, which contradicted this comment.
    spriteWidth: 9,  // 9×9 tile footprint (square image)
    spriteHeight: 9,
    offsetX: -4.0,   // Shifted +0.5 right so door aligns to whole tile
    offsetY: -7.5,   // sprite extends mostly upward; bottom stays 1.5 tiles below anchor
    image: tileAssets.cottage_medium_spring, // seasonal rendering overrides at runtime
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision covers most of the base; tune after map placement
    collisionWidth: 7.0,
    collisionHeight: 2.5,
    collisionOffsetX: -2.5,
    collisionOffsetY: -2,
  },
  {
    tileType: TileType.SHOP,
    spriteWidth: 6, // 6 tiles wide (shop building width)
    spriteHeight: 6, // 6 tiles tall (shop building height)
    offsetX: -0.5, // Shifted +0.5 right so door aligns to whole tile
    offsetY: -4, // Extends upward from anchor tile
    image: tileAssets.shop_spring, // Default image (overridden by seasonalImages in TILE_LEGEND)
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the front of the shop (player cannot walk through building)
    collisionWidth: 4.8,
    collisionHeight: 4.4,
    collisionOffsetX: 0.2,
    collisionOffsetY: -2.2, // Just the bottom area (player can walk behind roof)
  },
  {
    tileType: TileType.WAYSTONE,
    spriteWidth: 3,
    spriteHeight: 3,
    offsetX: -1, // Centred on its tile
    offsetY: -2, // Stands on its anchor row
    image: tileAssets.waystone,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 1,
    collisionHeight: 0.8,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.MINE_LIFT,
    spriteWidth: 3,
    spriteHeight: 3,
    offsetX: -0.5, // Centred on the two tiles it stands on
    offsetY: -2, // Stands on its anchor row, up against the wall behind
    image: tileAssets.mine_lift,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 2,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.MINE_ENTRANCE,
    spriteWidth: 4, // 4 tiles wide (mine entrance with rocks)
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center the sprite on the anchor tile
    offsetY: -1.5, // Extends 3 tiles upward from anchor
    image: tileAssets.mine_entrance,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision only at the entrance opening (center area at bottom)
    collisionWidth: 2,
    collisionHeight: 1,
    collisionOffsetX: -0.5,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.LAVA_LEAP_CAVE,
    spriteWidth: 4, // 4 tiles wide (mine entrance with rocks)
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center the sprite on the anchor tile
    offsetY: -1.5, // Extends 3 tiles upward from anchor
    image: tileAssets.mine_entrance_crystal,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision only at the entrance opening (center area at bottom)
    collisionWidth: 2,
    collisionHeight: 1,
    collisionOffsetX: -0.5,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.WIZARD_TRIALS_ENTRANCE,
    spriteWidth: 3.45, // 3 tiles wide, +15%  - freestanding stone archway door
    spriteHeight: 3.45, // 3 tiles tall, +15%
    offsetX: -1.225, // Center the sprite on the anchor tile
    offsetY: -2.45, // Base of the door sits on the anchor tile
    image: tileAssets.entrance_wizard_trials,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // No collision - a freestanding decoration you click, walking through it is fine
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.GARDEN_SHED,
    spriteWidth: 6, // 6 tiles wide (garden shed on stilts with stairs)
    spriteHeight: 6, // 6 tiles tall
    offsetX: -2.5, // Position sprite relative to anchor
    offsetY: -4, // Extends upward from anchor
    image: tileAssets.garden_shed_spring, // Default image (overridden by seasonalImages in TILE_LEGEND)
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the front of the shed (player cannot walk through building or stairs)
    collisionWidth: 3,
    collisionHeight: 1,
    collisionOffsetX: -1,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.GREENHOUSE,
    spriteWidth: 5, // 5 tiles wide (square 1000x1000 art, Victorian glasshouse)
    spriteHeight: 5, // 5 tiles tall — square art, square footprint (CLAUDE.md rule)
    offsetX: -2, // Centre the 5-wide sprite on the anchor tile
    offsetY: -4, // Extends upward from anchor — base of the art lands on the door tile
    image: tileAssets.greenhouse,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision across the building body on the anchor row (shed pattern);
    // the walkable door tile sits just below, in front of the centre door.
    collisionWidth: 3,
    collisionHeight: 1,
    collisionOffsetX: -1,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.WELL,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall (stone well with dark opening)
    offsetX: -0.6, // Start at anchor tile
    offsetY: -0.7, // Extends 1 tile upward
    image: tileAssets.well, // Default image (overridden by seasonalImages in TILE_LEGEND)
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision - well blocks movement (full 2x2 footprint)
    collisionWidth: 1,
    collisionHeight: 1.2,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.CAULDRON,
    spriteWidth: 3, // 3 tiles wide (bubbling cauldron)
    spriteHeight: 3, // 3 tiles tall (square aspect ratio)
    offsetX: -1, // Center horizontally (extend 1 tile left)
    offsetY: -1, // Center vertically (extend 1 tile up)
    image: tileAssets.cauldron_1, // First frame (overridden by animationFrames)
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the base (1x1 centered)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Animation frames (bubbling effect)
    animationFrames: [
      tileAssets.cauldron_1,
      tileAssets.cauldron_2,
      tileAssets.cauldron_3,
      tileAssets.cauldron_4,
      tileAssets.cauldron_5,
      tileAssets.cauldron_6,
      tileAssets.cauldron_7,
      tileAssets.cauldron_8,
      tileAssets.cauldron_9,
    ],
    animationSpeed: 100, // 100ms per frame = 10 FPS gentle bubbling
  },
  {
    tileType: TileType.TREE_STUMP,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall (square stump)
    offsetX: -0.5, // Center horizontally
    offsetY: -0.5, // Center vertically
    image: tileAssets.stump,
    enableFlip: true, // Horizontal flip for variety
    enableRotation: false, // No rotation - roots go down into the earth!
    enableScale: true, // Slight size variation
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight variation: 95% to 105%
    // Collision at the stump (1x1 centered)
    collisionWidth: 1,
    collisionHeight: 1,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
  {
    tileType: TileType.STREAM,
    spriteWidth: 5, // 5 tiles wide (flowing stream)
    spriteHeight: 5, // 5 tiles tall (square aspect ratio - preserves uploaded image ratio)
    offsetX: -4, // Center horizontally (extend 2 tiles left)
    offsetY: -2, // Center vertically (extend 2 tiles up)
    image: tileAssets.stream_1, // First frame (overridden by animationFrames)
    enableFlip: false, // No flip - water flows in one direction
    enableRotation: false, // No rotation - stream has directional flow
    enableScale: false, // No scale - keep animation consistent
    enableBrightness: false,
    // Collision - stream is walkable (splashing through water)
    collisionWidth: 2,
    collisionHeight: 5,
    collisionOffsetX: -2,
    collisionOffsetY: -2,
    // Animation frames (flowing water effect)
    animationFrames: [
      tileAssets.stream_1,
      tileAssets.stream_2,
      tileAssets.stream_3,
    ],
    animationSpeed: 200, // 200ms per frame = 5 FPS gentle flowing water
    // Depth sorting - place depth line very high so player always appears above water
    depthLineOffset: -10, // Player walks through/over the stream, not under it
  },
  {
    tileType: TileType.STONE_COLUMN_SM,
    spriteWidth: 2, // 2 tiles wide (small cave floor decoration)
    spriteHeight: 2, // 2 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.stone_column,
    enableFlip: true, // Horizontal flip for variety
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Ground footprint only: the player can walk behind the tall painted column.
    collisionWidth: 0.65,
    collisionHeight: 0.24,
    collisionOffsetX: 0.7,
    collisionOffsetY: 1.44,
  },
  {
    tileType: TileType.STONE_COLUMN_MD,
    spriteWidth: 5, // 5 tiles wide (medium cave floor decoration)
    spriteHeight: 5, // 5 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.stone_column,
    enableFlip: true, // Horizontal flip for variety
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Ground footprint only: the player can walk behind the tall painted column.
    collisionWidth: 1.6,
    collisionHeight: 0.5,
    collisionOffsetX: 1.75,
    collisionOffsetY: 3.75,
  },
  {
    tileType: TileType.STONE_COLUMN_LG,
    spriteWidth: 8, // 8 tiles wide (large cave floor decoration)
    spriteHeight: 8, // 8 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.stone_column,
    enableFlip: true, // Horizontal flip for variety
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Ground footprint only: the player can walk behind the tall painted column.
    collisionWidth: 2.56,
    collisionHeight: 0.8,
    collisionOffsetX: 2.8,
    collisionOffsetY: 6,
  },
  {
    tileType: TileType.LAVA_LAKE_SM,
    spriteWidth: 2, // 2 tiles wide (small lava lake)
    spriteHeight: 2, // 2 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.lava_lake_01,
    animationFrames: [tileAssets.lava_lake_01, tileAssets.lava_lake_02],
    animationSpeed: 400, // ~2.5 FPS slow flame flicker
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 0, // fully walkable - stamina drain handled in game loop
    collisionHeight: 0,
    depthLineOffset: -10, // player renders above lake
  },
  {
    tileType: TileType.LAVA_LAKE_MD,
    spriteWidth: 5, // 5 tiles wide (medium lava lake)
    spriteHeight: 5, // 5 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.lava_lake_01,
    animationFrames: [tileAssets.lava_lake_01, tileAssets.lava_lake_02],
    animationSpeed: 400,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 0,
    collisionHeight: 0,
    depthLineOffset: -10,
  },
  {
    tileType: TileType.LAVA_LAKE_LG,
    spriteWidth: 8, // 8 tiles wide (large lava lake)
    spriteHeight: 8, // 8 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.lava_lake_01,
    animationFrames: [tileAssets.lava_lake_01, tileAssets.lava_lake_02],
    animationSpeed: 400,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 0,
    collisionHeight: 0,
    depthLineOffset: -10,
  },
  {
    tileType: TileType.CAVE_LAKE_SM,
    spriteWidth: 2, // 2 tiles wide (small cave water feature)
    spriteHeight: 2, // 2 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.cave_lake,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 1.35,
    collisionHeight: 1.35,
    collisionOffsetX: 0.325,
    collisionOffsetY: 0.325,
  },
  {
    tileType: TileType.CAVE_LAKE_MD,
    spriteWidth: 5, // 5 tiles wide (medium cave water feature)
    spriteHeight: 5, // 5 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.cave_lake,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 3.25,
    collisionHeight: 3.25,
    collisionOffsetX: 0.875,
    collisionOffsetY: 0.875,
  },
  {
    tileType: TileType.CAVE_LAKE_LG,
    spriteWidth: 8, // 8 tiles wide (large cave water feature)
    spriteHeight: 8, // 8 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.cave_lake,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 5.4,
    collisionHeight: 5.4,
    collisionOffsetX: 1.3,
    collisionOffsetY: 1.3,
  },
  {
    tileType: TileType.MINE_CRYSTAL_SM,
    spriteWidth: 2, // 2 tiles wide (small crystal cluster)
    spriteHeight: 2, // 2 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.mine_crystal,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 0.9,
    collisionHeight: 0.3,
    collisionOffsetX: 0.55,
    collisionOffsetY: 1.35,
  },
  {
    tileType: TileType.MINE_CRYSTAL_MD,
    spriteWidth: 4, // 4 tiles wide (medium crystal cluster)
    spriteHeight: 4, // 4 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.mine_crystal,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 1.5,
    collisionHeight: 0.48,
    collisionOffsetX: 1.2,
    collisionOffsetY: 2.8,
  },
  {
    tileType: TileType.MINE_CRYSTAL_LG,
    spriteWidth: 6, // 6 tiles wide (large crystal cluster)
    spriteHeight: 6, // 6 tiles tall
    offsetX: 0,
    offsetY: 0,
    image: tileAssets.mine_crystal,
    enableFlip: true,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    collisionWidth: 2,
    collisionHeight: 0.66,
    collisionOffsetX: 2,
    collisionOffsetY: 4.26,
  },
  {
    tileType: TileType.ROCK,
    spriteWidth: 1, // 1 tile wide (standard rock)
    spriteHeight: 1, // 1 tile tall
    offsetX: 0, // No offset - rock centered on tile
    offsetY: 0,
    image: [tileAssets.rock_1, tileAssets.rock_2], // Rock variants
    enableFlip: true, // Horizontal flip for variety
    enableRotation: true, // Rotation for natural placement
    enableScale: true, // Size variation
    enableBrightness: true,
    scaleRange: { min: 0.85, max: 1.15 },
    rotationRange: { min: -5, max: 10 },
    brightnessRange: { min: 0.95, max: 1.05 },
    // Small collision box - rocks are more decorative, less obstructive
    collisionWidth: 0.4,
    collisionHeight: 0.4,
    collisionOffsetX: 0.3, // Center the small collision box
    collisionOffsetY: 0.3,
  },
  {
    tileType: TileType.TUFT,
    spriteWidth: 2, // 2 tiles wide
    spriteHeight: 2, // 2 tiles tall (larger tuft patch)
    offsetX: -0.5, // Center horizontally
    offsetY: -0.5, // Center vertically
    image: tileAssets.tuft_01, // Default image (overridden by seasonalImages in TILE_LEGEND)
    enableFlip: true, // Horizontal flip for variety
    enableRotation: true, // Rotation for natural placement
    enableScale: true, // Size variation
    enableBrightness: true, // Slight brightness variation
    scaleRange: { min: 0.85, max: 1.15 }, // Varied sizes
    rotationRange: { min: -15, max: 15 }, // Slight rotation
    brightnessRange: { min: 0.95, max: 1.05 }, // Subtle brightness variation
    // No collision - tufts are walkable ground cover
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    depthLineOffset: 1, // Depth line at sprite base so player can walk behind grass tufts
  },
  {
    tileType: TileType.FAIRY_OAK,
    spriteWidth: 5, // 5 tiles wide (magical large tree)
    spriteHeight: 5, // 5 tiles tall
    offsetX: -2, // Center horizontally on tile
    offsetY: -4, // Extends 4 tiles upward
    image: tileAssets.fairy_oak_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.5,
    collisionHeight: 0.5,
    collisionOffsetX: 0.25,
    collisionOffsetY: 0.25,
    // Transform controls: subtle scaling only, no rotation for magical trees
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.98, max: 1.02 },
  },
  {
    tileType: TileType.OAK_TREE,
    // Square 1024×1024 source, so the tile box is square. Was 5×6, which squeezed the
    // canopy 17% narrower than drawn; height is preserved and the width corrected.
    spriteWidth: 6, // 6 tiles wide (broad deciduous canopy)
    spriteHeight: 6, // 6 tiles tall (proper forest oak)
    offsetX: -2.5, // Center horizontally on tile
    offsetY: -5, // Extends 5 tiles upward
    image: tileAssets.oak_tree_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.3,
    collisionHeight: 0.3,
    collisionOffsetX: 0.35,
    collisionOffsetY: 0.35,
    // Transform controls: more variation for natural forest feel
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // More size variation
    // Broad shadow for deciduous tree with wide canopy
    shadowWidthRatio: 0.6,
    shadowHeightRatio: 0.25,
  },
  {
    tileType: TileType.SPRUCE_TREE,
    spriteWidth: 8, // 4 tiles wide (towering forest conifer)
    spriteHeight: 8, // 8 tiles tall (proper forest tree)
    offsetX: -1, // Center horizontally on tile
    offsetY: -7, // Extends 7 tiles upward
    image: tileAssets.spruce_tree, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.4,
    collisionHeight: 0.3,
    collisionOffsetX: -0.3,
    collisionOffsetY: -1,
    // Transform controls: more variation for natural forest feel
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // More size variation for natural look
    // Narrow elongated shadow for conical tree shape
    shadowWidthRatio: 0.25,
    shadowHeightRatio: 0.12,
  },
  {
    tileType: TileType.WILLOW_TREE,
    spriteWidth: 8, // 3 tiles wide (graceful weeping willow)
    spriteHeight: 8, // 3 tiles tall
    offsetX: -3.5, // Center horizontally on tile
    offsetY: -5.5, // Extends 2 tiles upward
    image: tileAssets.willow_tree, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.3,
    collisionHeight: 1.6,
    collisionOffsetX: 0.35,
    collisionOffsetY: 0.35,
    // Transform controls: subtle variation for graceful trees
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Subtle size variation
    // Wider shadow for weeping willow with drooping branches
    shadowWidthRatio: 0.5,
    shadowHeightRatio: 0.2,
  },
  {
    tileType: TileType.LILAC_TREE,
    spriteWidth: 3, // 3 tiles wide (medium flowering bush)
    spriteHeight: 3, // 3 tiles tall (preserve square aspect ratio)
    offsetX: -1, // Center horizontally on tile
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.lilac_tree_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision at the base of the bush
    collisionWidth: 0.8,
    collisionHeight: 1,
    collisionOffsetX: 0.1,
    collisionOffsetY: 0,
    // Transform controls: variation for natural look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 }, // Slight size variation
  },
  {
    tileType: TileType.GIANT_MUSHROOM,
    spriteWidth: 5, // 5 tiles wide (magical giant mushroom)
    spriteHeight: 5, // 5 tiles tall
    offsetX: -2, // Center horizontally on tile
    offsetY: -4, // Extends 4 tiles upward
    image: tileAssets.giant_mushroom, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision at the mushroom stem base
    collisionWidth: 0.8,
    collisionHeight: 0.8,
    collisionOffsetX: 0.1,
    collisionOffsetY: 0.1,
    // Transform controls: subtle variation for magical mushrooms
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // More variation for magical feel
  },
  {
    tileType: TileType.SAMBUCA_BUSH,
    spriteWidth: 4, // 4 tiles wide (small tree/large bush)
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center horizontally on tile
    offsetY: -3, // Extends 3 tiles upward
    image: tileAssets.sambuca_bush_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision at the trunk/base
    collisionWidth: 0.8,
    collisionHeight: 0.8,
    collisionOffsetX: 0.1,
    collisionOffsetY: 0.1,
    // Transform controls: variation for natural tree-like look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Subtle size variation
  },
  {
    tileType: TileType.DEAD_SPRUCE,
    // Square 256×256 source, so the tile box is square. Was 4×7 — the worst of the three,
    // squashing the trunk 43% narrower than drawn. Height preserved, width corrected; the
    // tree itself only occupies ~2 of the 7 tiles, the rest of the box is transparent.
    spriteWidth: 7, // 7 tiles wide (mostly empty; tree is slender)
    spriteHeight: 7, // 7 tiles tall (tall dead conifer)
    offsetX: -3.0, // Center horizontally on tile
    offsetY: -6, // Extends 6 tiles upward
    image: tileAssets.dead_spruce, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.3,
    collisionHeight: 0.3,
    collisionOffsetX: 0.35,
    collisionOffsetY: 0.35,
    // Transform controls: variation for natural dead tree look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // More size variation for organic feel
  },
  {
    tileType: TileType.FIR_TREE_SMALL,
    spriteWidth: 3, // 3 tiles wide (small underbrush tree)
    spriteHeight: 3, // 3 tiles tall
    offsetX: -1, // Center horizontally on tile
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.fir_tree_small, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // No collision - walkable underbrush
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: variation for natural underbrush look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Subtle size variation
  },
  {
    tileType: TileType.SPRUCE_TREE_SMALL,
    spriteWidth: 4, // 4 tiles wide (small forest tree)
    spriteHeight: 4, // 4 tiles tall
    offsetX: -1.5, // Center horizontally on tile
    offsetY: -3, // Extends 3 tiles upward
    image: tileAssets.spruce_tree_small, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision at the trunk base
    collisionWidth: 0.6,
    collisionHeight: 0.6,
    collisionOffsetX: 0.2,
    collisionOffsetY: 0.2,
    // Transform controls: variation for natural small tree look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.9, max: 1.1 }, // Subtle size variation
    // Narrow shadow for small conical tree
    shadowWidthRatio: 0.3,
    shadowHeightRatio: 0.15,
  },
  {
    tileType: TileType.TREE_MUSHROOMS,
    spriteWidth: 5, // 5 tiles wide (square aspect ratio preserved)
    spriteHeight: 5, // 5 tiles tall (old dead tree with mushrooms)
    offsetX: -2, // Center horizontally on tile
    offsetY: -4, // Extends 4 tiles upward
    image: tileAssets.tree_mushrooms_spring_summer_autumn, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision only at the base trunk (small area)
    collisionWidth: 0.4,
    collisionHeight: 0.4,
    collisionOffsetX: 0.3,
    collisionOffsetY: 0.3,
    // Transform controls: variation for natural dead tree look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // More size variation for organic feel
    // Narrow shadow for dead tree trunk
    shadowWidthRatio: 0.4,
    shadowHeightRatio: 0.2,
  },
  // ── Orchard fruit trees ────────────────────────────────────────────────────
  {
    tileType: TileType.APPLE_TREE,
    spriteWidth: 6,   // 6 tiles wide — square (1:1 aspect ratio preserved)
    spriteHeight: 6,  // 6 tiles tall
    offsetX: -2.5,    // Center horizontally on anchor tile
    offsetY: -5,      // Extends 5 tiles upward from anchor (trunk base)
    image: orchardAssets.apple_tree_summer, // Fallback; getImage() in TileData overrides this
    // Small collision box centered on the anchor tile (trunk base)
    collisionWidth: 0.5,
    collisionHeight: 0.5,
    collisionOffsetX: 0.25,
    collisionOffsetY: 0.25,
    // Slight scale variation for a natural orchard feel
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.95, max: 1.05 },
  },
  {
    tileType: TileType.WILD_IRIS,
    spriteWidth: 3, // 3 tiles wide (flowering clump near water)
    spriteHeight: 3, // 3 tiles tall
    offsetX: -1, // Center horizontally on tile
    offsetY: -2, // Extends 2 tiles upward
    image: tileAssets.wild_iris_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // No collision - walkable decorative flower
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: variety for natural waterside look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // Size variation for natural look
  },
  {
    tileType: TileType.MEADOW_GRASS,
    spriteWidth: 2, // 2 tiles wide (seasonal ground cover patch)
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Centre horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.meadow_grass_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // No collision - walkable decorative ground cover
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: variety for natural meadow look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 },
  },
  {
    tileType: TileType.POND_FLOWERS,
    spriteWidth: 2, // 2 tiles wide (floating pond flowers)
    spriteHeight: 2, // 2 tiles tall
    offsetX: -0.5, // Center horizontally on tile
    offsetY: -1, // Extends 1 tile upward
    image: tileAssets.pond_flowers_spring_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // No collision - walkable decorative flower
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
    // Transform controls: variety for natural pond look
    enableFlip: true,
    enableRotation: false,
    enableScale: true,
    enableBrightness: false,
    scaleRange: { min: 0.85, max: 1.15 }, // Size variation for natural look
  },
  {
    tileType: TileType.FAIRY_OAK_GIANT,
    spriteWidth: 10,
    spriteHeight: 10,
    offsetX: -4.6,
    offsetY: -5.9,
    image: tileAssets.fairy_oak_summer,
    collisionWidth: 1.5,
    collisionHeight: 1.4,
    collisionOffsetX: -0.2,
    collisionOffsetY: 0.1,
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    depthLineOffset: 1.1,
    shadowWidthRatio: 0.6,
    shadowHeightRatio: 0.25,
  },
  {
    tileType: TileType.WITCH_HUT,
    spriteWidth: 16, // 16 tiles wide
    spriteHeight: 16, // 16 tiles tall
    offsetX: -8, // Center horizontally on anchor tile
    offsetY: -5, // Positions door at anchor point
    image: tileAssets.witch_hut,
    collisionWidth: 11, // Wide base collision
    collisionHeight: 1, // Thin strip at bottom (player walks behind building)
    collisionOffsetX: -5.5,
    collisionOffsetY: 3,
    // No transforms - this is a unique magical structure
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Large shadow for building structure
    shadowWidthRatio: 0.4,
    shadowHeightRatio: 0.15,
  },
  {
    tileType: TileType.BEAR_HOUSE,
    spriteWidth: 12, // 12 tiles wide (square 2100x2100 image preserved, doubled size)
    spriteHeight: 12, // 12 tiles tall (preserves 1:1 aspect ratio, doubled size)
    offsetX: -6, // Center horizontally on anchor tile
    offsetY: -6, // Center vertically on anchor tile
    image: tileAssets.bear_house_spring_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    collisionWidth: 8, // Most of the house is solid (doubled from 4)
    collisionHeight: 6, // Reduced from 8 to allow walkable area at bottom (bottom edge at y=11 instead of y=13)
    collisionOffsetX: -2, // Center the collision box horizontally (doubled from -1)
    collisionOffsetY: -2, // Center the collision box vertically (doubled from -1)
    // No transforms - this is a cozy structure with detailed artwork
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Shadow for building structure
    shadowWidthRatio: 0.3,
    shadowHeightRatio: 0.12,
  },
  {
    tileType: TileType.BEE_HIVE,
    spriteWidth: 3, // 3 tiles wide (square image)
    spriteHeight: 3, // 3 tiles tall (preserves 1:1 aspect ratio)
    offsetX: -1, // Center horizontally on anchor tile
    offsetY: -2, // Position so base is at anchor
    image: tileAssets.bee_hive,
    collisionWidth: 2, // Collision box for the hive structure
    collisionHeight: 1, // Thin collision at base
    collisionOffsetX: -0.5, // Center collision box
    collisionOffsetY: 0, // At anchor level
    // No transforms - unique structure
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Shadow for structure
    shadowWidthRatio: 0.5,
    shadowHeightRatio: 0.2,
  },
  {
    tileType: TileType.MAGICAL_LAKE,
    spriteWidth: 12, // 12 tiles wide (large magical lake)
    spriteHeight: 12, // 12 tiles tall (square aspect ratio - source image is 3000x3000)
    offsetX: -6, // Center horizontally on anchor tile
    offsetY: -6, // Center vertically on anchor tile
    image: tileAssets.magical_lake,
    // Water occupies the shallow oval near the bottom of the transparent art,
    // not the full 12x12 image. Keep the grassy front shore walkable.
    collisionWidth: 11,
    collisionHeight: 1.3,
    collisionOffsetX: -5.5,
    collisionOffsetY: 0,
    // Flat water sorts at its back edge, not like a wall at the front shore.
    depthLineOffset: 0,
    // No transforms - this is a unique magical feature
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
  },
  {
    tileType: TileType.SMALL_LAKE,
    spriteWidth: 4, // 4 tiles wide (smaller pond)
    spriteHeight: 4, // 4 tiles tall (square aspect ratio)
    offsetX: -2, // Center horizontally on anchor tile
    offsetY: -2, // Center vertically on anchor tile
    image: tileAssets.forest_pond_spring_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // Collision covers inner area (3x3), leaving walkable shore
    collisionWidth: 3,
    collisionHeight: 1,
    collisionOffsetX: -1.5,
    collisionOffsetY: 0,
    // No transforms
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
  },
  {
    tileType: TileType.RUINS_ENTRANCE,
    spriteWidth: 10, // 10 tiles wide (square image preserves aspect ratio)
    spriteHeight: 10, // 10 tiles tall (square image preserves aspect ratio)
    offsetX: -4.5, // Center horizontally on anchor tile
    offsetY: -8.5, // Position doorway/entrance at anchor, structure extends upward
    image: tileAssets.ruins_entrance_spring_summer, // Default image (overridden by seasonalImages in TILE_LEGEND)
    // No transforms - unique architectural structure
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Collision at the base of the ruins (most is solid except walkable entrance area)
    collisionWidth: 8,
    collisionHeight: 2,
    collisionOffsetX: -3.5,
    collisionOffsetY: -4,
    // Shadow for building structure
    shadowWidthRatio: 0.4,
    shadowHeightRatio: 0.15,
  },
  {
    // Garden lamp post — 1000×1000 square image, preserved at 3×3 tile ratio
    // Base sits at anchor tile ground level; post extends upward
    // Actual sprite is selected via timeOfDayImages (day/night + winter variants)
    tileType: TileType.GARDEN_LAMP,
    spriteWidth: 3,
    spriteHeight: 3,
    offsetX: -1,     // Centre horizontally on anchor tile
    offsetY: -2.625, // Extend upward — base aligns with ground at anchor
    image: tileAssets.garden_lamp_day, // Fallback only; timeOfDayImages takes priority
    enableFlip: false,
    enableRotation: false,
    enableScale: false,
    enableBrightness: false,
    // Walkable — consistent with current behaviour (player can pass the post)
    collisionWidth: 0,
    collisionHeight: 0,
    collisionOffsetX: 0,
    collisionOffsetY: 0,
  },
];
