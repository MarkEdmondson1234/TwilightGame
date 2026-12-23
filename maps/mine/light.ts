/**
 * How well lit a mine level is. Some are bright and full of lanterns, some dim,
 * and in some there is little to see by but the crystals. It changes with the
 * day, like the maze, so everybody down there sees the same.
 */
import { hashString } from '../../utils/seededRandom';

export interface MineLight {
  /** 0 fully lit, 1 black. */
  darkness: number;
  lanterns: number;
}

const BRIGHT: MineLight = { darkness: 0.18, lanterns: 13 };
const DIM: MineLight = { darkness: 0.42, lanterns: 9 };
/** Not so dark that you lose sight of your own character. */
const DARK: MineLight = { darkness: 0.75, lanterns: 6 };

/** The first levels are where people learn their way about, so they are never dark. */
const DARK_FROM_LEVEL = 3;

export function mineLight(seed: number, depth: number): MineLight {
  const kinds = depth < DARK_FROM_LEVEL ? [BRIGHT, DIM] : [BRIGHT, DIM, DARK];
  return kinds[hashString(`mine light:${seed}`) % kinds.length];
}
