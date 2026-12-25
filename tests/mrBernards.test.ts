/** @vitest-environment node */
/**
 * Mr Bernards, the travelling salesman. What to catch: a child who plays at the
 * same hour every day never meeting him, goods another shop already has, and a
 * price that lets you carry things from a shop's counter to his for endless gold.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEMS } from '../data/items';
import {
  ALL_MR_BERNARDS_GOODS,
  getMrBernardsInventory,
  getMrBernardsSellPrice,
} from '../data/mrBernardsStock';
import { MR_BERNARDS_SHOP_ID } from '../data/shopIds';
import {
  GENERAL_STORE_INVENTORY,
  getSellPrice,
  MAGIC_SHOP_INVENTORY,
  MUSHRAS_SHOP_INVENTORY,
  SHELLA_SHOP_INVENTORY,
} from '../data/shopInventory';
import { village } from '../maps/definitions/village';
import { handleDialogueAction } from '../utils/dialogueHandlers';
import { eventBus, GameEvent } from '../utils/EventBus';
import { inventoryManager } from '../utils/inventoryManager';
import { isMrBernardsHere } from '../utils/mrBernardsVisits';
import { shopManager } from '../utils/ShopManager';
import { TimeManager } from '../utils/TimeManager';

const GAME_DAYS_IN_A_REAL_DAY = (24 * 60 * 60 * 1000) / TimeManager.MS_PER_GAME_DAY;
const otherShops = [
  ...GENERAL_STORE_INVENTORY,
  ...MUSHRAS_SHOP_INVENTORY,
  ...SHELLA_SHOP_INVENTORY,
  ...MAGIC_SHOP_INVENTORY,
];

afterEach(() => vi.restoreAllMocks());

describe('his visits', () => {
  it('come round within four real days, whatever time of day you play', () => {
    for (let slot = 0; slot < GAME_DAYS_IN_A_REAL_DAY; slot++) {
      for (let start = 0; start < 10; start++) {
        const seen = [0, 1, 2, 3].some((day) =>
          isMrBernardsHere((start + day) * GAME_DAYS_IN_A_REAL_DAY + slot)
        );
        expect(seen, `playing in two-hour slot ${slot}, from real day ${start}`).toBe(true);
      }
    }
  });

  it('decide whether he stands in the village', () => {
    const him = village.npcs!.find((npc) => npc.id === 'mr_bernards')!;
    const now = TimeManager.getCurrentTime();
    const hereOn = (totalDays: number) => {
      vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue({ ...now, totalDays });
      return him.customVisibility!();
    };
    expect([1000, 1001, 1002, 1003, 1004, 1005].map(hereOn)).toEqual([
      true,
      true,
      false,
      false,
      false,
      true,
    ]);
  });
});

describe('his goods', () => {
  it('are real, drawn, and sold by nobody else', () => {
    const elsewhere = new Set(otherShops.map(({ itemId }) => itemId));
    const wrong = ALL_MR_BERNARDS_GOODS.filter(
      ({ itemId, buyPrice }) => !ITEMS[itemId]?.image || !(buyPrice > 0) || elsewhere.has(itemId)
    );
    expect(wrong).toEqual([]);
  });

  it('change between visits, and everything turns up sooner or later', () => {
    const packs = Array.from({ length: 60 }, (_, visit) =>
      getMrBernardsInventory(visit).map(({ itemId }) => itemId)
    );
    for (const pack of packs) expect(new Set(pack).size).toBe(8);
    expect(packs[7]).toEqual(getMrBernardsInventory(7).map(({ itemId }) => itemId));
    expect(new Set(packs.map((pack) => pack.join())).size).toBeGreaterThan(30);
    expect(new Set(packs.flat()).size).toBe(ALL_MR_BERNARDS_GOODS.length);
  });

  it('open from his reply', () => {
    const opened = vi.fn();
    const stop = eventBus.on(GameEvent.NPC_SHOP_OPENED, opened);
    const him = village.npcs!.find((npc) => npc.id === 'mr_bernards')!;
    const reply = him.dialogue[0].responses!.find((r) => r.text === 'Let us trade');
    handleDialogueAction(him.id, reply!.nextId!);
    stop();
    expect(opened).toHaveBeenCalledWith({ shopId: MR_BERNARDS_SHOP_ID });
    expect(shopManager.getInventoryForShop(MR_BERNARDS_SHOP_ID)).toHaveLength(8);
  });
});

describe('his prices', () => {
  it('never let anything be bought at one counter and sold at another for a profit', () => {
    const loops = [...otherShops, ...ALL_MR_BERNARDS_GOODS]
      .map(({ itemId, buyPrice }) => ({
        itemId,
        buyPrice,
        paid: Math.max(getSellPrice(itemId) ?? 0, getMrBernardsSellPrice(itemId) ?? 0),
      }))
      .filter(({ buyPrice, paid }) => paid >= buyPrice);
    expect(loops, 'Raise the buyPrice, or this is unlimited gold').toEqual([]);
  });

  it('are better than the shops for what you grow and cook, and never worse', () => {
    expect(getMrBernardsSellPrice('crop_pumpkin')).toBe(225);
    const worse = Object.keys(ITEMS).filter(
      (id) => (getMrBernardsSellPrice(id) ?? 0) < (getSellPrice(id) ?? 0)
    );
    expect(worse).toEqual([]);
  });

  it('are what the sale really pays', () => {
    vi.spyOn(inventoryManager, 'removeItem').mockReturnValue(true);
    const bag = [{ itemId: 'crop_pumpkin', quantity: 2 }];
    const sell = (shopId: string) =>
      shopManager.executeSellTransaction('crop_pumpkin', 2, 0, bag, shopId)?.gold;
    expect(shopManager.getItemSellPrice('crop_pumpkin', bag, MR_BERNARDS_SHOP_ID)).toBe(225);
    expect(sell(MR_BERNARDS_SHOP_ID)).toBe(450);
    expect(sell('shop')).toBe(300);
  });
});
