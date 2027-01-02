/** @vitest-environment node */
import { describe, it, expect, vi } from 'vitest';
import { getMushrasShopInventory, getSellPrice } from '../data/shopInventory';
import { shopManager } from '../utils/ShopManager';
import { getItem, ItemCategory } from '../data/items';
import { placedItemProvider } from '../utils/interactions/providers/placedItems';
import type { InteractionContext, PlacedItem } from '../utils/interactions/types';

/**
 * Guards Mushra's crafting tables (village workshop + seed shed).
 *
 * The quest managers own the tables' whole lifecycle — they are placed with
 * `permanent: true` and respawn via WreathWorkshopManager — so "Pick Up" must
 * never be offered. A lone Pick Up auto-executes on left-click (the bed-bug
 * class from tests/furnitureActions.test.ts), which made the table vanish and
 * respawn ~10s later: it looked like the table teleported after talking to
 * Mushra.
 */

function placed(itemId: string): PlacedItem {
  return {
    id: `placed_${itemId}`,
    itemId,
    position: { x: 15, y: 24 },
    mapId: 'village',
    image: '/fake.png',
    permanent: true,
  } as PlacedItem;
}

function ctxFor(item: PlacedItem): InteractionContext {
  return { itemAtPosition: item, onPlacedItemAction: vi.fn() } as unknown as InteractionContext;
}

describe('fixed quest fixtures are never pickable', () => {
  it('crafting_table is defined as fixed', () => {
    expect(getItem('crafting_table')?.fixed).toBe(true);
  });

  it('a placed crafting table offers no Pick Up interaction', () => {
    const interactions = placedItemProvider(ctxFor(placed('crafting_table')));
    expect(interactions.find((i) => i.type === 'pickup_item')).toBeUndefined();
  });

  it('ordinary furniture still offers Pick Up (fixed must not over-block)', () => {
    const interactions = placedItemProvider(ctxFor(placed('furniture_bed')));
    expect(interactions.find((i) => i.type === 'pickup_item')).toBeDefined();
  });
});

describe('Mushra’s portable crafting table', () => {
  const itemId = 'portable_crafting_table';

  it('can be bought in every season without starting the autumn workshop', () => {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      const offer = getMushrasShopInventory(season).find((item) => item.itemId === itemId);
      expect(offer?.buyPrice).toBeGreaterThan(0);
      expect(offer?.requiresFlag).toBeUndefined();
      expect(getSellPrice(itemId)).toBe(offer?.sellPrice);
      expect(
        shopManager.validateBuyTransaction(itemId, 1, offer!.buyPrice, [], 'mushras_shop')
      ).toMatchObject({ success: true, goldChange: -offer!.buyPrice });
    }
  });

  it('can be placed to make wreaths and picked up again', () => {
    expect(getItem(itemId)).toMatchObject({
      category: ItemCategory.DECORATION,
      image: getItem('crafting_table')?.image,
    });
    const table = { ...placed(itemId), mapId: 'home_upstairs' };
    const actions = placedItemProvider({ ...ctxFor(table), onOpenMiniGame: vi.fn() });
    expect(actions.map((action) => action.label)).toEqual(
      expect.arrayContaining(['Pick Up', 'Make a Wreath'])
    );
  });
});
