/**
 * What can be mined, how hard it is, and what falls out.
 *
 * Hits needed = `toughness` ÷ the pickaxe's `power`, rounded up. A rock whose
 * `needs` is above the pickaxe's power cannot be broken with it at all.
 */
import { TileType } from '../types';

export interface MineDrop {
  itemId: string;
  min: number;
  max: number;
  chance: number;
}

export interface MineRock {
  label: string;
  toughness: number;
  /** Least pickaxe power that can break it. */
  needs: 1 | 2 | 3;
  drops: MineDrop[];
}

export interface Pickaxe {
  itemId: string;
  power: 1 | 2 | 3;
}

/** Best first. */
export const PICKAXES: readonly Pickaxe[] = [
  { itemId: 'tool_pickaxe_iron', power: 3 },
  { itemId: 'tool_pickaxe_copper', power: 2 },
  { itemId: 'tool_pickaxe', power: 1 },
];

const always = (itemId: string, min: number, max = min): MineDrop => ({
  itemId,
  min,
  max,
  chance: 1,
});
const maybe = (itemId: string, chance: number, max = 1): MineDrop => ({
  itemId,
  min: 1,
  max,
  chance,
});

export const MINE_ROCKS: ReadonlyMap<TileType, MineRock> = new Map([
  [
    TileType.CAVE_ROCK,
    {
      label: 'Rock',
      toughness: 2,
      needs: 1,
      drops: [always('stone', 1, 2), maybe('coal', 0.12), maybe('salt', 0.08)],
    },
  ],
  [
    TileType.ORE_COAL,
    { label: 'Coal', toughness: 2, needs: 1, drops: [always('coal', 1, 3), maybe('stone', 0.5)] },
  ],
  [
    TileType.ORE_COPPER,
    {
      label: 'Copper',
      toughness: 3,
      needs: 1,
      drops: [always('copper_ore', 1, 3), maybe('stone', 0.5)],
    },
  ],
  [
    TileType.ORE_IRON,
    {
      label: 'Iron',
      toughness: 5,
      needs: 2,
      drops: [always('iron_ore', 1, 3), maybe('stone', 0.5)],
    },
  ],
  [
    TileType.ORE_GOLD,
    {
      label: 'Gold',
      toughness: 8,
      needs: 3,
      drops: [always('gold_ore', 1, 2), maybe('stone', 0.5)],
    },
  ],
  [
    TileType.MINE_CRYSTAL_SM,
    {
      label: 'Crystal',
      toughness: 3,
      needs: 1,
      drops: [always('quartz', 1, 2), maybe('amethyst', 0.15)],
    },
  ],
  [
    TileType.MINE_CRYSTAL_MD,
    {
      label: 'Big Crystal',
      toughness: 8,
      needs: 2,
      drops: [always('quartz', 2, 4), maybe('amethyst', 0.6, 2)],
    },
  ],
  [
    TileType.MINE_CRYSTAL_LG,
    {
      label: 'Giant Crystal',
      toughness: 15,
      needs: 3,
      drops: [always('quartz', 4, 6), always('amethyst', 2, 3), maybe('shadow_essence', 0.3)],
    },
  ],
  [
    TileType.CRACKED_WALL,
    { label: 'Cracked Wall', toughness: 3, needs: 1, drops: [always('stone', 2, 4)] },
  ],
] as Array<[TileType, MineRock]>);

export function rollDrops(rock: MineRock, random: () => number = Math.random) {
  const found: Array<{ itemId: string; quantity: number }> = [];
  for (const { itemId, min, max, chance } of rock.drops) {
    if (random() >= chance) continue;
    found.push({ itemId, quantity: min + Math.floor(random() * (max - min + 1)) });
  }
  return found;
}
