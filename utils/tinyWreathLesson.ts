import { gameState } from '../GameState';
import { inventoryManager } from './inventoryManager';
import { eventBus, GameEvent } from './EventBus';
import { rememberActivityLead } from './activityLeadStorage';
import { itemAssets } from '../assets';
import { WREATH_MATERIALS, MIN_FLOWERS } from '../minigames/wreath-making/wreathConstants';
import type { QuestNextStep } from './questNextSteps';

export const TINY_WREATH_LESSON = 'tiny_wreath_lesson';
export const TINY_WREATH_TITLE = 'Mushra’s Tiny Wreath';
export const STARTER_WREATH_FLOWERS = ['crop_lavender', 'heather_sprig'] as const;

/**
 * The crafting table in the seed shed, for the starter wreath and everything after.
 *
 * It is the same table Mushra leaves there when her autumn workshop is finished
 * (data/questHandlers/mushraWreathHandler.ts), so there is only ever one. The
 * lesson's table used to stand upstairs in the player's room; that is the
 * player's own room to furnish, and a table nobody can move was in the way.
 */
export const SHED_CRAFTING_TABLE = {
  id: 'crafting_table_shed',
  mapId: 'seed_shed',
  // At (3, 7) and full size it was half hidden behind the quick slots.
  position: { x: 3, y: 5 },
  customScale: 1.7,
} as const;

/**
 * Leave exactly one crafting table in the shed and none in the bedroom, whatever
 * this save had. Safe on every boot. `crafting_table` is `fixed`: players can
 * neither lose it nor clear a spare one away themselves.
 */
export function ensureShedCraftingTable(): boolean {
  const { id, mapId, position, customScale } = SHED_CRAFTING_TABLE;
  const tables = gameState
    .getAllPlacedItems()
    .filter(
      (item) =>
        item.itemId === 'crafting_table' && (item.mapId === mapId || item.mapId === 'home_upstairs')
    );
  const inPlace = tables.find(
    (item) =>
      item.id === id &&
      item.position.x === position.x &&
      item.position.y === position.y &&
      item.customScale === customScale
  );
  for (const item of tables) {
    if (item !== inPlace) gameState.removePlacedItem(item.id);
  }
  if (inPlace) return false;
  gameState.addPlacedItem({
    id,
    itemId: 'crafting_table',
    position: { ...position },
    mapId,
    image: itemAssets.crafting_table,
    customScale,
    timestamp: Date.now(),
    permanent: true,
  });
  return true;
}

export function startTinyWreathLesson(): void {
  gameState.startQuest(TINY_WREATH_LESSON);
  ensureShedCraftingTable();
  for (const itemId of STARTER_WREATH_FLOWERS) {
    // Separate saved receipts also make partial supply failures safe to retry.
    if (
      !gameState.getQuestData(TINY_WREATH_LESSON, itemId) &&
      inventoryManager.addItem(itemId, 2)
    ) {
      gameState.setQuestData(TINY_WREATH_LESSON, itemId, true);
    }
  }
  rememberActivityLead('wreath-making');
}

/** Called only after the workshop has added the finished wreath to the bag. */
export function finishTinyWreathLesson(): void {
  if (
    !gameState.isQuestStarted(TINY_WREATH_LESSON) ||
    gameState.isQuestCompleted(TINY_WREATH_LESSON)
  )
    return;
  gameState.completeQuest(TINY_WREATH_LESSON);
  eventBus.emit(GameEvent.PLAYER_MILESTONE, { milestoneId: 'tiny-wreath' });
}

export function readTinyWreathNextStep(): QuestNextStep | undefined {
  if (
    !gameState.isQuestStarted(TINY_WREATH_LESSON) ||
    gameState.isQuestCompleted(TINY_WREATH_LESSON)
  )
    return;
  const count = WREATH_MATERIALS.reduce((n, id) => n + inventoryManager.getQuantity(id), 0);
  return {
    action:
      count >= MIN_FLOWERS
        ? 'Arrange four flowers into a wreath'
        : 'Gather materials for your wreath',
    where: 'With Mushra in the mushroom forest or at the crafting table in the seed shed',
    details: [
      `You have ${count} usable wreath materials; you need at least ${MIN_FLOWERS}. Mushra’s starter basket has two lavender and two heather sprigs.`,
      'Choose Make a Wreath with Mushra in the mushroom forest or at the crafting table in the seed shed on the farm. Select a flower, then tap the ring to place it. Repeat four times, then choose Create Wreath. Only the materials you use are spent; there is no gold fee.',
      'If you used the starter flowers elsewhere, the workshop accepts other materials too, including straw and berries. Forage or grow replacements, then return whenever you like.',
    ],
  };
}
