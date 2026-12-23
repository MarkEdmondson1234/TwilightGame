/** @vitest-environment node */
/**
 * The mines are mazes built from a seed, so nobody ever looks at most of them
 * before a player is standing in one. What goes wrong is somebody being stuck:
 * a level with no way down, an ore vein nobody can get to, or the goblin inside
 * a pillar (it was, in about one cave in six), which leaves no fight to win and
 * no way into the lava levels.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MINING, TILE_LEGEND } from '../constants';
import { ITEMS } from '../data/items';
import { MINE_ROCKS, PICKAXES } from '../data/mining';
import { gameState } from '../GameState';
import { generateRandomCave } from '../maps/procedural';
import { MINE_SPAWN } from '../maps/mine/generateMine';
import { ORE_LEVELS } from '../maps/mine/themes';
import { MineGrid, solidBoxOf } from '../maps/mine/mineGrid';
import {
  getCombatantByGameId,
  getCombatantByNPCName,
} from '../minigames/combat-encounter/antagonists';
import { USABLE_ITEMS } from '../minigames/combat-encounter/usableItems';
import { getMiniGame } from '../minigames/registry';
import { TileType, type MapDefinition } from '../types';
import { CREATURES } from '../utils/npcs/mine/creatures';
import { canSee, stepTowards } from '../utils/npcs/mine/pursuit';
import { PICKAXE_UPGRADES } from '../utils/npcs/mine/nigelPickaxes';

const DEPTHS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 31];
const SEEDS = Array.from({ length: 25 }, (_, i) => (i + 1) * 7919);

/** Built once: every test below only reads them. */
const CAVES = DEPTHS.flatMap((depth) =>
  SEEDS.map((seed) => ({
    cave: generateRandomCave(seed, depth),
    label: `seed ${seed}, depth ${depth}`,
  }))
);

function everyCave(check: (cave: MapDefinition, label: string, problems: string[]) => void) {
  const problems: string[] = [];
  for (const { cave, label } of CAVES) check(cave, label, problems);
  expect(problems).toEqual([]);
}

/** Whether somebody who can reach `steps` tiles can get their pickaxe to a rock. */
function reachable(cave: MapDefinition, steps: Int16Array, x: number, y: number) {
  const box = solidBoxOf(cave.grid[y][x], x, y)!;
  const from = (edge: number) => Math.max(0, Math.floor(edge - MINING.REACH));
  const to = (edge: number, size: number) => Math.min(size - 1, Math.ceil(edge + MINING.REACH));
  for (let ty = from(box.top); ty <= to(box.bottom, cave.height); ty++) {
    for (let tx = from(box.left); tx <= to(box.right, cave.width); tx++) {
      if (steps[ty * cave.width + tx] < 0) continue;
      const dx = Math.max(box.left - tx - 0.5, 0, tx + 0.5 - box.right);
      const dy = Math.max(box.top - ty - 0.5, 0, ty + 0.5 - box.bottom);
      if (Math.hypot(dx, dy) <= MINING.REACH) return true;
    }
  }
  return false;
}

afterEach(() => vi.restoreAllMocks());

