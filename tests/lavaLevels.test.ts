/**
 * The lava levels are mazes of islands, and each is only passed by finishing its
 * own stage of Lava Leap. Every one of these would strand a player: a stage
 * behind its own sunken bridge, a way deeper that opens early, or a finished
 * stage that leaves the bridge down.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameState } from '../GameState';
import { generateLavaMap } from '../maps/lava/generateLava';
import {
  LAVA_SPAWN,
  LAVA_STAGES,
  lavaLevel,
  leadsToLair,
  stageForDepth,
  stageQuest,
} from '../maps/lava/levels';
import { MineGrid } from '../maps/mine/mineGrid';
import { MINE_SPAWN } from '../maps/mine/generateMine';
import { initializeMaps, transitionToMap } from '../maps';
import { kingLavaFrogLair } from '../maps/definitions/kingLavaFrogLair';
import { mapManager } from '../maps/MapManager';
import { createStageState, createState } from '../minigames/lava-leap/engine';
import { recordFinishedRun } from '../minigames/lava-leap/progression';
import { applyLavaProgress, enterLeapCaveNearby, finishStages } from '../utils/lavaProgress';
import { lavaLightMap, LIGHT } from '../utils/lavaLight';
import { eventBus, GameEvent } from '../utils/EventBus';
import { TileType, type MapDefinition } from '../types';

const LEVELS = Array.from({ length: 120 }, (_, i) => ({
  seed: 7919 * (i + 1),
  depth: (i % 9) + 1,
}));
const doorTo = (map: MapDefinition, label: RegExp) =>
  map.transitions.find((t) => label.test(t.label ?? ''))!;
const DEEPER = /Deeper into Lava|Something stirs/;

/** Whether somewhere that can be walked to from the start is near enough to use `at`. */
function canReach(map: MapDefinition, at: { x: number; y: number }, within = 1.5): boolean {
  const steps = new MineGrid(map.grid).distancesFrom(LAVA_SPAWN);
  return steps.some((distance, i) => {
    const x = (i % map.width) + 0.5;
    const y = Math.floor(i / map.width) + 0.5;
    return distance >= 0 && Math.abs(x - at.x) < within && Math.abs(y - at.y) < within;
  });
}
const raise = (map: MapDefinition): MapDefinition => ({
  ...map,
  grid: map.grid.map((row) =>
    row.map((tile) => (tile === TileType.LAVA_BRIDGE_SUNK ? TileType.LAVA_BRIDGE : tile))
  ),
});

beforeAll(() => initializeMaps());
afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  for (const quest of [...LAVA_STAGES.map(stageQuest), 'lava_leap_passage'])
    delete gameState.getState().quests?.[quest];
  gameState.setLavaDepth(0);
  gameState.setCaveDepth(0);
});

