import { type MapDefinition, TileType } from '../../types';
import { gatesOf } from '../worldGates';
import { parseGrid } from '../gridParser';
import { tileAssets } from '../../assets';
import { createCowNPC } from '../../utils/npcFactories';

/**
 * Farm Area - Dedicated farming location
 *
 * A peaceful farming area with:
 * - Multiple farming plots organized in fields
 * - Path network for easy access
 * - Small pond for ambiance (6x6 lake sprite)
 * - Seed shed (building with door)
 * - Exit back to village
 *
 * Grid Legend:
 * G = Grass
 * L = Wall boundary (brick walls for map edges)
 * R = Rock (in-map decorative obstacles)
 * P = Path
 * ) = Small Lake (6x6 pond sprite)
 * U = Bush (decorative foliage)
 * e = Fern (forest floor plant)
 * X = Farm plot (fallow soil)
 * Z = Big Tree (extra large tree)
 * o = Oak Tree (seasonal oak tree)
 * t = Spruce Tree (evergreen conifer)
 * B = Building Wall (seed shed)
 * O = Building Roof
 * N = Building Door
 * V = Building Window
 */

const gridString = `
ULLGGGGGPLoZLLoLLoLL
LGGGGGGGPGoGGoGGGePU
UtGGGGGGPGGGGGGGUGPU
LGeGG)GGPGGGGGGGGGPL
UGGGGGGGPGGGGGGGGGPt
oGGeGGGGPGGGGGGGGGPL
UPPPPPPPPPPPPPPPPPP¬
UPXXPXXXXXPXXXXXGGeo
UPXXPXXXXXPXXXXXGGGU
UPXXPXXXXXPXXXXXGGGL
UPXXPXXXXXPXXXXXGGeL
UPXXPXXXXXPXXXXXGGGt
UPPPPPPPPPPPPPPP¬GGu
UPXXPXXXXXPXXXXXGGeU
UPXXPXXXXXPXXXXXGGGL
UPXXPXXXXXPXXXXXGGGo
UPXXPXXXXXPXXXXXeGGL
tPXXPXXXXXPXXXXXGGGU
LPPPPPPPPPPPPPPP¬GGL
LGGGlGGPGGGGGGGGGoGL
tGG=GGGPGGGGGGGGGeGG
LGGGGGGPGGGGG~GGlGGL
oGGGGGGPGGGlGGGGGeGt
LGGGGGGPPPPPPGGGeeGU
oGeGGGGPGGGGGGGGeGGL
LUGtGUUtUGUUGUUUUUGL
`;

export const farmArea: MapDefinition = {
  id: 'farm_area',
  name: 'Farm',
  width: 20,
  height: 26,
  grid: parseGrid(gridString, {
    '¬': TileType.GARDEN_LAMP, // ¬ = Garden lamp (lights up at dusk/night)
  }),
  colorScheme: 'village',
  hasClouds: true,
  isRandom: false,
  backgroundTexture: {
    image: tileAssets.village_ground_texture,
    gridSize: 4,
    seasons: ['spring', 'summer', 'autumn'],
  },
  spawnPoint: { x: 8.5, y: 1.5 }, // Just in from the village
  transitions: [
    ...gatesOf('farm_area'), // the ways to the areas around it
    {
      fromPosition: { x: 13, y: 22 }, // Garden shed door
      tileType: TileType.GARDEN_SHED,
      toMapId: 'seed_shed',
      toPosition: { x: 5, y: 5.5 }, // (5,4) clipped a wall tile
      label: 'To Seed Shed',
      hasDoor: true,
    },
    {
      fromPosition: { x: 18, y: 21 }, // Path in bottom-right area
      tileType: TileType.PATH,
      toMapId: 'bear_cave',
      toPosition: { x: 8, y: 18 }, // Arrive on path leading to bear's door
      label: "Path to Bear's Cave",
      requiresQuest: 'chill_bear_friendship', // Only accessible after meeting the bear and accepting invitation
      requiresQuestStage: 1, // Stage 1 = invitation accepted, path revealed
    },
  ],
  npcs: [
    // Dairy cow in the grassy area near the pond
    createCowNPC('farm_cow', { x: 5, y: 5 }, 'Bessie'),
  ],
};
