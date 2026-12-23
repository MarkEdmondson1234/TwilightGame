import { type MapDefinition, TileType, Direction } from '../../types';
import { parseGrid } from '../gridParser';
import { tileAssets } from '../../assets';
import {
  createCatNPC,
  createOldWomanKnittingNPC,
  createDogNPC,
  createVillageElderNPC,
  createShopkeeperNPC,
  createVillageChildNPC,
  createDuckNPC,
  createSpringPeriwinkleNPC,
  createKittenNPC,
  createNigelNightNPC,
} from '../../utils/npcFactories';
import { createVillageMushraNPC } from '../../utils/npcs/forest/mushra';
import { TIMING } from '../../constants';

// Note: All NPCs now use factory functions from npcFactories.ts
// This keeps the map file clean and makes NPCs reusable across maps

/**
 * Village - Central hub area
 *
 * A small village with:
 * - Path network connecting areas
 * - Multiple buildings (shop, houses, etc.) using building tiles
 * - Entrance to home (door D at bottom-center)
 * - Mine entrance (M)
 * - Exit to forest areas (paths at edges)
 *
 * Grid Legend:
 *
 * Ground & paths
 * G = Grass
 * . = Grass Tuft (seasonal grass variation)
 * , = Village Green (sparse decorative turf)
 * : = Meadow Grass (seasonal ground cover)
 * P = Path
 * X = Farm plot (fallow soil)
 * M = Mine Entrance
 * R = Rock (decorative obstacle)
 *
 * Plants & foliage
 * e = Fern
 * l = Village Flowers (decorative stem flowers)
 * ] = Pile of Leaves (autumn-only, walkable)
 * ; = Pink Rosebush (2x2, dormant in winter)
 * " = Red Rosebush (2x2, dormant in winter)
 * 5 = Wolfsbane (2x2 forageable plant)
 * 8 = Mustard Flower (blooms spring/summer)
 *
 * Trees & shrubs
 * Y = Tree (large decorative)
 * J = Sakura Tree (seasonal)
 * o = Oak Tree (seasonal)
 * t = Spruce Tree (evergreen conifer)
 * y = Willow Tree
 * c = Lilac Tree (flowering shrub)
 *
 * Structures & features
 * L = Wall Boundary (map edge trees/walls)
 * U = Bush (decorative foliage)
 * = = Well (2x2 sprite, winter variation)
 * % = Shop (seasonal shop building)
 * k = Cottage Stone (stone cottage entrance)
 * K = Cottage (4x4 wooden house)
 * A = Old Cottage (weathered cottage, spring/summer/autumn + winter variant)
 * H = Player Home (15x15 seasonal building, entrance to Mum's kitchen)
 * ¬ = Garden Lamp (lights up at dusk/night)
 */

const gridString = `
oLULYoLtULoLtULGGGLLU,LLGULJLG
oe,eJlL],L:lel:,,,,,loLL,l:l:G
LoG,G,GeGG],l,oG,G,,l:eeGGGLGG
tG,G,,G,],XXX,G,G,,,MlGG,yGGeG
LG,,c,,,G,XXX,c,,,e,P,GeGeGeGG
oGol,;,GAGGP,l,,GG,;P,G,Gl,lGG
Ytl,,,,,,G¬PPPPPPPPPP¬G,,,,cGG
LG,,G,,,PPPP,G,,G,G",,,e,GlGLG
tG,G,],,PG,,,G,,J,,G,,,,eG,GeG
Lc,,GJ,,P,G,,,PG,,G,,l,],,,GLG
JG,G,],GP,,G,,PG,l,,lGGR,RG,,e
LJG,Gc,GPe%G,,PG,:,,GPR,,,eGGL
oGc,l,,PG,G,,GP,c,G,lP,,,,PPPP
LG,G,,,PPPPPPPPPPPPP,,,,k,,Gte
tG,,G,],G,.PG,l,,lGPPPPPP;;,eG
LPPPPPPPPPPPP,,,¬8,,,,G,,G,,,G
oG,G,l,G,],PG,cG,,Gl,lG,,l,GeY
UoG,cG,,PPPPGGG,G,,=eG,,G,,G,t
LG,G,GGGGGPG,,G,,G,,,,G,,l,GLG
oGGG,,GGGGPG,G,,G,],,G,,,G,,,G
LG,G,GGGGPPG,,G,,eG,G,,G,,,GoG
,G,,;",G,PPPG,,,,GJG,G,,5G,,Ge
oG,G,,,,,HPPG;,G,,5,,,,,,l,GGU
UG,cGXXXXXXPG,G,,c"",GK,5,,,eU
GG,G,XXXXXXPPPPPPP¬G,G,,,,c,UJ
LG,,GXXXXXX,G,lP,,G,,,,,G,e,GL
JG,GG,,G,,GGG,,P,,GXXXXXG,5eGt
LG,,,G,G,,;;G8,PG,GXXXXXeG,,GU
oGoc,,;;,G,,,G,P,,G,G,,l,U,,,,
tLoGG,l,,lGL,GGLG,,L,L,LUoLL,,
`;

