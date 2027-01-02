/** @vitest-environment node */
import { expect, it } from 'vitest';
import { getMushrasShopInventory } from '../data/shopInventory';
import { friendshipManager } from '../utils/FriendshipManager';
import { inventoryManager } from '../utils/inventoryManager';
import { createMushraNPC } from '../utils/npcs/forest/mushra';
import { createMumNPC } from '../utils/npcs/homeNPCs';

it('sells the easel for 50 gold year-round without a resale profit', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    const easel = getMushrasShopInventory(season).find((item) => item.itemId === 'easel');
    expect(easel?.buyPrice).toBe(50);
    expect(easel?.sellPrice).toBeLessThan(50);
  }
});

it('points to the shop in both conversations without giving away an easel', () => {
  const position = { x: 0, y: 0 };
  const mum = createMumNPC('mum_kitchen', position);
  const mushra = createMushraNPC('mushra', position);
  expect(mum.dialogue.find((node) => node.id === 'picture_offer')?.text).toContain(
    'between the large mushrooms'
  );
  expect(mushra.dialogue.find((node) => node.id === 'offer_easel')?.text).toContain('shop');
  for (const node of mushra.dialogue) {
    for (const response of node.responses ?? []) {
      expect(response.givesItems?.some((item) => item.itemId === 'easel')).toBeFalsy();
    }
  }
});

it('keeps painting supplies out of the acquaintance reward', () => {
  friendshipManager.addPoints('mushra', 300, 'conversation');
  expect(friendshipManager.getFriendshipTier('mushra')).toBe('acquaintance');
  expect(inventoryManager.getQuantity('easel')).toBe(0);
});
