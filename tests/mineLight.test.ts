/** @vitest-environment node */
/** Some mine levels are dark, but nobody should be lost in one. */
import { describe, expect, it } from 'vitest';
import { generateRandomCave } from '../maps/mine/generateMine';
import { mineLight } from '../maps/mine/light';
import { TileType } from '../types';

const SEEDS = Array.from({ length: 40 }, (_, i) => 7919 * (i + 1));
const DARK = 0.6;

describe('light in the mines', () => {
  it('is bright on some levels and dark on others, but never dark on the first two', () => {
    const of = (depth: number) => SEEDS.map((seed) => mineLight(seed, depth).darkness);
    expect(new Set(of(7)).size).toBe(3);
    expect(Math.max(...of(7))).toBeGreaterThan(DARK);
    expect(Math.max(...of(7))).toBeLessThan(0.9);
    expect(Math.max(...of(1), ...of(2))).toBeLessThan(DARK);
  });

  it('is the same for everybody in the level, and always lights the way down', () => {
    const dark = SEEDS.filter((seed) => mineLight(seed, 4).darkness > DARK).slice(0, 8);
    expect(dark.length).toBeGreaterThan(0);
    for (const seed of dark) {
      const map = generateRandomCave(seed, 4);
      expect(generateRandomCave(seed, 4).darkness).toBe(map.darkness);
      const down = map.transitions.find((t) => t.toMapId === 'RANDOM_CAVE')!.fromPosition;
      const near = map.grid.some((row, y) =>
        row.some(
          (tile, x) => tile === TileType.WALL_TORCH && Math.hypot(x - down.x, y - down.y) < 4
        )
      );
      expect(near).toBe(true);
    }
  });
});
