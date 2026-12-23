import { type MapDefinition, TileType } from '../../types';
import { FOREST_EDGE_OF_VILLAGE } from '../worldGates';
import { parseGrid } from '../gridParser';
import { createMushraNPC, createDaveadNPC } from '../../utils/npcFactories';
import { tileAssets } from '../../assets';

/**
 * Mushroom Forest - A damp, shady area filled with fungi
 *
 * A mysterious, moisture-laden forest where giant mushrooms tower
 * among the trees and moonpetals bloom in the perpetual shade.
 * The air is thick with spores and the ground is soft with decay.
 *
 * Features:
 * - Multiple forest ponds creating a swampy atmosphere
 * - Giant mushrooms scattered throughout
 * - Moonpetals thriving in the damp shade
 * - Dead fir trees and mushroom-covered dead trees
 * - Graceful willows near the water
 * - Dense fern and iris ground cover
 *
 * Grid Legend:
 * G = Grass (damp forest floor)
 * L = Wall boundary (dense impenetrable forest)
 * P = Path (muddy forest path)
 * ) = Small lake/forest pond (4x4 water feature - SINGLE ANCHOR)
 * x = Giant mushroom (5x5 towering fungus - SINGLE ANCHOR)
 * 4 = Dead tree with mushrooms (5x5 gnarled tree - SINGLE ANCHOR)
 * 6 = Dead spruce/fir tree (4x7 barren tree - SINGLE ANCHOR)
 * y = Willow tree (8x8 graceful tree - SINGLE ANCHOR)
 * e = Fern (2x2 forest floor plant)
 * i = Wild iris (3x3 waterside flower)
 * a = Moonpetal (3x3 night-blooming flower)
 * m = Forest mushroom (2x2 forageable, autumn only)
 * u = Mushroom (small walkable mushroom)
 */

// 30x20 damp mushroom forest with ponds and giant fungi
const gridString = `
LLLLLLLLLLLLLLLLLLLLLLLLLLLLLL
LGGGGGGGGiGGGGGGGGGGGGGGGGGGGL
LGGeGGGGGGGG)GGuGGGGG4GGeGGGGL
LGGGeGGe4GGGGmG7eeGGGeGGGGGGGL
LGGGGuGGeGGGiGGeGGG7GGGGGuG7GL
LGGyGGGGGG]GGGGGGGeGG7PGGGuGGL
LGGGGGGGGaGGGGGGaGGGGPuGG9G¤uL
L6GeGGGGGGG7GGGGG-GPPGGaGGeGGL
LGG7GGGGGGuGGeeGuGPPGGGeeGeutL
LGeGGmGGaGGGGxGGGPPaGeeGG7eGGL
L7GGGGyGGG4GGeGPPGeGeeGGeGe7GL
LGGGuGiGG]GGuG4GPGGuGGeGGxGeGL
LGxGuGGiGGaGGGuuaPeGeGG4iGGeeL
LGGGeGGG)GGGGuGGGGPeGxGGGieGtL
LGeGGGGGGGGGGmG7eGGPPeiG)GuGGL
LtGGyGGGGGGyGGGeGGGP7GGeiG4uGL
LGG6GGGi¤iuGueGuGPGee¤GeGtGuGL
LGGGeGGPPPPPPPPPPPPPPPPPGGe6uL
LGGGGuGPGuGG7eeGGeGGeGGPG¤GtGL
LLLLLLLLLLLLL¤LLeLLLLLLLLLLLLL
`;

export const mushroomMap: MapDefinition = {
  id: 'mushroom_forest',
  name: 'Mushroom Forest',
  width: 30,
  height: 20,
  grid: parseGrid(gridString, {
    m: TileType.FOREST_MUSHROOM, // m = Forest mushroom (2x2, autumn-only forageable)
    ']': TileType.PILE_OF_LEAVES, // ] = Pile of leaves (autumn-only, walkable)
  }),
  colorScheme: 'mushroom_forest', // Very dark forest floor with shadow colour
  hasClouds: true, // Outdoor area
  backgroundTexture: {
    image: tileAssets.mushroom_floor_texture,
    gridSize: 4,
    seasons: ['spring', 'summer', 'autumn'],
  },
  isRandom: false,
  spawnPoint: { x: 15, y: 17 }, // On path near south entrance
  transitions: [
    {
      fromPosition: { x: 6, y: 17 }, // West path exit
      tileType: TileType.PATH,
      toMapId: 'deep_forest',
      toPosition: { x: 25, y: 27 }, // East side of deep forest path
      label: 'To Deep Forest',
    },
    {
      fromPosition: { x: 23, y: 17 }, // East path exit
      tileType: TileType.PATH,
      toMapId: 'village',
      toPosition: FOREST_EDGE_OF_VILLAGE,
      label: 'To Village',
    },
    {
      fromPosition: { x: 25, y: 6 }, // Mushroom house anchor tile (north-east area)
      tileType: TileType.MUSHROOM_HOUSE,
      toMapId: 'mushras_shop',
      toPosition: { x: 7, y: 8 }, // Spawn inside Mushra's shop
      label: "Enter Mushra's Shop",
      hasDoor: true,
    },
  ],
  npcs: [
    // Mushra - friendly mushroom girl who lives in the mushroom house
    createMushraNPC('mushra', { x: 23, y: 6 }, 'Mushra'),
    // Davead - French expat flamingo, hidden in the shade of the willow at (7,10)
    createDaveadNPC('davead', { x: 7, y: 10 }),
  ],
};
