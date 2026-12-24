/**
 * What each stretch of the forest is for: its size, its waystones, and the two
 * landmarks to journey towards. The Umbra Wolf's hollow and the way to the
 * Sacred Grove take turns, one every fifth stretch.
 */
import type { Position } from '../../types';

/** A waystone every this many stretches, as well as one by the village. */
export const STRETCHES_PER_WAYSTONE = 5;

/** Where you arrive, whatever the depth: skiing, the village and the grove all link here. */
export const FOREST_SPAWN: Position = { x: 3, y: 15 };
/** In the middle of the clearing you arrive in. */
export const WAYSTONE_POSITION: Position = { x: 8, y: 17 };

export const hasWaystone = (depth: number): boolean =>
  depth <= 1 || depth % STRETCHES_PER_WAYSTONE === 0;

export const isGroveEdge = (depth: number): boolean =>
  depth > 0 && depth % (STRETCHES_PER_WAYSTONE * 2) === 0;

export const isWolfHollow = (depth: number): boolean =>
  depth > 1 && hasWaystone(depth) && !isGroveEdge(depth);

/** Size in cells of the maze. Stops growing so a phone never has to draw a huge forest. */
export function forestSize(depth: number): { cols: number; rows: number; clearings: number } {
  if (depth <= 2) return { cols: 6, rows: 5, clearings: 2 };
  if (depth <= 5) return { cols: 7, rows: 5, clearings: 3 };
  return { cols: 8, rows: 6, clearings: 4 };
}

/** Share of the way onwards that is marked with stepping stones: plain at first, faint further in. */
export function trailMarking(depth: number): number {
  if (depth <= 1) return 0.75;
  return depth <= 4 ? 0.5 : 0.25;
}

export const isForest = (mapId: string | null | undefined): mapId is string =>
  !!mapId && /^forest_\d+$/.test(mapId);