describe('mine levels', () => {
  it('can be walked from the way in to every way out without a pickaxe', () => {
    everyCave((cave, label, problems) => {
      const steps = new MineGrid(cave.grid).distancesFrom(MINE_SPAWN);
      for (const { fromPosition: at, label: name } of cave.transitions) {
        const near = steps.some(
          (distance, i) =>
            distance >= 0 &&
            Math.hypot((i % cave.width) - at.x, Math.floor(i / cave.width) - at.y) <= 1.5
        );
        if (!near) problems.push(`${label}: cannot reach "${name}"`);
      }
    });
  });

  it('are mazes: the way down is a long way round, not across an open floor', () => {
    everyCave((cave, label, problems) => {
      const steps = new MineGrid(cave.grid).distancesFrom(MINE_SPAWN);
      const down = cave.transitions.find((t) => t.toMapId === 'RANDOM_CAVE')!.fromPosition;
      const walk = steps[Math.floor(down.y + 2) * cave.width + Math.floor(down.x)];
      if (walk < 20) problems.push(`${label}: only ${walk} steps to the way down`);
    });
  });

  it('put every creature, and Nigel, on ground that can be walked to', () => {
    everyCave((cave, label, problems) => {
      const steps = new MineGrid(cave.grid).distancesFrom(MINE_SPAWN);
      for (const npc of cave.npcs ?? []) {
        const at = steps[Math.floor(npc.position.y) * cave.width + Math.floor(npc.position.x)];
        if (!(at >= 0)) problems.push(`${label}: ${npc.name} is walled in`);
        if (npc.hostileConfig && at < 8) problems.push(`${label}: ${npc.name} is at the entrance`);
      }
    });
  });

  it('put a goblin on every fifth level and nowhere else', () => {
    everyCave((cave, label, problems) => {
      const goblins = cave.npcs!.filter((npc) => npc.name === 'Goblin').length;
      const expected = Number(label.split('depth ')[1]) % 5 === 0 ? 1 : 0;
      if (goblins !== expected) problems.push(`${label}: ${goblins} goblins`);
    });
  });

  it('have plenty to mine, all of it in reach once cracked walls are down', () => {
    everyCave((cave, label, problems) => {
      const opened = cave.grid.map((row) =>
        row.map((tile) => (tile === TileType.CRACKED_WALL ? TileType.MINE_FLOOR : tile))
      );
      const steps = new MineGrid(opened).distancesFrom(MINE_SPAWN);
      let rocks = 0;
      cave.grid.forEach((row, y) =>
        row.forEach((tile, x) => {
          if (!MINE_ROCKS.has(tile)) return;
          rocks++;
          if (!reachable(cave, steps, x, y)) problems.push(`${label}: ${x},${y} out of reach`);
        })
      );
      if (rocks < 15) problems.push(`${label}: only ${rocks} things to mine`);
    });
  });

  it('hold each ore from its own level down, with some in every cave there', () => {
    const count = (depth: number, ore: TileType) =>
      SEEDS.map(
        (seed) =>
          generateRandomCave(seed, depth)
            .grid.flat()
            .filter((tile) => tile === ore).length
      );
    expect(Math.min(...count(ORE_LEVELS.copper, TileType.ORE_COPPER))).toBeGreaterThan(0);
    expect(Math.min(...count(ORE_LEVELS.iron, TileType.ORE_IRON))).toBeGreaterThan(0);
    // Cracked walls reach three levels further, and no more than that.
    expect(Math.max(...count(ORE_LEVELS.iron - 4, TileType.ORE_IRON))).toBe(0);
    expect(Math.max(...count(ORE_LEVELS.gold - 4, TileType.ORE_GOLD))).toBe(0);
  });

  it('opens the lava passage on reachable ground that closes nothing off', () => {
    const problems: string[] = [];
    for (const seed of SEEDS) {
      const cave = generateRandomCave(seed, 5);
      const goblin = cave.npcs!.find((npc) => npc.name === 'Goblin')!;
      const grid = new MineGrid(cave.grid);
      const spot = grid.roomForPassage(goblin.position, MINE_SPAWN, goblin.position);
      if (!spot) {
        problems.push(`seed ${seed}: nowhere to open it`);
        continue;
      }
      if (Math.hypot(spot.x - goblin.position.x, spot.y - goblin.position.y) > 4)
        problems.push(`seed ${seed}: opens far from the goblin`);
      // Coming back later rebuilds the cave with the passage already in it.
      const saved = vi.spyOn(gameState, 'getLavaEntrance').mockReturnValue(spot);
      const again = generateRandomCave(seed, 5);
      saved.mockRestore();
      if (again.grid[spot.y][spot.x] !== TileType.MINE_ENTRANCE)
        problems.push(`seed ${seed}: the passage has gone`);
      if (again.npcs!.some((npc) => npc.name === 'Goblin'))
        problems.push(`seed ${seed}: the beaten goblin is back`);
    }
    expect(problems).toEqual([]);
  });
});

describe('mining data', () => {
  it('drops and upgrades use items that exist, and pickaxes are tools', () => {
    const ids = [
      ...[...MINE_ROCKS.values()].flatMap((rock) => rock.drops.map((drop) => drop.itemId)),
      ...PICKAXE_UPGRADES.flatMap((u) => [u.from, u.to, ...u.materials.map((m) => m.itemId)]),
      ...Object.values(CREATURES).flatMap(
        ({ name }) => getCombatantByNPCName(name)?.itemRewards?.map((r) => r.itemId) ?? []
      ),
      ...PICKAXES.map((p) => p.itemId),
    ];
    expect(ids.filter((id) => !ITEMS[id])).toEqual([]);
  });

  it('fights offer items that exist (two potions once had the wrong ids and never appeared)', () => {
    expect(USABLE_ITEMS.map((item) => item.id).filter((id) => !ITEMS[id])).toEqual([]);
  });

  it('every mineable tile is solid, or there would be nothing to reach', () => {
    const soft = [...MINE_ROCKS.keys()].filter((tile) => !solidBoxOf(tile, 0, 0));
    expect(soft.map((tile) => TILE_LEGEND[tile].name)).toEqual([]);
  });

  it('every creature has a fight to start', () => {
    for (const [kind, { name }] of Object.entries(CREATURES)) {
      const id = `combat-encounter-${kind}`;
      expect(getCombatantByNPCName(name), name).toBeDefined();
      expect(getCombatantByGameId(id), id).toBeDefined();
      expect(getMiniGame(id), `${id} in minigames/registry.ts`).toBeDefined();
    }
  });
});

describe('how creatures chase', () => {
  const wall = (x: number) => Math.floor(x) === 3;
  it('cannot see through a wall', () => {
    expect(canSee({ x: 1, y: 1 }, { x: 5, y: 1 }, wall)).toBe(false);
    expect(canSee({ x: 1, y: 1 }, { x: 2.5, y: 4 }, wall)).toBe(true);
  });
  it('slides along a wall instead of sticking to it', () => {
    const next = stepTowards({ x: 2, y: 1 }, { x: 5, y: 3 }, 0.5, (at) => at.x > 2);
    expect(next).toEqual({ x: 2, y: 1.5 });
  });
});
