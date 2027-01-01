import { type MapDefinition, TileType, NPCBehavior } from '../../types';
import { parseGrid } from '../gridParser';
import {
  createCatNPC,
  createDogNPC,
  createVillageElderNPC,
  createOldWomanKnittingNPC,
  createShopkeeperNPC,
  createVillageChildNPC,
  createMumNPC,
  createUmbraWolfNPC,
  createWitchWolfNPC,
  createChillBearNPC,
  createStellaNPC,
  createMorganNPC,
  createMushraNPC,
  createDeerNPC,
  createPuffleNPC,
  createSuffleNPC,
  createProfessorBirdimenNPC,
  createPossumNPC,
  createEugeneNPC,
  createEugeneNightNPC,
} from '../../utils/npcFactories';
import { createGoddessOfEyesNPC } from '../../utils/npcs/goddessOfEyes';
import { MAGIC_SHOP_SPAWN } from './magicShop';

/**
 * Debug NPC Showcase Map
 *
 * A test area for viewing and debugging all NPCs in one place.
 * Access via F7 key (dev only).
 *
 * Layout:
 * - Large grassy area with NPCs arranged in a grid
 * - Each NPC has a small platform with label
 * - Exit door at bottom to return to village
 *
 * Grid Legend:
 * G = Grass
 * P = Path (stepping stones)
 * L = Wall boundary (trees for map edges)
 * D = Door (exit)
 * S = Shop door (dev shortcut to the magic shop)
 */

const gridString = `
LLLLLLLLLLLLLLoLLLLLLLLLLLLLLL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGPPPPPPPPPPPPPPPPPPPPPPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGSGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPGGGGGGGGGGGGGGGGGGGGPGGGL
LGGGPPPPPPPPPPPPPPPPPPPPPPGGGL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGGGGGGGGGGGDGGGGGGGGGGGGGGL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LGGGGGGGGGGGGGGGGGGGGGGGGGGGGL
LLLLLLLLLLLLLLLLLLLLLLLLLLLLLL
`;

// Helper: strip seasonalLocations so debug NPCs stay on the debug map
function pinToDebugMap<T extends { seasonalLocations?: unknown }>(npc: T): T {
  delete npc.seasonalLocations;
  return npc;
}

export function createDebugMap(): MapDefinition {
  const npcs = [
    // Row 1: Small animals
    createCatNPC('debug_cat', { x: 6, y: 6 }, 'Cat'),
    createDogNPC('debug_dog', { x: 10, y: 6 }, 'Dog'),
    // Eugene the owl — asleep by day, awake at night. Two entries share one
    // perch; visibilityConditions.timeOfDay swaps them at dusk and dawn.
    createEugeneNPC('debug_eugene', { x: 14, y: 6 }),
    createEugeneNightNPC('debug_eugene_night', { x: 14, y: 6 }),

    // Row 2: Village folk (pinned — factory bakes in seasonalLocations that would relocate them)
    createVillageElderNPC('debug_elder', { x: 6, y: 10 }, 'Village Elder'),
    pinToDebugMap(createOldWomanKnittingNPC('debug_old_woman', { x: 10, y: 10 }, 'Granny')),
    pinToDebugMap(createVillageChildNPC('debug_child', { x: 14, y: 10 }, 'Mary')),
    createMumNPC('debug_mum', { x: 18, y: 10 }, 'Mum'),

    // Row 3: Shopkeeper + Goddess of Eyes
    createShopkeeperNPC('debug_shopkeeper', { x: 6, y: 14 }, 'Shopkeeper Fox'),
    createGoddessOfEyesNPC('debug_goddess_of_eyes', { x: 22, y: 14 }),

    // Row 4: Forest creatures (larger, need more space)
    createUmbraWolfNPC('debug_umbra_wolf', { x: 6, y: 18 }, 'Umbra Wolf'),
    createWitchWolfNPC('debug_witch_wolf', { x: 14, y: 18 }, 'Witch Wolf'),
    createChillBearNPC('debug_chill_bear', { x: 22, y: 18 }, 'Chill Bear'),

    // Row 5: Fairies (tiny)
    createStellaNPC('debug_stella', { x: 6, y: 22 }, 'Stella'),
    createMorganNPC('debug_morgan', { x: 10, y: 22 }, 'Morgan'),

    // Row 5 continued: Forest creatures
    createMushraNPC('debug_mushra', { x: 14, y: 22 }, 'Mushra'),
    // Deer walking a patrol loop — dev demo of NPCBehavior.PATROL (issue TODO in NPCManager)
    {
      ...createDeerNPC('debug_deer', { x: 18, y: 22 }, 'Deer'),
      behavior: NPCBehavior.PATROL,
      patrolPath: [
        { x: 18, y: 22 },
        { x: 21, y: 22 },
        { x: 21, y: 24 },
        { x: 18, y: 24 },
      ],
      patrolPauseMs: 2000,
    },

    // Row 6: Puffle & Suffle duo (always together!)
    createPuffleNPC('debug_puffle', { x: 6, y: 26 }, 'Puffle'),
    createSuffleNPC('debug_suffle', { x: 8, y: 26 }, 'Suffle'),

    // Row 6 continued: Professor Birdimen
    createProfessorBirdimenNPC('debug_professor_birdimen', { x: 12, y: 26 }, 'Professor Birdimen'),

    // Row 6 continued: Possum (plays dead when approached!)
    createPossumNPC('debug_possum', { x: 18, y: 26 }, 'Possum'),
  ];

  return {
    id: 'debug_npcs',
    name: 'NPC Debug Showcase',
    width: 30,
    height: 30,
    grid: parseGrid(gridString),
    colorScheme: 'village',
    // Every NPC in the game lives here, so it is already at the mobile texture
    // budget (tests/mapTextureBudget.test.ts); the village's parallax tree
    // crowns would tip it over, and a debug showcase does not need framing.
    foregroundParallax: false,
    isRandom: false,
    spawnPoint: { x: 15, y: 25 }, // Near the exit door
    transitions: [
      {
        fromPosition: { x: 14, y: 26 },
        tileType: TileType.DOOR,
        toMapId: 'village',
        toPosition: { x: 15, y: 15 }, // Center of village
        hasDoor: true,
      },
      {
        // Dev shortcut to the Wizard Trials antechamber (normally reached via a rare
        // roll deep in the lava levels - see generateLavaMap() in maps/procedural.ts)
        fromPosition: { x: 27, y: 6 },
        tileType: TileType.DOOR,
        toMapId: 'wizard_trials',
        toPosition: { x: 2, y: 8 }, // (3,7) clipped a wall tile
        label: 'To Wizard Trials',
      },
      {
        // Dev shortcut to the magic shop (normally a rare roll in the procedural
        // forest and mines). RANDOM_SHOP sends the exit back here.
        fromPosition: { x: 27, y: 10 },
        tileType: TileType.SHOP_DOOR,
        toMapId: 'RANDOM_SHOP',
        toPosition: MAGIC_SHOP_SPAWN,
        label: 'To Magic Shop',
      },
    ],
    npcs,
  };
}
