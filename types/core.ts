/**
 * Core Types
 *
 * Base types used throughout the game:
 * - CollisionType enum (walkability categories)
 * - TileType enum (all tile types)
 * - Position (x, y coordinates)
 * - Direction (movement directions)
 * - PlacedItem (items placed on the map)
 * - DeskContents/DeskItem (items placed on desks)
 */

/**
 * Collision type enum - defines walkability categories for tiles
 * WALKABLE: Player can walk through (grass, floor, doors)
 * SOLID: Player cannot walk through (walls, furniture, trees)
 * DESK: Solid but with item drop/pickup interactions
 */
export enum CollisionType {
  WALKABLE = 'walkable',
  SOLID = 'solid',
  DESK = 'desk',
}

/**
 * Helper function to check if a collision type blocks movement
 */
export function isTileSolid(collisionType: CollisionType): boolean {
  return collisionType === CollisionType.SOLID || collisionType === CollisionType.DESK;
}

export enum TileType {
  // Outdoor tiles
  GRASS,
  GRASS_PLAIN, // Flat grass, no decorative tuft sprite - for use under building art where tufts would poke through transparent gaps
  TUFT, // Grass with tufts - seasonal variation (replaces 90% of grass)
  TUFT_SPARSE, // Sparse tuft variant - less visual intensity (uses only sparse images)
  ROCK,
  WATER,
  // Lake tiles (directional edges for proper water rendering)
  WATER_CENTER,
  WATER_LEFT,
  WATER_RIGHT,
  WATER_TOP,
  WATER_BOTTOM,
  MAGICAL_LAKE, // Large 12x12 magical lake tile (multi-tile sprite for forest lake scene)
  SMALL_LAKE, // Smaller 6x6 lake tile (same sprite, scaled down for forest ponds)
  PATH,
  // Indoor tiles
  FLOOR,
  FLOOR_LIGHT,
  FLOOR_DARK,
  MINE_FLOOR,
  LAVA_FLOOR, // Walkable lava tile — floor of procedural lava levels
  CAVE_ROCK,
  CAVE_MUSHROOM,
  STONE_COLUMN_SM, // Stone column (small, 2x2 tiles) - cave floor decoration
  STONE_COLUMN_MD, // Stone column (medium, 5x5 tiles) - cave floor decoration
  STONE_COLUMN_LG, // Stone column (large, 8x8 tiles) - cave floor decoration
  WALL_TORCH, // Wall-mounted torch - cave light source (2-frame animated)
  CHEST, // Static chest decoration - clickable, not pickupable (e.g. Test of Patience trial)
  CAVE_LAKE_SM, // Cave lake (small, 2x2 tiles) - mine water feature
  CAVE_LAKE_MD, // Cave lake (medium, 5x5 tiles) - mine water feature
  CAVE_LAKE_LG, // Cave lake (large, 8x8 tiles) - mine water feature
  LAVA_LAKE_SM, // Lava lake (small, 2x2 tiles) - lava level decoration
  LAVA_LAKE_MD, // Lava lake (medium, 5x5 tiles) - lava level decoration
  LAVA_LAKE_LG, // Lava lake (large, 8x8 tiles) - lava level decoration
  MINE_CRYSTAL_SM, // Mine crystal (small, 2x2 tiles) - cave gem decoration
  MINE_CRYSTAL_MD, // Mine crystal (medium, 4x4 tiles) - cave gem decoration
  MINE_CRYSTAL_LG, // Mine crystal (large, 6x6 tiles) - cave gem decoration
  WALL,
  WOODEN_WALL_POOR,
  WOODEN_WALL,
  WOODEN_WALL_POSH,
  CARPET,
  RUG,
  // Transition tiles
  DOOR,
  EXIT_DOOR,
  SHOP_DOOR,
  MINE_ENTRANCE,
  // Furniture/objects
  TABLE,
  CHAIR,
  MIRROR,
  // Decorative (walkable)
  MUSHROOM,
  FERN,
  MEADOW_GRASS, // Meadow grass (seasonal walkable ground cover, single-tile)
  BUSH,
  TREE,
  TREE_BIG,
  SAKURA_TREE,
  OAK_TREE,
  FAIRY_OAK,
  FAIRY_OAK_GIANT, // Enormous 10x10 fairy oak for the deep forest
  SPRUCE_TREE,
  WILLOW_TREE,
  LILAC_TREE, // Lilac bush/tree (seasonal flowering shrub)
  WILD_IRIS, // Flowering plant that grows near water
  POND_FLOWERS, // Pond flowers (seasonal variations, spring/summer use same sprite)
  BRAMBLES, // Thorny brambles (seasonal variations, solid obstacle)
  HAZEL_BUSH, // Hazel bushes (wild forageable, seasonal variations, solid obstacle)
  BLUEBERRY_BUSH, // Wild blueberry bushes (forageable in forest, seasonal variations, solid obstacle, 3x3)
  WILD_STRAWBERRY, // Wild strawberry plants (forageable in forest, seasonal variations)
  VILLAGE_FLOWERS, // Village decorative flowers (seasonal variations, appears in village)
  ROSEBUSH_PINK, // Pink rosebush (2x2, village only, dormant in winter)
  ROSEBUSH_RED, // Red rosebush (2x2, village only, dormant in winter)
  GIANT_MUSHROOM, // Giant magical mushroom (appears on witch hut map, tree-like)
  SAMBUCA_BUSH, // Sambuca bush (appears on witch hut map, seasonal variations)
  DEAD_SPRUCE, // Dead spruce tree (appears in forest, barren tree with winter variation)
  FIR_TREE_SMALL, // Small fir tree (walkable underbrush decoration, seasonal variations)
  SPRUCE_TREE_SMALL, // Small spruce tree (solid obstacle, seasonal variations)
  TREE_MUSHROOMS, // Dead tree with mushrooms (appears in deep forest, seasonal variations)
  // Orchard fruit trees (perennial, harvestable once per year)
  APPLE_TREE, // Apple tree (orchard only — prune in winter, mulch in spring for abundant autumn harvest)
  GARDEN_LAMP, // Garden lamp post — lights up at dusk/night with warm glow
  // Building tiles (outdoor structures)
  WALL_BOUNDARY,
  BUILDING_WALL,
  BUILDING_ROOF,
  BUILDING_DOOR,
  BUILDING_WINDOW,
  COTTAGE,
  COTTAGE_STONE,
  OLD_COTTAGE,
  PLAYER_HOME, // Player's own home (15x15 seasonal building, leads to Mum's kitchen)
  SHOP,
  GARDEN_SHED,
  RUINS_ENTRANCE, // Ancient ruins entrance (8x8 multi-tile, seasonal)
  WIZARD_TRIALS_ENTRANCE, // Floating stone archway door - entrance to the Wizard Trials mini-game series
  // Farmland tiles
  SOIL_FALLOW,
  SOIL_TILLED,
  SOIL_PLANTED,
  SOIL_WATERED,
  SOIL_READY,
  SOIL_WILTING,
  SOIL_DEAD,
  // Indoor furniture (multi-tile)
  BED,
  SOFA,
  CHIMNEY,
  STOVE,
  HEARTH, // Indoor fireplace — triggers fire animation overlay
  DESK, // Desk surface for placing/picking up items (uses CollisionType.DESK)
  // Outdoor structures
  WELL,
  CAMPFIRE, // Campfire for outdoor cooking (higher failure rate than stove)
  WITCH_HUT, // Witch's magical house built into a giant tree (16x16 tiles)
  BEAR_HOUSE, // Bear's cozy house inside the cave (multi-tile sprite with seasonal variations)
  BEE_HIVE, // Wooden bee hive structure (appears in bear cave area)
  CAULDRON, // Animated bubbling cauldron (witch's brewing pot)
  TREE_STUMP, // Tree stump (2x2 forest decoration)
  STREAM, // Animated flowing stream (3-frame animation for forest levels)
  // Deep Forest plants (sacred grove exclusives)
  MOONPETAL, // Night-blooming magical flower (opens at night, dormant in winter)
  ADDERSMEAT, // Night-blooming magical flower (moon magic, dormant in winter)
  WOLFSBANE, // Purple-hooded protective flower (2x2, forageable magical ingredient)
  // Mushroom Forest plants (mushroom forest exclusives)
  LUMINESCENT_TOADSTOOL, // Glowing cyan toadstools (3x3, mushroom forest only)
  MUSHROOM_HOUSE, // Animated mushroom house (6x6, mushroom forest building)
  BRANCH, // Fallen branch (walkable ground decoration)
  MUSHROOM_CLUSTER, // Decorative 2x2 mushroom cluster (appears in mushroom forest and procedural forests)
  // Common forageable plants (appear on multiple maps)
  FOREST_MUSHROOM, // Red-capped forest mushrooms (2x2, autumn only, dormant other seasons)
  MUSTARD_FLOWER, // Yellow mustard flower (3x3, blooms spring/summer, dormant autumn/winter)
  SHRINKING_VIOLET, // Purple shrinking violet (1x1, blooms spring only)
  FROST_FLOWER, // Magical frost flower (1x1, only visible when snowing)
  HEATHER, // Purple heather (1x1, spring/summer visible, autumn blooms + forageable, winter dormant)
  PILE_OF_LEAVES, // Autumn leaf pile — decorative, walkable, autumn-only (village/mushroom forest/bear cave)
  // Utility tiles
  INVISIBLE_WALL, // Blocks movement but renders as transparent (invisible boundary)
  // Buildings (appended to keep existing numeric values stable for any persisted data)
  GREENHOUSE, // Glass greenhouse (private garden — grow any crop all year round)
  // Mines (see maps/mine/ and data/mining.ts)
  MINE_WALL, // Solid rock between the tunnels
  CRACKED_WALL, // Looks like mine wall but a pickaxe breaks through it
  ORE_COAL,
  ORE_COPPER,
  ORE_IRON,
  ORE_GOLD,
  MINE_LIFT, // Rides between every fifth level (maps/mine/lift.ts)
  // Lava levels (see maps/lava/)
  LAVA_ROCK, // Cooled rock: the islands you walk on
  LAVA_SEA, // Molten and solid to walk into: the walls of the maze
  LAVA_BRIDGE, // Two tiles square, between two islands
  LAVA_BRIDGE_SUNK, // Under the lava until this level's stage is finished
  LAVA_LEAP_CAVE, // The way into the level's Lava Leap stage
  // Forest (see maps/forest/)
  THICKET, // Undergrowth too dense to walk through: the walls between the trails
  WAYSTONE, // Travels between every fifth stretch
  FIREFLIES, // Walkable; a drifting light in the darker woods
}

