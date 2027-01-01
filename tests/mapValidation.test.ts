/**
 * Map Definition Validation Tests
 *
 * `validateMapDefinition()` (maps/gridParser.ts) runs at registration for designed
 * maps and at load for generated maps, but it only *logs* to the browser console — nothing fails, nothing
 * blocks. A map with a mismatched grid, an out-of-bounds spawn point, or a
 * transition that drops the player outside the target map ships silently unless
 * a developer happens to be watching the console at the right moment.
 *
 * These tests turn that advisory logging into a hard gate.
 *
 * WHAT BREAKS IF THESE FAIL:
 * - Grid dimension mismatch: tiles render offset from collision; the player
 *   walks through walls or sticks to empty air.
 * - Ragged rows: `map.grid[y][x]` returns undefined mid-row, so collision
 *   lookups silently fall through to "walkable".
 * - Out-of-bounds spawn point: the player spawns outside the map and
 *   MapManager has to spiral-search for a rescue position (or gives up).
 * - Transition to a non-existent map: `loadMap()` throws and the game hard-locks
 *   on the doorway.
 * - Transition `toPosition` out of bounds for the TARGET map: the source map
 *   validates clean, so runtime validation never catches this. The player walks
 *   through the door and lands outside the destination. CLAUDE.md flags this as
 *   a recurring mistake ("Ensure transition toPosition values are valid for the
 *   TARGET map (not just the source)").
 */

/** @vitest-environment node */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import * as parser from '../maps/gridParser';
import { isPositionValid } from '../utils/positionValidator';
import { mapManager } from '../maps/MapManager';
import { initializeMaps } from '../maps';
import {
  validateMapDefinition,
  clearValidationErrors,
  getValidationErrors,
} from '../maps/gridParser';
import { generateRandomCave } from '../maps/procedural';
import type { MapDefinition } from '../types';
import { FIXED_SEED, generateFixedSeedMaps } from './helpers/proceduralMaps';

/** Run the real validator against one map and return its errors/warnings. */
function validateOne(map: MapDefinition): { errors: string[]; warnings: string[] } {
  clearValidationErrors();
  validateMapDefinition(map);
  const collected = getValidationErrors();
  return {
    errors: collected.flatMap((v) => v.errors),
    warnings: collected.flatMap((v) => v.warnings),
  };
}

let registeredMaps: MapDefinition[] = [];
let allMaps: MapDefinition[] = [];

beforeAll(() => {
  initializeMaps();
  registeredMaps = mapManager.getAllMapIds().map((id) => mapManager.getMap(id)!);
  allMaps = [...registeredMaps, ...generateFixedSeedMaps()];
  clearValidationErrors();
});

describe('Map Validation - Registry Sanity', () => {
  it('registers a non-trivial set of maps including the village hub', () => {
    const ids = mapManager.getAllMapIds();
    expect(ids.length).toBeGreaterThan(10);
    expect(ids).toContain('village');
    expect(ids).toContain('debug_npcs');
    expect(registeredMaps.filter((map) => map.isRandom).map((map) => map.id)).toEqual([]);
  });

  it('validates static maps once and checks each new procedural layout on load', () => {
    const validate = vi.spyOn(parser, 'validateMapDefinition');
    try {
      const village = mapManager.getMap('village')!;
      mapManager.registerMap(village);
      mapManager.loadMap(village.id);
      mapManager.loadMap(village.id);
      expect(validate).toHaveBeenCalledTimes(1);

      for (const seed of [FIXED_SEED, FIXED_SEED + 1]) {
        const map = generateRandomCave(seed);
        mapManager.registerMap(map);
        validate.mockClear();
        mapManager.loadMap(map.id);
        expect(validate).toHaveBeenCalledExactlyOnceWith(map);
      }
    } finally {
      validate.mockRestore();
    }
  });

  it('checks default spawns and NPC positions against their own map', () => {
    const collisions: string[] = [];
    for (const map of registeredMaps) {
      mapManager.loadMap(map.id);
      if (!isPositionValid(map.spawnPoint)) collisions.push(map.id + '/spawn');
      for (const npc of map.npcs ?? []) {
        // Davead deliberately stands under the willow, hidden in its shade.
        if (map.id === 'mushroom_forest' && npc.id === 'davead') continue;
        if (!isPositionValid(npc.position)) collisions.push(map.id + '/' + npc.id);
      }
    }
    expect(collisions).toEqual([]);
  });
});

describe('Map Validation - validateMapDefinition() Must Pass Cleanly', () => {
  it('every map definition validates with zero errors', () => {
    const violations: string[] = [];

    for (const map of allMaps) {
      for (const error of validateOne(map).errors) {
        violations.push(`Map "${map.id}" (${map.width}x${map.height}): ${error}`);
      }
    }

    if (violations.length > 0) {
      console.error(
        'Map definition errors found:\n' +
          violations.join('\n') +
          '\n\nFIX: open the map file in maps/definitions/ and make the grid string ' +
          'match the declared width/height. Every row must have exactly `width` ' +
          'characters and there must be exactly `height` rows. Keep spawnPoint and ' +
          'every transition fromPosition inside those bounds.'
      );
    }
    expect(violations).toEqual([]);
  });

  it('no map places an NPC outside its bounds', () => {
    const violations: string[] = [];

    for (const map of allMaps) {
      for (const warning of validateOne(map).warnings) {
        violations.push(`Map "${map.id}" (${map.width}x${map.height}): ${warning}`);
      }
    }

    if (violations.length > 0) {
      console.error(
        'Out-of-bounds NPCs found:\n' +
          violations.join('\n') +
          '\n\nFIX: move the NPC position in the map definition inside ' +
          '(0..width-1, 0..height-1). Out-of-bounds NPCs are invisible and ' +
          'un-interactable.'
      );
    }
    expect(violations).toEqual([]);
  });
});

