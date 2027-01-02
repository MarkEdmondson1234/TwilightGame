/** @vitest-environment node */
import { afterEach, expect, it, vi } from 'vitest';
import { npcManager } from '../NPCManager';
import { CollisionType, TileType } from '../types';
import { createUmbraWolfNPC } from '../utils/npcs/forest/umbraWolf';
import * as paths from '../utils/gridPath';
import { findPath } from '../utils/pathfinding';

const maze = ['#######', '#.#...#', '#.#.#.#', '#...#.#', '#######'];

vi.mock('../maps/MapManager', () => ({
  mapManager: { getCurrentMap: () => ({ width: maze[0].length, height: maze.length }) },
}));
vi.mock('../utils/mapUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/mapUtils')>()),
  getTileData: (x: number, y: number) => ({
    type: maze[y]?.[x] === '.' ? TileType.GRASS : TileType.THICKET,
    collisionType: maze[y]?.[x] === '.' ? CollisionType.WALKABLE : CollisionType.SOLID,
  }),
}));

function spawn(id: string) {
  const wolf = createUmbraWolfNPC(id, { x: 1.5, y: 1.5 });
  npcManager.registerNPCs(id, [wolf]);
  npcManager.setCurrentMap(id);
  return wolf;
}

afterEach(() => vi.restoreAllMocks());

it('tracks the player round a hairpin and only starts combat on contact', () => {
  const wolf = spawn('hairpin');
  const fight = vi.spyOn(npcManager, 'initiateCombat');
  const search = vi.spyOn(paths, 'findGridPath');
  const player = { x: 3.5, y: 1.5 };
  for (let frame = 0; frame < 300 && !fight.mock.calls.length; frame++) {
    npcManager.updateNPCs(1 / 60, player);
    const { x, y } = wolf.position;
    expect(maze[Math.floor(y)][Math.floor(x)]).toBe('.');
    if (frame === 30) expect(y).toBeGreaterThan(2);
  }
  expect(wolf.position.x).toBeCloseTo(3.5, 1);
  expect(wolf.position.y).toBeLessThanOrEqual(2.7);
  expect(fight).toHaveBeenCalledOnce();
  expect(search).toHaveBeenCalledOnce();
});

it('leaves sight-only enemies behind the wall', () => {
  const wolf = spawn('sight_only');
  delete wolf.hostileConfig!.tracksByScent;
  const search = vi.spyOn(paths, 'findGridPath');
  npcManager.updateNPCs(1 / 60, { x: 3.5, y: 1.5 });
  expect(search).not.toHaveBeenCalled();
  expect(wolf.animatedStates?.currentState).not.toBe('pursuing');
});

it('changes course when the player moves to another corridor', () => {
  const wolf = spawn('turn_back');
  for (let i = 0; i < 80; i++) npcManager.updateNPCs(1 / 60, { x: 3.5, y: 1.5 });
  expect(wolf.position.y).toBeCloseTo(3.5);
  npcManager.updateNPCs(1 / 60, { x: 1.5, y: 1.5 });
  expect(wolf.position.y).toBeLessThan(3.5);
});

it('limits detours without limiting ordinary click-to-move paths', () => {
  const start = { x: 1.5, y: 1.5 };
  const goal = { x: 3.5, y: 1.5 };
  const walkable = (x: number, y: number) => maze[y]?.[x] === '.';
  expect(paths.findGridPath({ x: 1, y: 1 }, { x: 3, y: 1 }, walkable, 5)).toBeNull();
  expect(paths.findGridPath({ x: 1, y: 1 }, { x: 3, y: 1 }, walkable, 6)).toHaveLength(6);
  expect(findPath({ start, goal })).toHaveLength(6);
});

it('caches a failed search and ignores players beyond detection range', () => {
  const wolf = spawn('sealed');
  const search = vi.spyOn(paths, 'findGridPath');
  npcManager.updateNPCs(1 / 60, { x: 9.5, y: 1.5 });
  expect(search).not.toHaveBeenCalled();
  for (let i = 0; i < 10; i++) npcManager.updateNPCs(1 / 60, { x: 4.5, y: 3.5 });
  expect(search).toHaveBeenCalledOnce();
  expect(wolf.animatedStates?.currentState).not.toBe('pursuing');
});

it('starts a new trail from the current wolf when a forest is regenerated', () => {
  spawn('returning');
  const player = { x: 3.5, y: 1.5 };
  npcManager.updateNPCs(1 / 60, player);
  const replacement = createUmbraWolfNPC('returning', { x: 5.5, y: 3.5 });
  npcManager.registerNPCs('returning', [replacement]);
  npcManager.updateNPCs(1 / 60, player);
  expect(replacement.position.y).toBeLessThan(3.5);
  expect(replacement.position.x).toBe(5.5);
});