describe('a lava level', () => {
  it('can be started, and its stage and way back reached, before the bridge is up', () => {
    const stuck = LEVELS.filter(({ seed, depth }) => {
      const map = generateLavaMap(seed, depth);
      const guide = map.npcs!.find((npc) => npc.id.startsWith('lava_leap_guide'))!;
      return (
        !new MineGrid(map.grid).isFree(LAVA_SPAWN.x, LAVA_SPAWN.y) ||
        !canReach(map, guide.position, 1.2) ||
        !canReach(map, doorTo(map, /Back to the Mines/).fromPosition)
      );
    });
    expect(stuck).toEqual([]);
  });

  it('keeps the way deeper out of reach until the bridge rises, and not after', () => {
    const wrong = LEVELS.filter(({ seed, depth }) => {
      const map = generateLavaMap(seed, depth);
      const door = doorTo(map, DEEPER).fromPosition;
      return canReach(map, door) || !canReach(raise(map), door);
    });
    expect(wrong).toEqual([]);
  });

  it('puts nobody in the lava, and leaves no island cut off once the bridge is up', () => {
    const wrong = LEVELS.filter(({ seed, depth }) => {
      const map = raise(generateLavaMap(seed, depth));
      const grid = new MineGrid(map.grid);
      const steps = grid.distancesFrom(LAVA_SPAWN);
      const inLava = map.npcs!.some(({ position: { x, y } }) =>
        [TileType.LAVA_SEA, TileType.LAVA_LEAP_CAVE].includes(
          map.grid[Math.floor(y)][Math.floor(x)]
        )
      );
      const cutOff = map.grid.some((row, y) =>
        row.some(
          (tile, x) =>
            tile === TileType.LAVA_ROCK && grid.isFree(x, y) && steps[y * map.width + x] < 0
        )
      );
      return inLava || cutOff;
    });
    expect(wrong).toEqual([]);
  });

  it('is the same for everybody on the same day', () => {
    const [a, b] = [1, 2].map(() => generateLavaMap(4242, 3));
    expect(a.grid).toEqual(b.grid);
    expect(a.npcs!.map((n) => n.id)).toEqual(b.npcs!.map((n) => n.id));
  });

  it('is lit along the lava and dark away from it, with a glow to find the cave by', () => {
    const map = generateLavaMap(4242, 2);
    const { dark, warm, crystal, width } = lavaLightMap(map);
    const at = (x: number, y: number) =>
      Math.round((y + LIGHT.margin) * LIGHT.samplesPerTile) * width +
      Math.round((x + LIGHT.margin) * LIGHT.samplesPerTile);
    const lavaY = map.grid.findIndex((row) => row[1] === TileType.LAVA_SEA);
    expect(dark[at(1.5, lavaY + 0.5)]).toBe(0);
    expect(dark[at(LAVA_SPAWN.x, LAVA_SPAWN.y)]).toBeGreaterThan(0.9);
    expect(warm[at(LAVA_SPAWN.x, LAVA_SPAWN.y)]).toBe(0);
    const y = map.grid.findIndex((row) => row.includes(TileType.LAVA_LEAP_CAVE));
    const x = map.grid[y].indexOf(TileType.LAVA_LEAP_CAVE);
    expect(crystal[at(x + 0.5, y + 0.5)]).toBeGreaterThan(0.9);
  });

  it('is bright on some levels and dark on others, but never darkest on the first', () => {
    const kinds = (first: boolean) =>
      new Set(
        LEVELS.filter(({ depth }) => (depth === 1) === first).map(
          ({ seed, depth }) => generateLavaMap(seed, depth).lavaDarkness!
        )
      );
    expect(kinds(false).size).toBe(3);
    expect(Math.max(...kinds(true))).toBeLessThan(Math.max(...kinds(false)));
    // Always enough light to see your own character by.
    expect(Math.max(...kinds(false))).toBeLessThan(0.9);
  });

  it('still has pools to sift for phoenix ash', () => {
    const pools = [TileType.LAVA_LAKE_SM, TileType.LAVA_LAKE_MD];
    const dry = LEVELS.filter(
      ({ seed, depth }) =>
        !generateLavaMap(seed, depth)
          .grid.flat()
          .some((t) => pools.includes(t))
    );
    expect(dry.length).toBeLessThan(LEVELS.length / 10);
  });
});

