/**
 * The forest's trails, clearings and overgrown side paths. Each of these would
 * strand a player or waste their walk: a way on that cannot be reached, brambles
 * across the only trail, a landmark that is not there, an animal in a thicket.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOREST_TRAIL } from '../constants';
import { gameState } from '../GameState';
import { initializeMaps, mapManager, transitionToMap } from '../maps';
import { generateRandomForest } from '../maps/forest/generateForest';
import { WOOD_KINDS, woodKind } from '../maps/forest/kinds';
import {
  FOREST_SPAWN,
  hasWaystone,
  isForest,
  isGroveEdge,
  isWolfHollow,
  WAYSTONE_POSITION,
} from '../maps/forest/stretches';
import { MineGrid } from '../maps/mine/mineGrid';
import { TileType, type MapDefinition, type Position } from '../types';
import { getAvailableInteractions } from '../utils/interactions';
import { bramblesAt, tugAt, tugNearby } from '../utils/brambles';
import { applyForestProgress } from '../utils/forestProgress';
import { staminaManager } from '../utils/StaminaManager';
import { waystone } from '../utils/waystone';

const STRETCHES = Array.from({ length: 200 }, (_, i) => ({
  seed: 7919 * (i + 1),
  depth: (i % 12) + 1,
}));
const forests = STRETCHES.map(({ seed, depth }) => ({
  seed,
  depth,
  map: generateRandomForest(seed, depth),
}));
const stepsIn = (map: MapDefinition, from: Position = FOREST_SPAWN) =>
  new MineGrid(map.grid.map((row) => [...row])).distancesFrom(from);
const onwards = (map: MapDefinition) =>
  map.transitions.find(({ label }) => /Deeper|Strange Light/.test(label ?? ''))!;
/** As if every bramble had been cleared. */
const cleared = (map: MapDefinition): MapDefinition => ({
  ...map,
  grid: map.grid.map((row) => row.map((t) => (t === TileType.BRAMBLES ? TileType.GRASS : t))),
});

beforeAll(() => initializeMaps());
beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  gameState.setForestDepth(0);
});