export const village: MapDefinition = {
  id: 'village',
  name: 'Village',
  width: 30,
  height: 30,
  grid: parseGrid(gridString, {
    ':': TileType.MEADOW_GRASS, // : = Meadow grass (seasonal ground cover)
    ';': TileType.ROSEBUSH_PINK, // ; = Pink rosebush (village only, 2x2)
    '"': TileType.ROSEBUSH_RED, // " = Red rosebush (village only, 2x2)
    H: TileType.PLAYER_HOME, // H = Player home (15x15 seasonal building)
    A: TileType.OLD_COTTAGE, // A = Old Cottage (village only, weathered cottage)
    '¬': TileType.GARDEN_LAMP, // ¬ = Garden lamp (lights up at dusk/night)
    ']': TileType.PILE_OF_LEAVES, // ] = Pile of leaves (autumn-only, walkable)
  }),
  colorScheme: 'village',
  hasClouds: true,
  isRandom: false,
  backgroundTexture: {
    image: tileAssets.village_ground_texture,
    gridSize: 4,
    seasons: ['spring', 'summer', 'autumn'],
  },
  spawnPoint: { x: 15, y: 27 }, // On the path below the home building
  transitions: [
    {
      fromPosition: { x: 10.0, y: 21 }, // Player home door (bottom of 13x13 sprite, anchor H at y=22)
      tileType: TileType.PLAYER_HOME,
      toMapId: 'mums_kitchen',
      // Just inside the kitchen door (the 'D' sits at (3,7); (4,7) is the floor tile beside it).
      // Was (10,22) — the village-side coordinate copy-pasted from the return transition, which
      // is outside mums_kitchen's 15x9 bounds and only worked via MapManager's fallback search.
      // (4,7) itself was still wrong: the player's PLAYER_SIZE=0.8 bounding box at that centre
      // clips the wall at grid (3,6) diagonally above the door, so every arrival silently
      // rescued to a nearby tile and reported JAVASCRIPT-REACT-A. (4.5,7) clears it.
      toPosition: { x: 4.5, y: 7 },
      label: 'To Home',
      hasDoor: true,
    },
    {
      fromPosition: { x: 8, y: 6 }, // North-west house
      tileType: TileType.BUILDING_DOOR,
      toMapId: 'house1',
      toPosition: { x: 2, y: 6 },
      label: 'To House',
      hasDoor: true,
    },
    {
      fromPosition: { x: 24.0, y: 13 }, // Cottage medium (Little Girl's house)
      tileType: TileType.COTTAGE_STONE,
      toMapId: 'house2',
      toPosition: { x: 7.6, y: 6 },
      label: "To Little Girl's House",
      hasDoor: true,
    },
    {
      fromPosition: { x: 12.0, y: 12.5 }, // Shop building (next to fox)
      tileType: TileType.SHOP,
      toMapId: 'shop',
      toPosition: { x: 10, y: 8.5 }, // Center of walkable floor in shop (19x11 grid); (10,8) clips a wall tile
      label: 'To Shop',
      hasDoor: true,
    },
    {
      fromPosition: { x: 21.9, y: 24 }, // Cottage entrance (K tile)
      tileType: TileType.COTTAGE,
      toMapId: 'cottage_interior',
      // (0,8) clipped the west wall (PLAYER_SIZE bounding box straddles x=-0.4..0.4);
      // reported as JAVASCRIPT-REACT-E.
      toPosition: { x: 0.5, y: 8 }, // Bottom left near door
      label: 'To Cottage',
      hasDoor: true,
    },
    {
      fromPosition: { x: 20, y: 3.5 }, // Just in front of the mine entrance (M tile at 20,3)
      tileType: TileType.MINE_ENTRANCE,
      toMapId: 'RANDOM_CAVE',
      toPosition: { x: 3, y: 12 }, // Spawn left side, next to village exit tile
      label: 'To Mine',
    },
    {
      fromPosition: { x: 28, y: 16 }, // East exit to forest (last G before R border)
      tileType: TileType.GRASS,
      toMapId: 'RANDOM_FOREST',
      toPosition: { x: 3, y: 15 }, // Spawn left side, mid-screen in forest
      label: 'To Forest',
    },
    {
      fromPosition: { x: 15, y: 28 }, // Bottom-center of village
      tileType: TileType.GRASS,
      toMapId: 'farm_area',
      toPosition: { x: 8, y: 24 }, // Use farm's spawnPoint, not the return transition tile
      label: 'To Farm',
    },
    {
      fromPosition: { x: 4, y: 14 }, // DEBUG: Quick access to magical lake (3 down from Hidden Grove)
      tileType: TileType.GRASS,
      toMapId: 'magical_lake',
      toPosition: { x: 14, y: 28 }, // Spawn at south entrance of magical lake
      label: 'To Magical Lake (Debug)',
    },
    {
      fromPosition: { x: 18, y: 1 }, // North side to ruins
      tileType: TileType.GRASS,
      toMapId: 'ruins',
      toPosition: { x: 14, y: 16 }, // Spawn at ruins spawn point
      label: 'To Ancient Ruins',
    },
    {
      fromPosition: { x: 5, y: 22 }, // South West side path exit to personal garden
      tileType: TileType.PATH,
      toMapId: 'personal_garden',
      toPosition: { x: 2, y: 22 }, // Spawn at garden entrance
      label: 'To Personal Garden',
    },
    {
      fromPosition: { x: 6, y: 13 },
      tileType: TileType.GRASS,
      toMapId: 'seaSide',
      toPosition: { x: 1, y: 7 }, // Sea Side spawn point
      label: 'To the Sea Side',
    },
  ],
  npcs: [
    // Village Elder - wise NPC near cherry tree
    createVillageElderNPC('village_elder', { x: 15, y: 22 }),
    // Shopkeeper - fox merchant near shop entrance
    // Walks out from behind the shop building to greet visitors
    createShopkeeperNPC('shopkeeper', { x: 8, y: 12 }, 'Shopkeeper', {
      startPosition: { x: 12, y: 12 },
      targetPosition: { x: 8, y: 12 },
      walkState: 'walking',
      idleState: 'idle',
      speed: TIMING.NPC_ENTRY_WALK_SPEED,
      walkDirection: Direction.Left,
    }),
    // Village Child - wandering little girl (moved to open area near path)
    createVillageChildNPC('child', { x: 12, y: 8 }),
    // Add cat NPC using factory function - positioned left of old woman
    createCatNPC('village_cat', { x: 17, y: 26 }, 'Sleepy Cat'),
    // Add old woman knitting near the farm plots (row 4 from bottom)
    createOldWomanKnittingNPC('old_woman_knitting', { x: 18, y: 27 }, 'Old Woman'),
    // Add dog that follows the little girl
    createDogNPC('village_dog', { x: 13, y: 8 }, 'child', 'Friendly Dog'),
    // Duck - spring seasonal creature near the well/pond area
    // Only appears in spring (uses visibilityConditions to hide during other seasons)
    // Single duck to make it feel more special and rare.
    // Beside the well, not on it: at (20, 17) the duck stood inside the well's
    // collision box, so every wander step collided and it never moved (#157).
    // tests/npcSpawnClear.test.ts guards every moving NPC against this.
    createDuckNPC('village_duck', { x: 22, y: 17 }, 'Duck'),
    // The Lost Kitten — subject of the lost_kitten discovery chain. Sits by the
    // well until the player decides her fate: adopted, she moves to the
    // upstairs bedroom (homeUpstairs.ts); let go, she disappears.
    // Id must be 'kitten' — the chain's YAML injects its dialogue by that id.
    createKittenNPC('kitten', { x: 21, y: 18 }),
    // Nigel the bat - tool pedlar, out of the mine (entrance at (20, 3)) at night only
    createNigelNightNPC({ x: 23, y: 5 }),
    // Spring Periwinkle - visiting rabbit, present for 3 days every 8-day cycle
    // Follows the little girl in spring/summer; moves to house2 with her in autumn/winter
    createSpringPeriwinkleNPC('spring_periwinkle', { x: 18, y: 9 }),
    // Village Mushra - static NPC for wreath workshop (autumn only, days 1-7 + while quest active)
    // Stands next to the crafting table at (15, 24) and doesn't wander
    createVillageMushraNPC('village_mushra', { x: 14, y: 24 }),
  ],
};
