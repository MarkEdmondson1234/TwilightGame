/**
 * Trails through the first stretch of the forest, so its other gates can be
 * reached whatever grew there that day.
 *
 * A trail takes the easiest way: over open ground where it can, through plants
 * where it must (those it clears), never through a lake. Nothing here is random,
 * so all players get the same trail (tests/proceduralDeterminism.test.ts).
 */
import { TileType, type Position } from '../types';
import { MineGrid, solidBoxOf } from './mine/mineGrid';

const CLEARING_COST = 6;
/** A stream is walked round if at all possible; one lying right across a gate goes. */
const STREAM_COST = 100;
const LAKES = new Set([TileType.SMALL_LAKE, TileType.MAGICAL_LAKE]);
/** Ground a trail may be drawn on. Flowers and mushrooms beside the way are left growing. */
const BARE = new Set([TileType.GRASS, TileType.TUFT, TileType.MEADOW_GRASS, TileType.FERN]);

/** Tiles whose solid part stops a body standing in the middle of (x, y). */
type Blockers = Map<number, Position[]>;

function findBlockers(tiles: TileType[][]): Blockers {
  const width = tiles[0].length;
  const blockers: Blockers = new Map();
  tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      const box = solidBoxOf(tile, x, y);
      if (!box) return;
      const block = (key: number) => {
        const there = blockers.get(key) ?? [];
        if (!there.some((at) => at.x === x && at.y === y)) blockers.set(key, [...there, { x, y }]);
      };
      // Its own tile too, even if its solid part is drawn beside it: arriving
      // there counts as arriving inside it (MapManager.isPositionValidForMap).
      block(y * width + x);
      for (let by = Math.floor(box.top); by < Math.ceil(box.bottom); by++) {
        for (let bx = Math.floor(box.left); bx < Math.ceil(box.right); bx++) {
          block(by * width + bx);
        }
      }
    })
  );
  return blockers;
}

/** Clear and draw a trail between two tiles. False if lakes leave no way at all. */
export function drawTrail(
  tiles: TileType[][],
  from: Position,
  to: Position,
  keep: Position[]
): boolean {
  const height = tiles.length;
  const width = tiles[0].length;
  const index = ({ x, y }: Position) => y * width + x;
  const blockers = findBlockers(tiles);
  const kept = new Set(keep.map(index));

  const costOf = (x: number, y: number): number => {
    if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1) return Infinity;
    const inTheWay = blockers.get(y * width + x) ?? [];
    if (inTheWay.some((at) => LAKES.has(tiles[at.y][at.x]) || kept.has(index(at)))) return Infinity;
    if (inTheWay.some((at) => tiles[at.y][at.x] === TileType.STREAM)) return STREAM_COST;
    return inTheWay.length > 0 ? CLEARING_COST : 1;
  };

  // Dijkstra. The forest is 1,200 tiles and this runs once per visit.
  const cost = new Float64Array(width * height).fill(Infinity);
  const cameFrom = new Int32Array(width * height).fill(-1);
  const open = new Set([index(from)]);
  cost[index(from)] = 0;
  while (open.size > 0) {
    let here = -1;
    for (const candidate of open) if (here < 0 || cost[candidate] < cost[here]) here = candidate;
    open.delete(here);
    if (here === index(to)) break;
    const x = here % width;
    const y = (here - x) / width;
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const next = (y + dy) * width + x + dx;
      const total = cost[here] + costOf(x + dx, y + dy);
      if (total < (cost[next] ?? 0)) {
        cost[next] = total;
        cameFrom[next] = here;
        open.add(next);
      }
    }
  }
  if (cost[index(to)] === Infinity) return false;

  const grid = new MineGrid(tiles);
  for (let here = index(to); here !== -1; here = cameFrom[here]) {
    const x = here % width;
    const y = (here - x) / width;
    for (const at of blockers.get(here) ?? []) grid.put(at.x, at.y, TileType.GRASS);
    if (BARE.has(tiles[y][x])) grid.put(x, y, TileType.PATH);
  }
  return true;
}
