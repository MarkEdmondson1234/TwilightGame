import { type MapDefinition, TileType } from '../../types';
import { gatesOf } from '../worldGates';
import { parseGrid } from '../gridParser';
import { tileAssets } from '../../assets';
import { createBunnyflyNPC, createSparrowNPC } from '../../utils/npcFactories';

/**
 * Magical Lake
 *
 * A mystical clearing deep within the forest where an ancient
 * magical lake lies, visited by bunnyflies.
 *
 * This area is a rare and special discovery, accessible from the
 * deeper parts of the forest.
 *
 * Grid Legend:
 * G = Grass
 * L = Wall boundary (dense forest edges)
 * U = Bush (decorative foliage)
 * e = Fern (forest floor plant)
 * o = Oak Tree (seasonal)
 * t = Spruce Tree (evergreen)
 * y = Willow Tree (graceful weeping willow near water)
 * i = Wild Iris (grows near water)
 * P = Path
 * ( = Magical Lake (12x12 multi-tile sprite - SINGLE ANCHOR POINT)
 */

// 30x30 map - large enough for the magical lake and surrounding forest
const gridString = `
LLLLLLLLLLLLLLLLLLLLLLLLLLLLLt
LGGGGGGGGGGGoGGGPGGGGGGGGGGGGL
LGGeGGGGGGGGGGGGPGGGGGGGGGGGtL
LGGGGGGGGGGGGGGGPGGGGGGGGGGGGe
LGGUGGGGGGGGGGGGPGGGGGGGGGGUGy
LGGGPPPPPPPPPPPPPGGGGGGGGGGGtL
LGGGPGGyGGGGGGGGGGGGGGyGGGGGGL
LGoGPGGGGGGiGGGGGGiGGGGGGGGoGy
LGGGPGGGGGGGGGGGGGGGGGGGGGGGtL
LGGGPGGGGGiGGGGGGGGiGGGGGGGGGe
LGGGPGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGGGGoL
LGyGPGGGGGGGGGGGGGGGGGGGGGGyGL
LGGGPGGGGGGGGGGGGGGGGGGGGGGGtL
LGGGPGGGGGGGGGG(GGGGGGGGGGGGGe
LGGGPGGGGGGGGGGGGGGGGGGGPPPPPL
LGoGPGGGGGGGGGGGGGGGGGGGPGGGoL
LGGGPGGyGGGGGGGGGGGGGGyGPGGGtL
LGGGPGGGGGGGGGGGGGGGGGGGPGGGGe
LGGGPGGGGGiGGGGGGGGiGGGGPGGGGL
LGGGPGGGGGGGGGGGGGGGGGGGPGGGtL
LGGGPGGGGGGGiGGGGiGGGGGGPGGGyL
LGyGPGGGGGGGGGGGGGGGGGGGPGGyGL
LGGGPGGGGGGGGGGGGGGGGGGGPGGGtL
LGGUPPPPPPPPPPPPPPPPPPPPPUGGGe
LGGGGGGGPGGGGGGGGGGGGGGGGGGGoL
LGoGGGGGPGGGGGGGGGGGGGGGGGGGtL
LGGGGGGGPGGGGGGGGGGGGGGGGGGGGe
LGGGGGPPPPPPPPPPPPPPPPGGGGGGPL
LLLLLLLLLLLLLLLLLLLLLLLLLLLLLL
`;

export const magicalLake: MapDefinition = {
  id: 'magical_lake',
  name: 'Magical Lake',
  width: 30,
  height: 30,
  grid: parseGrid(gridString),
  colorScheme: 'forest',
  hasClouds: true,
  isRandom: false,
  backgroundTexture: {
    image: tileAssets.village_ground_texture,
    gridSize: 4,
    seasons: ['spring', 'summer', 'autumn'],
  },
  spawnPoint: { x: 27.5, y: 15.5 }, // Just in from the village
  transitions: [
    ...gatesOf('magical_lake'), // the ways to the areas around it
    {
      fromPosition: { x: 29, y: 29 },
      tileType: TileType.PATH,
      toMapId: 'deep_forest',
      toPosition: { x: 7, y: 28 }, // Return to deep forest via path
      label: 'To Sacred Grove',
    },
  ],
  npcs: [
    // Bunnyflies - magical creatures that flutter around the sacred waters
    createBunnyflyNPC(
      'bunnyfly_lake_1',
      { x: 6, y: 12 }, // West of the lake
      'Bunnyfly'
    ),
    createBunnyflyNPC(
      'bunnyfly_lake_2',
      { x: 23, y: 13 }, // East of the lake
      'Bunnyfly'
    ),
    createBunnyflyNPC(
      'bunnyfly_lake_3',
      { x: 14, y: 6 }, // North of the lake
      'Bunnyfly'
    ),
    // Sparrow - small bird near the lakeside
    createSparrowNPC(
      'sparrow_lake_1',
      { x: 10, y: 8 },
      'Sparrow'
    ),
  ],
};
