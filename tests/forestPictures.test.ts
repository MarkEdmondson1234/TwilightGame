/** @vitest-environment node */
/**
 * Pictures in the forest lying over each other. Plants set against the thicket were
 * half buried in it or drawn across it, and a tree could stand in front of the
 * magic shop's door, which nobody could then see.
 */
import { describe, expect, it } from 'vitest';
import { SHOP_FROM, shopChance } from '../maps/forest/clearings';
import { generateRandomForest } from '../maps/forest/generateForest';
import { tilesUnder, touchesThicket } from '../maps/forest/pictures';
import { TileType, type MapDefinition } from '../types';
import { inThicket } from '../utils/pixi/Thicket';

const forests = Array.from({ length: 300 }, (_, i) => {
  const [seed, depth] = [7919 * (i + 1), (i % 20) + 1];
  return { seed, depth, map: generateRandomForest(seed, depth) };
});
const places = (map: MapDefinition, tiles: TileType[]) =>
  map.grid.flatMap((row, y) =>
    row.flatMap((tile, x) => (tiles.includes(tile) ? [{ tile, x, y }] : []))
  );

const BUSHES = [TileType.HAZEL_BUSH, TileType.BUSH];
const TALL = [
  ...BUSHES,
  TileType.TREE,
  TileType.TREE_BIG,
  TileType.OAK_TREE,
  TileType.SPRUCE_TREE,
  TileType.SPRUCE_TREE_SMALL,
  TileType.SAKURA_TREE,
  TileType.WILLOW_TREE,
];

describe('pictures in the forest', () => {
  it('keeps bushes and ferns off the thicket', () => {
    const wrong = forests.flatMap(({ seed, map }) =>
      places(map, [...BUSHES, TileType.FERN])
        .filter(({ tile, x, y }) => touchesThicket((tx, ty) => inThicket(map, tx, ty), tile, x, y))
        .map(({ tile, x, y }) => `${seed}: ${TileType[tile]} at ${x},${y}`)
    );
    expect(wrong).toEqual([]);
  });

  it('never stands a tree or bush in front of a door', () => {
    const wrong = forests.flatMap(({ seed, map }) => {
      const doors = new Set(map.transitions.map(({ fromPosition: at }) => `${at.x},${at.y}`));
      return places(map, TALL)
        .filter(({ tile, x, y }) =>
          tilesUnder(tile, x, y).some((at) => doors.has(`${at.x},${at.y}`))
        )
        .map(({ tile, x, y }) => `${seed}: ${TileType[tile]} at ${x},${y}`);
    });
    expect(wrong).toEqual([]);
  });

  it('still has bushes to gather from', () => {
    const bare = forests.filter(
      ({ map }) => places(map, [...BUSHES, TileType.BLUEBERRY_BUSH]).length < 3
    );
    expect(bare.map(({ seed }) => seed)).toEqual([]);
  });

  it('hides the magic shop deep in the forest', () => {
    const hasShop = (map: MapDefinition) =>
      map.transitions.some(({ toMapId }) => toMapId === 'RANDOM_SHOP');
    expect(forests.filter(({ depth, map }) => depth < SHOP_FROM && hasShop(map))).toEqual([]);
    expect(forests.some(({ map }) => hasShop(map))).toBe(true);
    for (let depth = 1; depth < 40; depth++) {
      expect(shopChance(depth) > 0).toBe(depth >= SHOP_FROM);
      expect(shopChance(depth)).toBeLessThanOrEqual(0.1);
    }
  });
});
