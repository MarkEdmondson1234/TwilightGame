/**
 * @vitest-environment node
 *
 * Where other players exist.
 *
 * Presence, chat, NPC speech and shared placement each used to carry their own
 * copy of this predicate; they now share one, so they cannot disagree about
 * whether a map is inhabited.
 *
 * The procedural maps are the point of this file. They were excluded from the
 * shared world because a `Date.now()` seed made every entry a private world —
 * so two friends walking into the forest together were never in the same room.
 * Now that the seed is `hash(kind:totalDays:depth)` and the generators are
 * deterministic (tests/proceduralDeterminism.test.ts), the id names one world
 * everybody rebuilds identically, which is what a room key has to be.
 */
import { describe, it, expect, vi } from 'vitest';
import { gameState } from '../GameState';
import { transitionToMap } from '../maps';
import { isSharedMap, sharesFurniture } from '../multiplayer/sharedMaps';
import { MULTIPLAYER } from '../constants';
import { mushroomMap } from '../maps/definitions/mushroomMap';
import type { MapDefinition } from '../types';

const definitions = import.meta.glob<Record<string, unknown>>('../maps/definitions/*.ts', {
  eager: true,
});
const namedMapIds = new Set(
  Object.values(definitions).flatMap((module) =>
    Object.values(module)
      .filter(
        (value): value is MapDefinition =>
          typeof value === 'object' && value !== null && 'id' in value && 'grid' in value
      )
      .map((map) => map.id)
  )
);

describe('isSharedMap', () => {
  it('keeps players together in Mushra’s forest using its actual map id', () => {
    expect(isSharedMap(mushroomMap.id)).toBe(true);
    expect(isSharedMap('mushroom_map')).toBe(false);
  });

  it('uses real map ids for every shared named map', () => {
    for (const mapId of MULTIPLAYER.SHARED_MAPS) {
      expect(namedMapIds.has(mapId), mapId).toBe(true);
      expect(isSharedMap(mapId), mapId).toBe(true);
    }
  });

  it.each([
    'mums_kitchen',
    'home_upstairs',
    'house1',
    'house2',
    'house3',
    'house4',
    'cottage_interior',
    'shop',
    'seed_shed',
    'mushras_shop',
    'witch_hut_interior',
    'bear_den',
    'deep_forest',
    'bear_cave',
    'witch_hut',
    'seaSide',
  ])('keeps friends visible in public map %s', (mapId) => {
    expect(isSharedMap(mapId)).toBe(true);
  });

  it('keeps friends together in the bedroom, but each with their own furniture', () => {
    expect(isSharedMap('home_upstairs')).toBe(true);
    expect(sharesFurniture('home_upstairs')).toBe(false);
    expect(sharesFurniture('mums_kitchen')).toBe(true);
    expect(sharesFurniture('personal_garden')).toBe(false);
  });

  it('shares the daily procedural forests, mines and lava levels', () => {
    expect(isSharedMap('forest_123456')).toBe(true);
    expect(isSharedMap('cave_123456')).toBe(true);
    expect(isSharedMap('lava_123456')).toBe(true);
  });

  it('shares the magic shop between friends who went in from the same place', () => {
    const enterFrom = (mapId: string) => {
      vi.spyOn(gameState, 'getPlayerLocation').mockReturnValue({ mapId, position: { x: 5, y: 5 } });
      const { map } = transitionToMap('RANDOM_SHOP', { x: 4, y: 5 });
      expect(map.transitions[0].toMapId).toBe(mapId);
      return map.id;
    };
    const shop = enterFrom('forest_123456');
    expect(isSharedMap(shop)).toBe(true);
    expect(enterFrom('forest_123456')).toBe(shop);
    // Its exit leads somewhere else, so it has to be a different room.
    expect(enterFrom('cave_123456')).not.toBe(shop);
    expect(isSharedMap('RANDOM_SHOP')).toBe(false); // the placeholder id, never a real room
  });

  it('keeps the personal garden private', () => {
    expect(isSharedMap('personal_garden')).toBe(false);
  });

  it('does not match a map that merely starts with a shared prefix', () => {
    expect(isSharedMap('forest_glade')).toBe(false);
    expect(isSharedMap('cave_of_wonders')).toBe(false);
    expect(isSharedMap('RANDOM_FOREST')).toBe(false); // the placeholder id, never a real room
  });
});
