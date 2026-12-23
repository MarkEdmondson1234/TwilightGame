/**
 * What makes one mine level different from the next.
 *
 * Levels go round in fives, ending at the goblin's den; the maze grows and the
 * ore gets better the further down you are.
 */
import { TileType } from '../../types';
import type { CreatureKind } from '../../utils/npcs/mine/creatures';

export interface MineTheme {
  name: string;
  /** What stands in the middle of each cavern, picked at random. Empty = left clear. */
  centrepieces: TileType[];
  smallCrystals: number;
  smallColumns: number;
  smallLakes: number;
  mushrooms: number;
  creatures: CreatureKind[];
}

const OLD_WORKINGS: MineTheme = {
  name: 'The Old Workings',
  centrepieces: [TileType.STONE_COLUMN_MD, TileType.CAVE_LAKE_MD],
  smallCrystals: 2,
  smallColumns: 4,
  smallLakes: 1,
  mushrooms: 5,
  creatures: ['grumblestone'],
};
const TOADSTOOL_HOLLOW: MineTheme = {
  name: 'Toadstool Hollow',
  centrepieces: [TileType.CAVE_LAKE_MD, TileType.STONE_COLUMN_MD],
  smallCrystals: 1,
  smallColumns: 2,
  smallLakes: 2,
  mushrooms: 26,
  creatures: ['toadgrump', 'toadgrump', 'grumblestone'],
};
const DRIPPING_CAVES: MineTheme = {
  name: 'The Dripping Caves',
  centrepieces: [TileType.CAVE_LAKE_MD],
  smallCrystals: 3,
  smallColumns: 7,
  smallLakes: 6,
  mushrooms: 8,
  creatures: ['grumblestone', 'toadgrump'],
};
const CRYSTAL_GROTTO: MineTheme = {
  name: 'Crystal Grotto',
  centrepieces: [TileType.MINE_CRYSTAL_LG, TileType.MINE_CRYSTAL_MD],
  smallCrystals: 11,
  smallColumns: 2,
  smallLakes: 2,
  mushrooms: 2,
  creatures: ['shardling', 'shardling', 'grumblestone'],
};
const GOBLIN_DEN: MineTheme = {
  name: 'The Goblin’s Den',
  centrepieces: [TileType.STONE_COLUMN_MD, TileType.MINE_CRYSTAL_MD],
  smallCrystals: 3,
  smallColumns: 4,
  smallLakes: 1,
  mushrooms: 4,
  creatures: ['grumblestone', 'shardling'],
};

const THEMES = [OLD_WORKINGS, TOADSTOOL_HOLLOW, DRIPPING_CAVES, CRYSTAL_GROTTO, GOBLIN_DEN];

/** The goblin guards every fifth level: 5, 10, 15, … */
export const isGoblinLevel = (depth: number) => depth > 0 && depth % THEMES.length === 0;

export const themeForDepth = (depth: number): MineTheme =>
  THEMES[(Math.max(1, depth) - 1) % THEMES.length];

/** Maze size in cells. Caps out so a phone never has to draw a huge level. */
export function mazeSize(depth: number): { cols: number; rows: number; caverns: number } {
  if (depth <= 1) return { cols: 8, rows: 6, caverns: 2 };
  if (depth <= 4) return { cols: 9, rows: 7, caverns: 3 };
  return { cols: 11, rows: 8, caverns: 4 };
}

/**
 * First level each ore appears on. A pickaxe upgrade is meant to be a proper
 * expedition: ten levels each, with goblins on the way.
 * Cracked walls hide ore from a little further down (see generateMine).
 */
export const ORE_LEVELS = { copper: 10, iron: 20, gold: 30 } as const;

/** Which ore a vein holds: a weighted pick that shifts towards gold with depth. */
export function oreForDepth(depth: number, roll: number): TileType {
  const weights: Array<[TileType, number]> = [
    [TileType.ORE_COAL, 3],
    // Above the copper there is only coal to find, so leave some of it plain.
    [TileType.CAVE_ROCK, depth < ORE_LEVELS.copper ? 3 : 0],
    [TileType.ORE_COPPER, depth >= ORE_LEVELS.copper ? 4 : 0],
    [TileType.ORE_IRON, depth >= ORE_LEVELS.iron ? 3 : 0],
    [TileType.ORE_GOLD, depth >= ORE_LEVELS.gold ? 2 : 0],
  ];
  let left = roll * weights.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [tile, weight] of weights) {
    left -= weight;
    if (left < 0) return tile;
  }
  return TileType.ORE_COAL;
}