export interface Position {
  x: number;
  y: number;
}

export enum Direction {
  Up,
  Down,
  Left,
  Right,
}

// Placed item (food, decoration, etc.) that appears on the map
export interface PlacedItem {
  id: string; // Unique ID for this placed item
  itemId: string; // Item type (e.g., 'food_tea')
  position: Position; // Grid position
  mapId: string; // Which map it's on
  image: string; // Image URL
  timestamp: number; // When it was placed
  permanent?: boolean; // If true, item never decays (decorations)
  wasShared?: boolean; // The shared world has confirmed this item (never sent; see multiplayer/placedItemsPlan.ts)
  // Custom painting fields (for player-uploaded paintings)
  paintingId?: string; // Links to PaintingData in DecorationManager
  customImage?: string; // Custom image URL (uploaded painting)
  frameStyle?: {
    // Frame border style from paint colours
    colour: string;
    secondaryColour?: string;
    borderWidth: number;
    pattern: 'solid' | 'gradient' | 'double' | 'filigree' | 'frosted';
  };
  customScale?: number; // Per-instance tile scale (overrides itemDef.placedScale)
  foregroundImage?: string; // Foreground layer image rendered above the player (for furniture like beds)
  rotation?: number; // Optional visual rotation (radians) around the sprite's centre; most placed items omit this
  placedOnSurface?: boolean; // Per-instance override — renders above all depth-sorted sprites regardless of the underlying item's own definition (e.g. any dish placed on the Harvest Feast table, whatever food item it is)
}

// Item placed on a desk surface
export interface DeskItem {
  id: string; // Unique ID for this placed item
  itemId: string; // Item type from inventory (e.g., 'food_tea')
  image: string; // Image URL for rendering
  slotIndex: number; // Position in the desk's slots (0-3)
  placedAt: number; // Timestamp when placed
}

// Contents of a specific desk tile
export interface DeskContents {
  mapId: string; // Which map the desk is on
  position: Position; // Grid position of the desk tile
  items: DeskItem[]; // Items currently on the desk (max 4)
}
