import {
  generateRandomForest,
  generateRandomCave,
  generateRandomShop,
  generateLavaMap,
} from '../../maps/procedural';
import type { MapDefinition } from '../../types';

// Fixed seeds so any procedural failure is reproducible from the test output.
export const FIXED_SEED = 20260721;

/**
 * Boot registers designed maps only. Exercise each generator separately with
 * a reproducible seed, without adding the generated maps to the registry.
 */
export function generateFixedSeedMaps(): MapDefinition[] {
  return [
    generateRandomForest(FIXED_SEED),
    generateRandomCave(FIXED_SEED),
    generateRandomShop(FIXED_SEED),
    generateLavaMap(FIXED_SEED),
  ];
}
