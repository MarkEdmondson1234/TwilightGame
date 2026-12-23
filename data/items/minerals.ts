/**
 * Things dug out of the mines, and the pickaxes that dig them.
 *
 * Add here: stone, ore, gems and mining tools. What drops from which rock is in
 * `data/mining.ts`; what they are made into is in `data/decorationRecipes.ts`.
 *
 * Part of the item registry — composed into `ITEMS` by `data/items.ts`.
 * Every item must keep `id`, `name` and its object key identical (SSoT rule).
 */

import { itemAssets } from '../../assets';
import { ItemCategory, type ItemDefinition } from './types';

export const MINERAL_ITEMS: Record<string, ItemDefinition> = {
  stone: {
    id: 'stone',
    name: 'stone',
    displayName: 'Stone',
    category: ItemCategory.MATERIAL,
    description: 'A good solid lump of rock from the mines. Handy for building things.',
    stackable: true,
    sellPrice: 2,
    image: itemAssets.stone,
  },

  coal: {
    id: 'coal',
    name: 'coal',
    displayName: 'Coal',
    category: ItemCategory.MATERIAL,
    description: 'Black, crumbly and very good at getting on your clothes.',
    stackable: true,
    sellPrice: 6,
    image: itemAssets.coal,
  },

  copper_ore: {
    id: 'copper_ore',
    name: 'copper_ore',
    displayName: 'Copper Ore',
    category: ItemCategory.MATERIAL,
    description: 'Warm orange metal, still in its rock. Nigel can do clever things with it.',
    stackable: true,
    sellPrice: 10,
    image: itemAssets.copper_ore,
  },

  iron_ore: {
    id: 'iron_ore',
    name: 'iron_ore',
    displayName: 'Iron Ore',
    category: ItemCategory.MATERIAL,
    description: 'Heavy, grey and stubborn. It takes a copper pickaxe to get it out.',
    stackable: true,
    sellPrice: 20,
    image: itemAssets.iron_ore,
  },

  gold_ore: {
    id: 'gold_ore',
    name: 'gold_ore',
    displayName: 'Gold Ore',
    category: ItemCategory.MATERIAL,
    description: 'It glitters, and it really is gold. Only found deep down.',
    stackable: true,
    sellPrice: 45,
    image: itemAssets.gold_ore,
  },

  quartz: {
    id: 'quartz',
    name: 'quartz',
    displayName: 'Quartz',
    category: ItemCategory.MATERIAL,
    description: 'A clear crystal. Hold it up to the light and it throws little rainbows.',
    stackable: true,
    sellPrice: 15,
    image: itemAssets.quartz,
  },

  amethyst: {
    id: 'amethyst',
    name: 'amethyst',
    displayName: 'Amethyst',
    category: ItemCategory.MATERIAL,
    description: 'A deep purple gem. Anyone fond of magic would be delighted with one.',
    stackable: true,
    sellPrice: 40,
    image: itemAssets.amethyst,
  },

  tool_pickaxe: {
    id: 'tool_pickaxe',
    name: 'tool_pickaxe',
    displayName: 'Pickaxe',
    category: ItemCategory.TOOL,
    description: "Straight out of Nigel's wing. Breaks rocks, coal and copper in the mines.",
    stackable: false,
    buyPrice: 75,
    image: itemAssets.pickaxe,
  },

  tool_pickaxe_copper: {
    id: 'tool_pickaxe_copper',
    name: 'tool_pickaxe_copper',
    displayName: 'Copper Pickaxe',
    category: ItemCategory.TOOL,
    description: 'Hits twice as hard, and can break iron and big crystals.',
    stackable: false,
    // No buyPrice: Nigel makes it from ore (utils/npcs/mine/nigelPickaxes.ts)
    image: itemAssets.pickaxe_copper,
  },

  tool_pickaxe_iron: {
    id: 'tool_pickaxe_iron',
    name: 'tool_pickaxe_iron',
    displayName: 'Iron Pickaxe',
    category: ItemCategory.TOOL,
    description: 'The best there is. Even gold and the giant crystals give way.',
    stackable: false,
    image: itemAssets.pickaxe_iron,
  },
};
