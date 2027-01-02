import { type MapDefinition, TileType, type RoomLayer } from '../../types';
import { parseGrid } from '../gridParser';
import { Z_PARALLAX_FAR } from '../../zIndex';
import { furnitureAssets } from '../../assets';
import { createHomeKittenNPC } from '../../utils/npcFactories';

/**
 * Home Upstairs - Bedroom area (background-image interior)
 *
 * Placeholder background until a unique drawing is complete.
 * Image: /TwilightGame/assets-optimized/rooms/empty_room.jpg (1920×1080, displayed at 960×540)
 *
 * Walkmesh Grid Legend (invisible — collision only):
 * # = Wall/obstacle (solid)
 * . = Floor (walkable)
 * D = Door (transition tile — stairs down to Mum's Kitchen)
 *
 * Key positions:
 * - mumsKitchen transition spawns player at {x:3, y:6} → walkable row 6
 * - Transition back to kitchen at {x:3, y:7} → door tile at grid[7][3]
 */

// 15 columns × 9 rows — standard background-image room layout
const gridString = `
###############
###############
###############
###############
...............
...............
...............
...D...........
###############
`;

const homeUpstairsLayers: RoomLayer[] = [
  {
    type: 'image',
    image: '/TwilightGame/assets-optimized/rooms/empty_room.jpg',
    zIndex: Z_PARALLAX_FAR,
    parallaxFactor: 1.0,
    opacity: 1.0,
    width: 960,
    height: 540,
    scale: 1.3,
    centered: true,
  },
  {
    type: 'image',
    image: furnitureAssets.strawberry_wallpaper,
    zIndex: Z_PARALLAX_FAR + 1, // -99, just above base room image
    parallaxFactor: 1.0,
    opacity: 1.0,
    width: 960,
    height: 540,
    scale: 1.3,
    centered: true,
    condition: { type: 'wallpaper', wallpaperId: 'furniture_strawberry_wallpaper' },
  },
  {
    type: 'image',
    image: furnitureAssets.stripey_curtains,
    zIndex: Z_PARALLAX_FAR + 2, // -98, above wallpaper layer
    parallaxFactor: 1.0,
    opacity: 1.0,
    width: 960,
    height: 540,
    scale: 1.3,
    centered: true,
    condition: { type: 'wallpaper', wallpaperId: 'furniture_stripey_curtains' },
  },
];

export const homeUpstairs: MapDefinition = {
  id: 'home_upstairs',
  name: 'Home Upstairs',
  width: 15,
  height: 9,
  grid: parseGrid(gridString),
  colorScheme: 'indoor',
  isRandom: false,
  spawnPoint: { x: 7, y: 6 },
  renderMode: 'background-image',
  characterScale: 1.8,
  referenceViewport: { width: 1280, height: 720 },
  layers: homeUpstairsLayers,
  npcs: [
    // The lost kitten, once adopted (lost_kitten chain). Hidden until then —
    // her customVisibility reads the quest outcome. Not id 'kitten': that id
    // receives the chain's dialogue meant for the kitten still lost by the well.
    createHomeKittenNPC('home_kitten', { x: 8, y: 5 }),
  ],
  transitions: [
    {
      fromPosition: { x: 3, y: 7 }, // Stairs down
      tileType: TileType.DOOR,
      toMapId: 'mums_kitchen',
      toPosition: { x: 12.5, y: 4.5 }, // Foot of the kitchen stairs; (12,3) put the player box astride the wall at (11,3)
      label: 'Downstairs',
      hasDoor: true,
    },
  ],
};
