/**
 * The shape of the rock in a mine level.
 *
 * The maze is a grid, and drawn as a grid it looks like building blocks. This
 * traces each mass of rock as one outline, rounds its corners and roughens its
 * edges. Only the look changes: collision still uses the tiles, so an edge may
 * never wander further than MAX_WANDER from the tile it belongs to.
 */
import type { Position } from '../types';

/** One mass of rock, and the tunnels that run through the middle of it. In tiles. */
export interface RockShape {
  outline: Position[];
  holes: Position[][];
}

/** Furthest an edge is drawn from where the tiles put it (corners aside). */
export const MAX_WANDER = 0.16;
/** Points along each tile of edge: enough for a rough line, few enough for a phone. */
export const POINTS_PER_TILE = 4;
/** Passes of averaging each point with its neighbours. More is rounder. */
const ROUNDING_PASSES = 4;
/** Sizes of the bumps, in tiles, and how much each size counts. They add up to 1. */
const BUMPS = [
  { size: 1.7, share: 0.65 },
  { size: 0.6, share: 0.35 },
] as const;

/** Repeatable value in -1..1 for a whole-number point. Two players see the same rock. */
export function rockHash(x: number, y: number, salt: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

/** Smoothly varying value in -1..1. */
function noise(x: number, y: number, salt: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const u = ease(x - x0);
  const v = ease(y - y0);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(
    mix(rockHash(x0, y0, salt), rockHash(x0 + 1, y0, salt), u),
    mix(rockHash(x0, y0 + 1, salt), rockHash(x0 + 1, y0 + 1, salt), u),
    v
  );
}

/** Follow every edge between rock and tunnel, rock always on the right. */
function traceLoops(isRock: (x: number, y: number) => boolean, width: number, height: number) {
  const edges = new Map<string, Array<{ from: Position; to: Position }>>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const key = `${ax},${ay}`;
    const list = edges.get(key) ?? [];
    list.push({ from: { x: ax, y: ay }, to: { x: bx, y: by } });
    edges.set(key, list);
  };
  for (let y = -1; y <= height; y++) {
    for (let x = -1; x <= width; x++) {
      if (!isRock(x, y)) continue;
      if (!isRock(x, y - 1)) add(x, y, x + 1, y);
      if (!isRock(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!isRock(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!isRock(x - 1, y)) add(x, y + 1, x, y);
    }
  }

  const loops: Position[][] = [];
  for (const start of edges.values()) {
    while (start.length > 0) {
      const loop: Position[] = [];
      let edge = start.pop()!;
      for (;;) {
        loop.push(edge.from);
        const next = edges.get(`${edge.to.x},${edge.to.y}`)!;
        if (next.length === 0) break;
        // Where two rocks touch at a corner, turn right to stay on this one.
        const dx = edge.to.x - edge.from.x;
        const dy = edge.to.y - edge.from.y;
        const right = next.findIndex((e) => e.to.x - e.from.x === -dy && e.to.y - e.from.y === dx);
        edge = next.splice(Math.max(right, 0), 1)[0];
      }
      loops.push(loop);
    }
  }
  return loops;
}

/** Positive for a mass of rock, negative for a tunnel through one. */
export function signedArea(loop: Position[]): number {
  let sum = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

function contains(loop: Position[], { x, y }: Position): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i];
    const b = loop[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function roughen(loop: Position[]): Position[] {
  let points = loop.flatMap((a, i) => {
    const b = loop[(i + 1) % loop.length];
    return Array.from({ length: POINTS_PER_TILE }, (_, step) => {
      const t = step / POINTS_PER_TILE;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    });
  });
  for (let pass = 0; pass < ROUNDING_PASSES; pass++) {
    points = points.map((p, i) => {
      const before = points[(i + points.length - 1) % points.length];
      const after = points[(i + 1) % points.length];
      return { x: (before.x + 2 * p.x + after.x) / 4, y: (before.y + 2 * p.y + after.y) / 4 };
    });
  }
  // Each axis gets its share of the limit, so together they stay within it.
  const reach = MAX_WANDER / Math.SQRT2;
  const wander = ({ x, y }: Position, salt: number) =>
    BUMPS.reduce((sum, b, i) => sum + noise(x / b.size, y / b.size, salt + i) * b.share, 0) * reach;
  return points.map((p) => ({ x: p.x + wander(p, 1), y: p.y + wander(p, 11) }));
}

/**
 * Every mass of rock on a map. Beyond the edge of the map counts as rock, so
 * the outside wall has no visible back to it.
 */
export function traceRock(
  isRockTile: (x: number, y: number) => boolean,
  width: number,
  height: number
): RockShape[] {
  const isRock = (x: number, y: number) => {
    if (x < -1 || y < -1 || x > width || y > height) return false;
    return x < 0 || y < 0 || x >= width || y >= height || isRockTile(x, y);
  };
  const loops = traceLoops(isRock, width, height).map((loop) => ({ loop, area: signedArea(loop) }));
  // Smallest first, so a tunnel is given to the rock directly around it.
  const rocks = loops
    .filter(({ area }) => area > 0)
    .sort((a, b) => a.area - b.area)
    .map(({ loop }) => ({ loop, holes: [] as Position[][] }));
  for (const { loop, area } of loops) {
    if (area > 0) continue;
    // Just off the first edge, on the rock's side of it.
    const [a, b] = loop;
    const inRock = {
      x: (a.x + b.x) / 2 - (b.y - a.y) / 2,
      y: (a.y + b.y) / 2 + (b.x - a.x) / 2,
    };
    rocks.find((rock) => contains(rock.loop, inRock))?.holes.push(loop);
  }
  return rocks.map(({ loop, holes }) => ({ outline: roughen(loop), holes: holes.map(roughen) }));
}
