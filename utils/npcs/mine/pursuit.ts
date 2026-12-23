/**
 * How a hostile creature chases: only what it can see, and round corners
 * rather than into them.
 */
import type { Position } from '../../../types';

/** Finer than half a wall, so no wall is stepped over. */
const SIGHT_STEP = 0.25;

/** Whether nothing solid lies between two points. */
export function canSee(
  from: Position,
  to: Position,
  isWall: (x: number, y: number) => boolean
): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SIGHT_STEP);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWall(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)) return false;
  }
  return true;
}

/** Move up to `distance` towards `to`, sliding along whatever is in the way. */
export function stepTowards(
  from: Position,
  to: Position,
  distance: number,
  isBlocked: (position: Position) => boolean
): Position | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const straight = { x: from.x + (dx / length) * distance, y: from.y + (dy / length) * distance };
  if (!isBlocked(straight)) return straight;
  const alongX = { x: from.x + Math.sign(dx) * Math.min(distance, Math.abs(dx)), y: from.y };
  const alongY = { x: from.x, y: from.y + Math.sign(dy) * Math.min(distance, Math.abs(dy)) };
  const slides = Math.abs(dx) > Math.abs(dy) ? [alongX, alongY] : [alongY, alongX];
  return (
    slides.find((next) => (next.x !== from.x || next.y !== from.y) && !isBlocked(next)) ?? null
  );
}
