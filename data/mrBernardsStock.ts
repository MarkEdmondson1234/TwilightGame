/**
 * What Mr Bernards sells, and what he pays.
 *
 * "Stocks goods that are otherwise hard to come by in the village, and gives you an
 * extra good price for your wares" (design_docs/planned/game_design_story_sanne.md).
 *
 * His goods are things no other shop has, that you would have to grow, forage, mine
 * or make. Furniture is left to the catalogue, and the ores Nigel needs for better
 * pickaxes to the mine.
 */
import { createDecisionRandom } from '../utils/seededRandom';
import { getItem } from './items';
import {
  GENERAL_STORE_INVENTORY,
  getSellPrice,
  MAGIC_SHOP_INVENTORY,
  MUSHRAS_SHOP_INVENTORY,
  SHELLA_SHOP_INVENTORY,
  type ShopItem,
} from './shopInventory';

/** What he asks, as a multiple of what the thing sells for. Rare things cost. */
const PRICE_FACTOR = 3;
/** What he pays, against every other shop. */
export const GOOD_PRICE = 1.5;

/** Each visit brings some of each kind. */
const GOODS: { take: number; from: string[] }[] = [
  {
    take: 1,
    from: ['decoration_crystal_garden', 'decoration_mine_lantern', 'decoration_stone_pillar'],
  },
  { take: 1, from: ['seed_sunflower', 'seed_wild_strawberry'] },
  {
    take: 3,
    from: [
      'crop_pumpkin',
      'crop_melon',
      'crop_corn',
      'crop_sunflower',
      'crop_hazelnut',
      'crop_chili',
    ],
  },
  { take: 3, from: ['crop_lavender', 'spruce_sprig', 'red_berries', 'maple_leaf', 'quartz'] },
];

export const ALL_MR_BERNARDS_GOODS: ShopItem[] = GOODS.flatMap(({ from }) => from).map((itemId) => {
  const sellPrice = getItem(itemId)?.sellPrice ?? 0;
  return { itemId, sellPrice, buyPrice: sellPrice * PRICE_FACTOR, stock: 'unlimited' };
});

/** The same for everyone, all through one visit. */
export function getMrBernardsInventory(visit: number): ShopItem[] {
  const random = createDecisionRandom('mr_bernards_stock', visit);
  const packed = GOODS.flatMap(({ take, from }) => {
    const left = [...from];
    return Array.from(
      { length: take },
      () => left.splice(Math.floor(random() * left.length), 1)[0]
    );
  });
  return packed.map((id) => ALL_MR_BERNARDS_GOODS.find(({ itemId }) => itemId === id)!);
}

/** The least anybody asks for each thing that is for sale. */
const cheapest = new Map<string, number>();
for (const { itemId, buyPrice } of [
  ...GENERAL_STORE_INVENTORY,
  ...MUSHRAS_SHOP_INVENTORY,
  ...SHELLA_SHOP_INVENTORY,
  ...MAGIC_SHOP_INVENTORY,
  ...ALL_MR_BERNARDS_GOODS,
]) {
  cheapest.set(itemId, Math.min(buyPrice, cheapest.get(itemId) ?? Infinity));
}

/**
 * What he pays for one. Never as much as a shop asks for the same thing, or you
 * could carry goods from its counter to his for unlimited gold.
 */
export function getMrBernardsSellPrice(itemId: string, masteryLevel?: number): number | undefined {
  const usual = getSellPrice(itemId, masteryLevel);
  if (usual === undefined) return undefined;
  const limit = (cheapest.get(itemId) ?? Infinity) - 1;
  return Math.max(usual, Math.min(Math.round(usual * GOOD_PRICE), limit));
}
