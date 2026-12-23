/**
 * The rough outline drawn round mine rock. Collision still uses the tiles, so
 * an outline that strays leaves a player stopped by nothing, or inside a wall.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import { generateRandomCave } from '../maps/procedural';
import { TileType, type Position } from '../types';
import { MAX_WANDER, signedArea, traceRock } from '../utils/mineWallOutline';

const trace = (rows: string[]) =>
  traceRock((x, y) => rows[y][x] === '#', rows[0].length, rows.length);

describe('mine rock outline', () => {
  it('separates rock standing in a tunnel from the rock around it', () => {
    const shapes = trace(['.......', '.##.#..', '.##....', '.......']);
    expect(shapes).toHaveLength(3);
    const surround = shapes.find((shape) => shape.holes.length > 0)!;
    expect(surround.holes).toHaveLength(1);
    expect(signedArea(surround.outline)).toBeGreaterThan(0);
    expect(signedArea(surround.holes[0])).toBeLessThan(0);
  });

  it('is the same every time, for every player', () => {
    const rows = ['.....', '.###.', '.....'];
    expect(trace(rows)).toEqual(trace(rows));
  });

  it('stays close to the tiles that stop the player, on real levels', () => {
    // Rounding a corner moves it a little further than the roughness alone.
    const limit = MAX_WANDER + 0.3;
    for (const depth of [1, 3, 5]) {
      const cave = generateRandomCave(42, depth);
      const isRock = (x: number, y: number) =>
        cave.grid[y]?.[x] === undefined ||
        [TileType.MINE_WALL, TileType.CRACKED_WALL].includes(cave.grid[y][x]);
      const nearBoth = ({ x, y }: Position) => {
        const around = [-limit, 0, limit].flatMap((dx) =>
          [-limit, 0, limit].map((dy) => isRock(Math.floor(x + dx), Math.floor(y + dy)))
        );
        return around.includes(true) && around.includes(false);
      };
      const onMap = ({ x, y }: Position) => x > 0 && y > 0 && x < cave.width && y < cave.height;
      const points = traceRock(isRock, cave.width, cave.height)
        .flatMap(({ outline, holes }) => [outline, ...holes].flat())
        .filter(onMap);
      expect(points.length).toBeGreaterThan(500);
      expect(points.filter((p) => !nearBoth(p))).toEqual([]);
    }
  });
});
