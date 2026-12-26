/**
 * The magic shop's map id and how rare its door is — one place for each.
 *
 * There is one shop for each forest or cave it is entered from (its exit leads back
 * there), so its id is `shop_<seed>` rather than a fixed name.
 * Anything that needs to recognise it — footsteps, the shop counter, the shop
 * inventory — asks here instead of matching ids itself. Plain prefix matching is
 * not enough: the village grocery is `shop`, which `shop_<seed>` also starts with.
 *
 * Leaf module (no imports) so data/ and utils/ can use it without import cycles.
 */

const MAGIC_SHOP_MAP_ID = /^shop_\d+$/;

/**
 * The shop id the magic shop's UI is opened with — fixed, unlike its map id.
 * (Lives here rather than in data/shopInventory.ts so ShopUI can use it without
 * loading the whole item catalogue.)
 */
export const MAGIC_SHOP_ID = 'magic_shop';

export function magicShopMapId(seed: number): string {
  return `shop_${seed}`;
}

export function isMagicShopMapId(mapId: string): boolean {
  return MAGIC_SHOP_MAP_ID.test(mapId);
}

/** A find for those who have come a long way: never before this stretch of forest or mine level. */
export const MAGIC_SHOP_FROM = 8;
const CHANCE = { first: 0.03, perLevel: 0.01, most: 0.1 };

export function magicShopChance(depth: number): number {
  if (depth < MAGIC_SHOP_FROM) return 0;
  return Math.min(CHANCE.first + (depth - MAGIC_SHOP_FROM) * CHANCE.perLevel, CHANCE.most);
}