describe('Map Validation - Colour Schemes Resolve', () => {
  it('every map references a registered colour scheme', () => {
    const violations: string[] = [];

    for (const map of registeredMaps) {
      if (!mapManager.getColorScheme(map.colorScheme)) {
        violations.push(`Map "${map.id}" references unknown colour scheme "${map.colorScheme}"`);
      }
    }

    if (violations.length > 0) {
      console.error(
        'Unknown colour schemes:\n' +
          violations.join('\n') +
          '\n\nFIX: use a scheme name defined in maps/colorSchemes.ts, or register ' +
          'the new scheme in initializeMaps(). An unresolved scheme makes every ' +
          'tile fall back to its TILE_LEGEND base colour.'
      );
    }
    expect(violations).toEqual([]);
  });
});

describe('Map Validation - Cross-Map Transition Targets', () => {
  /**
   * RANDOM_* targets are generated on demand by transitionToMap() in
   * maps/index.ts, so they are not registered ahead of time and cannot be
   * resolved here.
   */
  const isProceduralTarget = (toMapId: string) => toMapId.startsWith('RANDOM_');

  it('every transition targets a map that exists', () => {
    const violations: string[] = [];

    for (const map of registeredMaps) {
      for (const t of map.transitions) {
        if (isProceduralTarget(t.toMapId)) continue;
        if (!mapManager.getMap(t.toMapId)) {
          violations.push(
            `Map "${map.id}" transition at (${t.fromPosition.x}, ${t.fromPosition.y})` +
              `${t.label ? ` "${t.label}"` : ''} targets unknown map "${t.toMapId}"`
          );
        }
      }
    }

    if (violations.length > 0) {
      console.error(
        'Transitions to non-existent maps:\n' +
          violations.join('\n') +
          '\n\nFIX: correct the toMapId typo, or register the target map in ' +
          'maps/index.ts initializeMaps(). MapManager.loadMap() throws on an ' +
          'unknown id, which hard-locks the game at the doorway.'
      );
    }
    expect(violations).toEqual([]);
  });

  it('every transition toPosition is in bounds for the TARGET map', () => {
    const violations: string[] = [];

    for (const map of registeredMaps) {
      for (const t of map.transitions) {
        if (isProceduralTarget(t.toMapId)) continue;
        const target = mapManager.getMap(t.toMapId);
        if (!target) continue; // Reported by the previous test.

        const { x, y } = t.toPosition;
        if (x < 0 || x >= target.width || y < 0 || y >= target.height) {
          violations.push(
            `Map "${map.id}" transition at (${t.fromPosition.x}, ${t.fromPosition.y})` +
              `${t.label ? ` "${t.label}"` : ''} -> "${t.toMapId}": ` +
              `toPosition (${x}, ${y}) is outside target bounds ` +
              `(0-${target.width - 1}, 0-${target.height - 1})`
          );
        }
      }
    }

    if (violations.length > 0) {
      console.error(
        'Transitions landing outside the target map:\n' +
          violations.join('\n') +
          "\n\nFIX: clamp toPosition to the TARGET map's dimensions. Runtime " +
          'validation only checks the source map, so this class of bug is ' +
          'invisible in the console.'
      );
    }
    expect(violations).toEqual([]);
  });

  it('every transition toPosition lands on walkable ground in the TARGET map', () => {
    // In-bounds is not enough: a toPosition can sit squarely inside a wall,
    // door frame or multi-tile sprite's collision box. MapManager.transitionToMap()
    // silently rescues that to the nearest safe square and reports it once via
    // Sentry (category "map") — the player never notices, but it shipped 12
    // times across the map set and produced 4 live production issues
    // (JAVASCRIPT-REACT-A/B/E/P) before anyone looked. Calling the real public
    // API here (not the private collision check) exercises the same rescue
    // path production hits.
    const violations: string[] = [];

    for (const map of registeredMaps) {
      for (const t of map.transitions) {
        if (isProceduralTarget(t.toMapId)) continue;
        const target = mapManager.getMap(t.toMapId);
        if (!target) continue; // Reported by the "targets a map that exists" test.

        const { x, y } = t.toPosition;
        if (x < 0 || x >= target.width || y < 0 || y >= target.height) continue; // Reported above.

        const { spawn } = mapManager.transitionToMap(t.toMapId, t.toPosition);
        if (spawn.x !== x || spawn.y !== y) {
          violations.push(
            `Map "${map.id}" transition at (${t.fromPosition.x}, ${t.fromPosition.y})` +
              `${t.label ? ` "${t.label}"` : ''} -> "${t.toMapId}": ` +
              `toPosition (${x}, ${y}) is inside a wall/obstacle — MapManager silently ` +
              `rescued to (${spawn.x.toFixed(2)}, ${spawn.y.toFixed(2)})`
          );
        }
      }
    }

    if (violations.length > 0) {
      console.error(
        'Transitions landing inside a wall/obstacle in the target map:\n' +
          violations.join('\n') +
          '\n\nFIX: nudge toPosition off the solid tile (or out of a multi-tile ' +
          "sprite's collision box) in the TARGET map's own definition file."
      );
    }
    expect(violations).toEqual([]);
  });
});
