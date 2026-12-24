/** @vitest-environment node */
import { COMMUNAL_EASEL } from '../data/communalEasel';
import { describe, it, expect, vi } from 'vitest';
import { seedShed } from '../maps/definitions/seedShed';
import { farmArea } from '../maps/definitions/farmArea';
import { TILE_LEGEND } from '../data/tiles';
import { CollisionType } from '../types';
import { getItem } from '../data/items';
import {
  getMiniGameLocationsForMap,
  getMiniGamesForMapLocation,
  getMiniGamesForPlacedItem,
} from '../minigames/registry';
import { placedItemProvider } from '../utils/interactions/providers/placedItems';
import type { InteractionContext, PlacedItem } from '../utils/interactions/types';
import { SHED_CRAFTING_TABLE } from '../utils/tinyWreathLesson';

/**
 * The Tiny Wreath lesson uses Mushra's crafting table in the seed shed, not the
 * communal easel. These pin down where the table sits and that it is the only
 * route the lesson points at.
 */

const { x: TX, y: TY } = SHED_CRAFTING_TABLE.position;

function isWalkable(x: number, y: number): boolean {
  const tile = seedShed.grid[y]?.[x];
  if (tile === undefined) return false;
  return TILE_LEGEND[tile].collisionType !== CollisionType.SOLID;
}

/** Same bounding box the click hit-test uses (utils/interactions/index.ts). */
function tableHitTiles(): Array<{ x: number; y: number }> {
  const scale = getItem('crafting_table')?.placedScale ?? 1;
  const lo = (scale - 1) / 2;
  const hi = (scale + 1) / 2;
  const tiles: Array<{ x: number; y: number }> = [];
  for (let y = Math.floor(TY - lo); y <= Math.floor(TY + hi); y++)
    for (let x = Math.floor(TX - lo); x <= Math.floor(TX + hi); x++) tiles.push({ x, y });
  return tiles;
}

function placedTable(): PlacedItem {
  return {
    id: SHED_CRAFTING_TABLE.id,
    itemId: 'crafting_table',
    position: { x: TX, y: TY },
    mapId: SHED_CRAFTING_TABLE.mapId,
    image: '/table.png',
    permanent: true,
  } as PlacedItem;
}

describe('crafting table in the seed shed', () => {
  it('targets the real seed shed, which the farm leads to', () => {
    expect(SHED_CRAFTING_TABLE.mapId).toBe(seedShed.id);
    expect(farmArea.transitions.some((t) => t.toMapId === seedShed.id)).toBe(true);
  });

  it('stands on floor with walkable floor in front of it', () => {
    expect(isWalkable(TX, TY)).toBe(true);
    expect(isWalkable(TX, TY + 1) || isWalkable(TX + 1, TY) || isWalkable(TX - 1, TY)).toBe(true);
  });

  it('does not cover the door, the arrival spot or the spawn point', () => {
    const covered = tableHitTiles();
    const hits = (p: { x: number; y: number }) =>
      covered.some((t) => t.x === Math.floor(p.x) && t.y === Math.floor(p.y));
    const protectedSpots = [
      ...seedShed.transitions.map((t) => t.fromPosition),
      ...farmArea.transitions.filter((t) => t.toMapId === seedShed.id).map((t) => t.toPosition),
      seedShed.spawnPoint,
    ];
    expect(protectedSpots.filter(hits)).toEqual([]);
  });

  it('is a fixed crafting table that opens the wreath workshop and cannot be picked up', () => {
    expect(getItem('crafting_table')?.fixed).toBe(true);
    const interactions = placedItemProvider({
      itemAtPosition: placedTable(),
      onPlacedItemAction: vi.fn(),
      onOpenMiniGame: vi.fn(),
      tilePos: { x: TX, y: TY },
    } as unknown as InteractionContext);
    expect(interactions.map((i) => i.label)).toContain('Make a Wreath');
    expect(interactions.find((i) => i.type === 'pickup_item')).toBeUndefined();
    expect(getMiniGamesForPlacedItem('crafting_table').map((m) => m.id)).toContain('wreath-making');
  });

  it('does not hang the wreath workshop on the communal easel', () => {
    expect(
      getMiniGamesForMapLocation(COMMUNAL_EASEL.mapId, COMMUNAL_EASEL.x, COMMUNAL_EASEL.y).map(
        (m) => m.id
      )
    ).not.toContain('wreath-making');
    expect(getMiniGameLocationsForMap(COMMUNAL_EASEL.mapId).map((l) => l.def.id)).not.toContain(
      'wreath-making'
    );
  });
});