describe('a stretch of forest', () => {
  it('has a way through without clearing any brambles, and it is a proper walk', () => {
    const wrong = forests.filter(({ map }) => {
      const { x, y } = onwards(map).fromPosition;
      return stepsIn(map)[y * map.width + x] < 25;
    });
    expect(wrong.map(({ seed, depth }) => ({ seed, depth }))).toEqual([]);
  });

  it('leaves nowhere cut off once the brambles are cleared', () => {
    const wrong = forests.filter(({ map }) => {
      const open = cleared(map);
      const steps = stepsIn(open);
      const grid = new MineGrid(open.grid);
      return open.grid.some((row, y) =>
        row.some(
          (tile, x) =>
            [TileType.GRASS, TileType.PATH].includes(tile) &&
            grid.isFree(x, y) &&
            steps[y * open.width + x] < 0
        )
      );
    });
    expect(wrong.map(({ seed, depth }) => ({ seed, depth }))).toEqual([]);
  });

  it('often hides something behind brambles', () => {
    const hidden = forests.filter(({ map }) => {
      const [now, after] = [stepsIn(map), stepsIn(cleared(map))];
      return after.some((step, i) => step >= 0 && now[i] < 0 && !isBramble(map, i));
    });
    expect(hidden.length).toBeGreaterThan(forests.length / 3);
  });
  const isBramble = (map: MapDefinition, i: number) =>
    map.grid[Math.floor(i / map.width)][i % map.width] === TileType.BRAMBLES;

  it('puts every animal where it can be walked to, away from the way in', () => {
    const wrong = forests.flatMap(({ seed, map }) => {
      const steps = stepsIn(map);
      return map
        .npcs!.filter(({ position: { x, y } }) => {
          const step = steps[Math.floor(y) * map.width + Math.floor(x)];
          return step < 8;
        })
        .map(({ name }) => `${seed}: ${name}`);
    });
    expect(wrong).toEqual([]);
  });

  it('lets you use every other door in it', () => {
    const wrong = forests.filter(({ map }) => {
      const steps = stepsIn(map);
      return map.transitions.some(({ fromPosition: at }) => {
        return !steps.some(
          (step, i) =>
            step >= 0 &&
            Math.abs((i % map.width) + 0.5 - at.x) < 1.5 &&
            Math.abs(Math.floor(i / map.width) + 0.5 - at.y) < 1.5
        );
      });
    });
    expect(wrong.map(({ seed, depth }) => ({ seed, depth }))).toEqual([]);
  });

  it('has its landmark: the wolf at 5, the grove at 10, a waystone at both', () => {
    for (const { depth, map } of forests) {
      const wolf = map.npcs!.some(({ id }) => id.startsWith('umbra_wolf'));
      if (isWolfHollow(depth)) expect(wolf).toBe(true);
      if (depth === 1) expect(wolf).toBe(false);
      expect(onwards(map).toMapId).toBe(isGroveEdge(depth) ? 'deep_forest' : 'RANDOM_FOREST');
      const { x, y } = WAYSTONE_POSITION;
      expect(map.grid[y][x] === TileType.WAYSTONE).toBe(hasWaystone(depth));
    }
    expect([5, 10, 15, 20].map(isWolfHollow)).toEqual([true, false, true, false]);
  });

  it('is never dark at first, and comes in every kind', () => {
    const seeds = Array.from({ length: 400 }, (_, i) => i * 7919);
    expect(seeds.every((seed) => woodKind(seed, 1).darkness === undefined)).toBe(true);
    expect(new Set(seeds.map((seed) => woodKind(seed, 6))).size).toBe(WOOD_KINDS.length);
  });

  it('still has the plants that recipes and quests need, every day', () => {
    const needed = [
      TileType.MUSTARD_FLOWER,
      TileType.FOREST_MUSHROOM,
      TileType.SHRINKING_VIOLET,
      TileType.HEATHER,
      TileType.FERN,
      TileType.DEAD_SPRUCE,
      TileType.SPRUCE_TREE_SMALL,
      TileType.BRAMBLES,
    ];
    const beside = (map: MapDefinition, steps: Int16Array, x: number, y: number) =>
      [-1, 0, 1].some((dy) =>
        [-1, 0, 1].some((dx) => steps[(y + dy) * map.width + Math.min(x + dx, map.width - 1)] >= 0)
      );
    const steps = new Map(forests.map(({ map }) => [map, stepsIn(map)]));
    const missing = needed.map((plant) => {
      const without = forests.filter(
        ({ map }) =>
          !map.grid.some((row, y) =>
            row.some((tile, x) => tile === plant && beside(map, steps.get(map)!, x, y))
          )
      );
      return `${TileType[plant]}: ${without.length > forests.length / 10}`;
    });
    expect(missing).toEqual(needed.map((plant) => `${TileType[plant]}: false`));
  });
});

/** A forest with an overgrown side path, and somewhere to stand in front of it. */
function overgrown() {
  for (const { map: original } of forests) {
    const map = { ...original, grid: original.grid.map((row) => [...row]) };
    const steps = stepsIn(map);
    const after = stepsIn(cleared(map));
    for (let i = 0; i < steps.length; i++) {
      const at = { x: i % map.width, y: Math.floor(i / map.width) };
      const behind = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const j = i + dx * 2 + dy * 2 * map.width;
        return steps[j] === -1 && after[j] >= 0 && !isBrambles(map, j);
      });
      const standing = [i - 1, i + 1, i - map.width, i + map.width].find((j) => steps[j] > 0);
      if (map.grid[at.y][at.x] === TileType.BRAMBLES && behind && standing !== undefined) {
        const player = {
          x: (standing % map.width) + 0.5,
          y: Math.floor(standing / map.width) + 0.5,
        };
        return { map, at, player };
      }
    }
  }
  throw new Error('no overgrown path in any of the forests');
}
const isBrambles = (map: MapDefinition, i: number) =>
  map.grid[Math.floor(i / map.width)]?.[i % map.width] === TileType.BRAMBLES;

