/**
 * The maps that are made on arrival. Each kind has its own folder; this is the
 * one place to import their generators from.
 */
import type { MapDefinition, Position } from '../types';
import { createMagicShop } from './definitions/magicShop';

export { generateRandomForest } from './forest/generateForest';
export { generateRandomCave } from './mine/generateMine';
export { generateLavaMap } from './lava/generateLava';

/** The rare "To Shop" door leads here — a background-image room, see maps/definitions/magicShop.ts. */
export function generateRandomShop(
  seed: number = Date.now(),
  returnToMapId?: string,
  returnToPosition?: Position
): MapDefinition {
  return createMagicShop(seed, returnToMapId, returnToPosition);
}
