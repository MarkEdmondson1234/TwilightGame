/**
 * The outdoor areas join up, both ways, and you can really walk it.
 *
 * Ways between areas used to be written separately at each end. They drifted: the
 * village's south gate led to the south end of the farm, the ruins put you back at
 * the wrong end of the village, and two ways were marked "(Debug)".
 */
/** @vitest-environment node */
import { beforeAll, describe, expect, it } from 'vitest';
import { initializeMaps } from '../maps';
import { mapManager } from '../maps/MapManager';
import { MineGrid } from '../maps/mine/mineGrid';
import { generateRandomForest } from '../maps/procedural';
import {
  FOREST,
  FOREST_EDGE_OF_VILLAGE,
  gateEndsOn,
  gatesOf,
  WORLD_GATES,
} from '../maps/worldGates';
import type { MapDefinition, Position } from '../types';

/** Twenty-five forests a run (each takes ~60 ms); set FOREST_SEED to look at others. */
const FIRST_SEED = Number(process.env.FOREST_SEED ?? 1);
const REACH = 1.5; // MapManager.getTransitionAt
const tileOf = ({ x, y }: Position) => ({ x: Math.floor(x), y: Math.floor(y) });
const inReach = (a: Position, b: Position) =>
  Math.abs(a.x - b.x) < REACH && Math.abs(a.y - b.y) < REACH;
const isFreeSpot = (map: MapDefinition, at: Position) =>
  (
    mapManager as unknown as { isPositionValidForMap(m: MapDefinition, p: Position): boolean }
  ).isPositionValidForMap(map, at);

beforeAll(() => initializeMaps());

/** Everything wrong with the gates of one map. */
function problemsOf(map: MapDefinition, name: string): string[] {
  const problems: string[] = [];
  const ends = gateEndsOn(name);
  const ground = new MineGrid(map.grid.map((row) => [...row]));
  const start = tileOf(ends[0]!.arrive);
  const distances = ground.distancesFrom(start);
  for (const end of ends) {
    const where = `${map.id} "${end.sign}"`;
    if (!isFreeSpot(map, end.arrive)) problems.push(`${where}: you arrive inside something solid`);
    const first = map.transitions.find((way) => inReach(end.arrive, way.fromPosition));
    if (first && first.label !== end.sign) {
      problems.push(`${where}: standing there offers "${first.label}" instead`);
    }
    const usable = [...distances.entries()].some(([index, steps]) => {
      const width = map.grid[0]!.length;
      const at = { x: (index % width) + 0.5, y: Math.floor(index / width) + 0.5 };
      return (
        steps >= 0 &&
        map.transitions.find((way) => inReach(at, way.fromPosition))?.label === end.sign
      );
    });
    if (!usable) problems.push(`${where}: nowhere to stand to use it`);
    const { x, y } = tileOf(end.arrive);
    if (distances[y * map.grid[0]!.length + x]! < 0) {
      problems.push(`${where}: cannot be walked to from "${ends[0]!.sign}"`);
    }
  }
  return problems;
}

describe('ways between the outdoor areas', () => {
  it('can all be used from both ends, and walked to from each other', () => {
    const names = new Set(WORLD_GATES.flat().map((end) => end.map));
    names.delete(FOREST);
    expect([...names].flatMap((name) => problemsOf(mapManager.getMap(name)!, name))).toEqual([]);
  });

  it('are open through the forest whatever grows there', () => {
    const problems: string[] = [];
    for (let seed = FIRST_SEED; seed < FIRST_SEED + 25; seed++) {
      problems.push(...problemsOf(generateRandomForest(seed * 7919, 1), FOREST));
    }
    expect(problems).toEqual([]);
  }, 30_000);

  it('lead out of the deeper forest only by the way back', () => {
    const labels = generateRandomForest(7919, 2).transitions.map((way) => way.label);
    expect(labels).toContain('Back to Village');
    expect(labels).not.toContain('To Farm');
  });

  it('go all the way round without passing through the village', () => {
    const round = ['seaSide', 'ruins', FOREST, 'farm_area', 'magical_lake', 'seaSide'];
    for (let i = 1; i < round.length; i++) {
      const [from, to] = [round[i - 1]!, round[i]!];
      expect(
        gatesOf(from).map((way) => way.toMapId),
        `${from} → ${to}`
      ).toContain(to);
      expect(
        gatesOf(to).map((way) => way.toMapId),
        `${to} → ${from}`
      ).toContain(from);
    }
  });

  it('lets you out of the hidden places at a free spot by the forest', () => {
    expect(isFreeSpot(mapManager.getMap('village')!, FOREST_EDGE_OF_VILLAGE)).toBe(true);
    expect(
      gatesOf('village').find((way) => way.toMapId === FOREST)!.fromPosition.x
    ).toBeGreaterThan(25);
  });
});
