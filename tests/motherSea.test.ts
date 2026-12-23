/**
 * @vitest-environment node
 *
 * Mother Sea comes to the Sea Side in winter. She stands on water nobody can
 * walk on, so moving her or her reach slightly would leave her impossible to
 * talk to, with nothing to show for it but a player clicking in vain.
 */
import { expect, it } from 'vitest';
import { PLAYER_SIZE } from '../constants';
import { magicalLake } from '../maps/definitions/magicalLake';
import { seaSide } from '../maps/definitions/seaSide';
import { TileType, type MapDefinition, type NPC } from '../types';
import { MOTHER_SEA_NPC_ID } from '../utils/npcs/forest/motherSea';

function npcsOn(map: MapDefinition): NPC[] {
  const layered = (map.layers ?? []).flatMap((layer) => (layer.type === 'npc' ? [layer.npc] : []));
  return [...(map.npcs ?? []), ...layered];
}
const find = (map: MapDefinition) => npcsOn(map).find((npc) => npc.id === MOTHER_SEA_NPC_ID);

it('is at the Sea Side in winter, and no longer at the lake', () => {
  expect(find(seaSide)?.visibilityConditions).toEqual({ season: 'winter' });
  expect(find(magicalLake)).toBeUndefined();
});

it('can be reached from the sand, along at least two tiles of it', () => {
  const { position, interactionRadius } = find(seaSide)!;
  const half = PLAYER_SIZE / 2;
  const open = (x: number, y: number) => {
    const tile = seaSide.grid[Math.floor(y)]?.[Math.floor(x)];
    return tile !== undefined && tile !== TileType.WALL;
  };
  // Where a walking player can stand: the whole body clear, not just its centre
  const reachableX = new Set<number>();
  for (let x = 0.5; x < seaSide.width; x += 0.1) {
    for (let y = 0.5; y < seaSide.height; y += 0.1) {
      const clear = [-half, half].every((dx) => [-half, half].every((dy) => open(x + dx, y + dy)));
      if (clear && Math.hypot(x - position.x, y - position.y) <= interactionRadius!) {
        reachableX.add(x);
      }
    }
  }
  expect(reachableX.size).toBeGreaterThanOrEqual(20);
});