describe('the order of the lava levels', () => {
  it('meets each stage in turn, then the lair on every fifth level', () => {
    expect([1, 2, 3, 4, 5].map(stageForDepth)).toEqual([
      'lava',
      'grotto',
      'heights',
      'forge',
      'lava',
    ]);
    expect([1, 2, 3, 4, 5, 8].map(leadsToLair)).toEqual([false, false, false, true, false, true]);
    // The lair takes level 5, so the fifth maze is level 6.
    expect([1, 4, 5, 8, 9].map(lavaLevel)).toEqual([1, 4, 6, 9, 11]);
  });

  it('goes down to the lair and back up to the level above it', () => {
    gameState.setLavaDepth(3);
    const fourth = transitionToMap('RANDOM_LAVA', LAVA_SPAWN).map;
    const down = doorTo(fourth, DEEPER);
    expect(down.toMapId).toBe('king_lava_frog_lair');
    transitionToMap('king_lava_frog_lair', down.toPosition);
    const up = kingLavaFrogLair.transitions.find((t) => t.label === 'Exit Lair')!;
    finishStages(['forge']);
    const back = transitionToMap(up.toMapId, up.toPosition);
    expect(back.map.id).toBe(fourth.id);
    expect(Math.abs(back.spawn.x - down.fromPosition.x)).toBeLessThan(1.5);
    expect(Math.abs(back.spawn.y - down.fromPosition.y)).toBeLessThan(1.5);
    const deeper = transitionToMap('RANDOM_LAVA', LAVA_SPAWN).map;
    expect(deeper.name).toContain('Lava Level 6');
  });

  it('comes back up into the mine level it was entered from', () => {
    gameState.setCaveDepth(4);
    const den = transitionToMap('RANDOM_CAVE', MINE_SPAWN).map;
    const lava = transitionToMap('RANDOM_LAVA', LAVA_SPAWN).map;
    const door = doorTo(lava, /Back to the Mines/);
    expect(transitionToMap(door.toMapId, door.toPosition).map.id).toBe(den.id);
    expect(gameState.getCaveDepth()).toBe(5);
    transitionToMap('village', { x: 20, y: 5 });
    expect(gameState.getCaveDepth()).toBe(0);
  });
});

describe('finishing a stage', () => {
  const sunk = (map: MapDefinition) => map.grid.flat().includes(TileType.LAVA_BRIDGE_SUNK);
  const won = (stage: (typeof LAVA_STAGES)[number]) => ({ ...createStageState(stage), won: true });

  it('raises the bridge there and then, and it is still up next time', () => {
    gameState.setLavaDepth(1);
    const map = transitionToMap('RANDOM_LAVA', LAVA_SPAWN).map;
    expect(stageForDepth(2)).toBe('grotto');
    expect(sunk(map)).toBe(true);
    expect(recordFinishedRun(won('grotto'), 'grotto', false)).toBe(true);
    expect(sunk(mapManager.getCurrentMap()!)).toBe(false);
    expect(sunk(applyLavaProgress(generateLavaMap(99, 2), 2))).toBe(false);
    expect(sunk(applyLavaProgress(generateLavaMap(99, 3), 3))).toBe(true);
  });

  it('does not count practice, giving up, or another stage', () => {
    gameState.setLavaDepth(1);
    transitionToMap('RANDOM_LAVA', LAVA_SPAWN);
    recordFinishedRun(won('grotto'), 'grotto', true);
    recordFinishedRun(createStageState('grotto'), 'grotto', false);
    recordFinishedRun(won('forge'), 'grotto', false);
    recordFinishedRun({ ...createState(), won: true }, null, false);
    expect(sunk(mapManager.getCurrentMap()!)).toBe(true);
  });

  it('keeps what players finished before the stages were split up', () => {
    gameState.startQuest('lava_leap_passage');
    const saved: Record<string, string> = {
      'twilight_minigame_lava-leap': JSON.stringify({
        completed: true,
        routesCompleted: ['heights'],
      }),
    };
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved[key] ?? null,
      setItem: () => {},
      removeItem: () => {},
    });
    const open = [1, 2, 3, 4].map(
      (depth) => !sunk(applyLavaProgress(generateLavaMap(5, depth), depth))
    );
    expect(open).toEqual([true, false, true, false]);
  });

  it('can be started from the cave mouth with the action key', () => {
    gameState.setLavaDepth(0);
    const map = transitionToMap('RANDOM_LAVA', LAVA_SPAWN).map;
    const y = map.grid.findIndex((row) => row.includes(TileType.LAVA_LEAP_CAVE));
    const x = map.grid[y].indexOf(TileType.LAVA_LEAP_CAVE);
    let entered = 0;
    const stop = eventBus.on(GameEvent.LEAP_CAVE_ENTERED, () => entered++);
    expect(enterLeapCaveNearby(LAVA_SPAWN, map.id)).toBe(false);
    expect(enterLeapCaveNearby({ x: x + 0.5, y: y + 1.6 }, map.id)).toBe(true);
    stop();
    expect(entered).toBe(1);
  });
});
