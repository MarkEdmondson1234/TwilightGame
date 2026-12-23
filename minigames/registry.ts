import { crateTrailDefinition } from './crate-trail/definition';
/**
 * Mini-Game Registry
 *
 * Central registry of all mini-games. To add a new mini-game:
 * 1. Create a folder under minigames/ with definition.ts + component
 * 2. Import the definition here
 * 3. Add it to MINI_GAME_DEFINITIONS
 *
 * That's it — no other files need to change.
 */

import type { MiniGameDefinition } from './types';

// Import mini-game definitions
import { decorationCraftingDefinition } from './decoration-crafting/definition';
import { paintingEaselDefinition } from './painting-easel/definition';
import { pumpkinCarvingDefinition } from './pumpkin-carving/definition';
import { wreathMakingDefinition } from './wreath-making/definition';
import {
  goblinCombatDefinition,
  mineCreatureCombatDefinitions,
  umbraWolfCombatDefinition,
} from './combat-encounter/definition';
import { skiingDefinition } from './skiing/definition';
import { slidingCratePuzzleDefinition } from './sliding-crate-puzzle/definition';
import { lavaLeapDefinition } from './lava-leap/definition';
import { testOfAgilityDefinition } from './test-of-agility/definition';

/**
 * All registered mini-games.
 */
const MINI_GAME_DEFINITIONS: MiniGameDefinition[] = [
  decorationCraftingDefinition,
  paintingEaselDefinition,
  pumpkinCarvingDefinition,
  wreathMakingDefinition,
  goblinCombatDefinition,
  umbraWolfCombatDefinition,
  ...mineCreatureCombatDefinitions,
  skiingDefinition,
  slidingCratePuzzleDefinition,
  crateTrailDefinition,
  lavaLeapDefinition,
  testOfAgilityDefinition,
];

// =============================================================================
// Indexed lookup maps (built once on import)
// =============================================================================

const byId = new Map<string, MiniGameDefinition>();
const byPlacedItem = new Map<string, MiniGameDefinition[]>();
const byNpc = new Map<string, MiniGameDefinition[]>();
const byNpcName = new Map<string, MiniGameDefinition[]>();
const byInventoryItem = new Map<string, MiniGameDefinition[]>();
const byMapLocation = new Map<string, MiniGameDefinition[]>();
const byMapId = new Map<string, Array<{ def: MiniGameDefinition; x: number; y: number }>>();

/** Stable key for a map tile: `mapId:x:y`. */
function mapLocationKey(mapId: string, x: number, y: number): string {
  return `${mapId}:${x}:${y}`;
}

function buildIndices(): void {
  byId.clear();
  byPlacedItem.clear();
  byNpc.clear();
  byNpcName.clear();
  byInventoryItem.clear();
  byMapLocation.clear();
  byMapId.clear();

  for (const def of MINI_GAME_DEFINITIONS) {
    byId.set(def.id, def);

    if (def.triggers.placedItemId) {
      const list = byPlacedItem.get(def.triggers.placedItemId) ?? [];
      list.push(def);
      byPlacedItem.set(def.triggers.placedItemId, list);
    }
    if (def.triggers.npcId) {
      const list = byNpc.get(def.triggers.npcId) ?? [];
      list.push(def);
      byNpc.set(def.triggers.npcId, list);
    }
    if (def.triggers.npcNameMatch) {
      const list = byNpcName.get(def.triggers.npcNameMatch) ?? [];
      list.push(def);
      byNpcName.set(def.triggers.npcNameMatch, list);
    }
    if (def.triggers.inventoryItemId) {
      const list = byInventoryItem.get(def.triggers.inventoryItemId) ?? [];
      list.push(def);
      byInventoryItem.set(def.triggers.inventoryItemId, list);
    }
    if (def.triggers.mapLocation) {
      const { mapId, x, y } = def.triggers.mapLocation;
      const key = mapLocationKey(mapId, x, y);
      const list = byMapLocation.get(key) ?? [];
      list.push(def);
      byMapLocation.set(key, list);

      const mapList = byMapId.get(mapId) ?? [];
      mapList.push({ def, x, y });
      byMapId.set(mapId, mapList);
    }
  }
}

buildIndices();

// =============================================================================
// Public API
// =============================================================================

/** Get a mini-game definition by ID. */
export function getMiniGame(id: string): MiniGameDefinition | undefined {
  return byId.get(id);
}

/** Get all mini-games triggered by a placed item. */
export function getMiniGamesForPlacedItem(itemId: string): MiniGameDefinition[] {
  return byPlacedItem.get(itemId) ?? [];
}

/** Get all mini-games triggered by an NPC (by exact ID). */
export function getMiniGamesForNPC(npcId: string): MiniGameDefinition[] {
  return byNpc.get(npcId) ?? [];
}

/** Get all mini-games triggered by NPC name match (for dynamic NPC IDs). */
export function getMiniGamesForNPCName(npcName: string): MiniGameDefinition[] {
  return byNpcName.get(npcName) ?? [];
}

/** Get all mini-games triggered by an inventory item. */
export function getMiniGamesForInventoryItem(itemId: string): MiniGameDefinition[] {
  return byInventoryItem.get(itemId) ?? [];
}

/** Get all mini-games triggered by standing on / clicking a specific map tile. */
export function getMiniGamesForMapLocation(
  mapId: string,
  x: number,
  y: number
): MiniGameDefinition[] {
  return byMapLocation.get(mapLocationKey(mapId, x, y)) ?? [];
}

/** Get every mapLocation trigger on a given map, with its (x, y) — for drawing interaction indicators. */
export function getMiniGameLocationsForMap(
  mapId: string
): Array<{ def: MiniGameDefinition; x: number; y: number }> {
  return byMapId.get(mapId) ?? [];
}

/** Get all registered mini-game definitions. */
export function getAllMiniGames(): readonly MiniGameDefinition[] {
  return MINI_GAME_DEFINITIONS;
}
