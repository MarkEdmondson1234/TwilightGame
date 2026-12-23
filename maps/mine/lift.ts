/** Which mine levels the lift stops at, and where it stands on them. */
import type { Position } from '../../types';

/** A stop every this many levels, as well as one at the top. */
export const LEVELS_PER_STOP = 5;
/** Against the back wall of the cavern you arrive in, clear of the way in and of Nigel. */
export const LIFT_POSITION: Position = { x: 2, y: 9 };

export const isLiftLevel = (depth: number): boolean => depth <= 1 || depth % LEVELS_PER_STOP === 0;

/** Every stop a player who has been this deep can use, from the top down. */
export function liftStops(deepest: number): number[] {
  const stops = [1];
  for (let depth = LEVELS_PER_STOP; depth <= deepest; depth += LEVELS_PER_STOP) stops.push(depth);
  return stops;
}

/** The first stop still to be reached. */
export const nextLiftStop = (deepest: number): number =>
  (Math.floor(deepest / LEVELS_PER_STOP) + 1) * LEVELS_PER_STOP;