describe('clearing brambles', () => {
  it('opens the path after a few tugs, and it is still open on coming back', () => {
    vi.spyOn(staminaManager, 'performActivity').mockReturnValue(true);
    const { map, player } = overgrown();
    const before = stepsIn(map).filter((step) => step >= 0).length;
    mapManager.registerMap(map);
    mapManager.loadMap(map.id);
    for (let i = 0; i < FOREST_TRAIL.BRAMBLE_TUGS; i++) {
      vi.spyOn(mapManager, 'getTransitionAt').mockReturnValue(null);
      expect(tugNearby(player, map.id)?.tugged).toBe(true);
    }
    const now = mapManager.getCurrentMap()!;
    expect(stepsIn(now).filter((step) => step >= 0).length).toBeGreaterThan(before + 3);

    const again = forests.find((forest) => forest.map.id === map.id)!;
    const rebuilt = applyForestProgress(generateRandomForest(again.seed, again.depth));
    expect(rebuilt.grid).toEqual(now.grid);
    vi.restoreAllMocks();
  });

  it('is only for the forest, and not for somebody too tired', () => {
    const { map, at, player } = overgrown();
    mapManager.registerMap(map);
    mapManager.loadMap(map.id);
    expect(bramblesAt({ x: at.x + 0.5, y: at.y + 0.2 }, map.id)).not.toBeNull();
    expect(bramblesAt({ x: at.x + 0.5, y: at.y + 0.2 }, 'village')).toBeNull();
    expect(tugNearby(player, 'village')).toBeNull();
    vi.spyOn(staminaManager, 'performActivity').mockReturnValue(false);
    expect(tugAt(at, map.id).tugged).toBe(false);
    vi.restoreAllMocks();
  });
});

describe('tapping something with plants drawn behind it', () => {
  const at = (position: Position, playerPosition: Position, currentMapId: string) =>
    getAvailableInteractions({
      position,
      playerPosition,
      currentMapId,
      currentTool: 'hand',
    } as Parameters<typeof getAvailableInteractions>[0]).map(({ type }) => type);

  it('uses the waystone, wherever on it you tap', () => {
    transitionToMap('RANDOM_FOREST', FOREST_SPAWN);
    const id = mapManager.getCurrentMapId()!;
    const { x, y } = WAYSTONE_POSITION;
    const beside = { x: x + 0.5, y: y + 1.6 };
    for (const up of [0.2, 1, 1.8])
      expect(at({ x: x + 0.5, y: y + 1 - up }, beside, id)).toEqual(['use_travel_stop']);
  });

  it('clears brambles, whichever part of the patch you tap', () => {
    const { map, at: bramble, player } = overgrown();
    mapManager.registerMap(map);
    mapManager.loadMap(map.id);
    const patch = [-1, 0, 1].flatMap((dy) =>
      [-1, 0, 1].map((dx) => ({ x: bramble.x + dx, y: bramble.y + dy }))
    );
    for (const { x, y } of patch.filter(({ x, y }) => map.grid[y]?.[x] === TileType.BRAMBLES)) {
      const types = at({ x: x + 0.5, y: y + 0.3 }, player, map.id);
      expect(types).toContain('clear_brambles');
      expect(types).not.toContain('forage');
    }
  });
});

describe('waystones', () => {
  it('take you to the same stretch as walking there', () => {
    let walked = '';
    for (let i = 0; i < 5; i++) walked = transitionToMap('RANDOM_FOREST', FOREST_SPAWN).map.id;
    gameState.setForestDepth(4);
    expect(transitionToMap('RANDOM_FOREST', FOREST_SPAWN).map.id).toBe(walked);
    expect(isForest(walked)).toBe(true);
    expect(waystone.arrive(gameState.getForestDepth())).toBe(true);
    expect(waystone.available()).toEqual([1, 5]);
  });

  it('are used from beside them, not from where you arrive', () => {
    transitionToMap('RANDOM_FOREST', FOREST_SPAWN);
    const id = mapManager.getCurrentMapId()!;
    const beside = { x: WAYSTONE_POSITION.x + 0.5, y: WAYSTONE_POSITION.y + 1.6 };
    expect(waystone.isInReach(beside, id)).toBe(true);
    expect(waystone.isInReach(FOREST_SPAWN, id)).toBe(false);
    expect(waystone.isInReach(beside, 'village')).toBe(false);
  });
});
