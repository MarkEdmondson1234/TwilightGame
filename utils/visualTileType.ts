import { TileType } from '../types';

/**
 * Simple seeded random for deterministic grass/tuft selection
 * Uses position-based seed for consistent results across renders
 */
function seededRandom(x: number, y: number): number {
  // Simple hash function based on tile position
  const seed = x * 73856093 + y * 19349663;
  const hash = Math.sin(seed) * 10000;
  return hash - Math.floor(hash);
}

/**
 * Tuft substitution rate: 25% of grass tiles become tuft
 * Set to 0.25 for 25% tuft, 75% grass (sparse, natural look)
 */
const TUFT_RATIO = 0.25;

export function visualTileType(type: TileType, x: number, y: number): TileType {
  return type === TileType.GRASS && seededRandom(x, y) < TUFT_RATIO ? TileType.TUFT : type;
}
