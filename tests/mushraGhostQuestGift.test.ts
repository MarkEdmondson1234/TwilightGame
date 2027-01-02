/** @vitest-environment node */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { handleDialogueAction } from '../utils/dialogueHandlers';
import { inventoryManager } from '../utils/inventoryManager';
import { eventChainManager } from '../utils/EventChainManager';
import { getDialogue } from '../services/dialogueService';
import {
  createMushraNPC,
  createMushraShopNPC,
  createVillageMushraNPC,
  createSeedShedMushraNPC,
} from '../utils/npcs/forest/mushra';
import {
  GHOST_QUEEN_QUEST_ID,
  isGhostQuestActive,
  getGhostQuestStage,
} from '../data/questHandlers/ghostQueenHandler';

/**
 * Issue #240: Mushra must deliver `history_book` and advance `ghost_queen` to
 * `has_book` on the `nevarre_enquiry` node itself (the moment she says "Here,
 * take this…"), not on clicking "Thank you, Mushra!", so closing the dialogue
 * early never leaves the quest stuck in `searching`. Every Mushra copy —
 * including `harvest_feast_mushra` and `festival_mushra` — must be recognised.
 */

function clearHistoryBook(): void {
  while (inventoryManager.hasItem('history_book', 1)) {
    inventoryManager.removeItem('history_book', 1);
  }
}

describe('Mushra ghost_queen book delivery', () => {
  beforeEach(async () => {
    eventChainManager.initialise();
    eventChainManager.resetChain(GHOST_QUEEN_QUEST_ID);
    clearHistoryBook();
    await eventChainManager.startChain(GHOST_QUEEN_QUEST_ID, {});
  });

  afterAll(() => {
    clearHistoryBook();
    eventChainManager.resetChain(GHOST_QUEEN_QUEST_ID);
  });

  it('delivers history_book and advances to has_book as soon as nevarre_enquiry opens', () => {
    const redirect = handleDialogueAction('mushra', 'nevarre_enquiry');

    expect(redirect).toBeUndefined();
    expect(inventoryManager.getQuantity('history_book')).toBe(1);
    expect(getGhostQuestStage()).toBe('has_book');
    expect(isGhostQuestActive()).toBe(true);
  });

  it('still renders nevarre_enquiry with bag confirmation after advancing to has_book, and follows up on Thank you', async () => {
    const npcs = [
      createMushraNPC('mushra', { x: 0, y: 0 }),
      createMushraShopNPC('mushra_shop', { x: 0, y: 0 }),
      createVillageMushraNPC('village_mushra', { x: 0, y: 0 }),
      createSeedShedMushraNPC('seed_shed_mushra', { x: 0, y: 0 }),
    ];

    handleDialogueAction('mushra', 'nevarre_enquiry');
    expect(getGhostQuestStage()).toBe('has_book');

    for (const npc of npcs) {
      const enquiryNode = await getDialogue(npc, 'nevarre_enquiry');
      expect(enquiryNode?.id).toBe('nevarre_enquiry');
      expect(enquiryNode?.text).toContain('You tuck the book away in your bag.');

      const thankYou = enquiryNode?.responses?.find((r) => r.text === 'Thank you, Mushra!');
      expect(thankYou?.nextId).toBe('mushra_nevarre_book_accepted');

      const acceptedNode = await getDialogue(npc, 'mushra_nevarre_book_accepted');
      expect(acceptedNode?.id).toBe('mushra_nevarre_book_accepted');
      expect(acceptedNode?.text).toContain('Good luck!');
    }
  });

  it('grants exactly one history_book even if nevarre_enquiry fires twice', () => {
    handleDialogueAction('mushra', 'nevarre_enquiry');
    handleDialogueAction('mushra', 'nevarre_enquiry');

    expect(inventoryManager.getQuantity('history_book')).toBe(1);
    expect(getGhostQuestStage()).toBe('has_book');
  });

  it('hides the Nevarre dialogue option once nevarre_enquiry has delivered the book', async () => {
    handleDialogueAction('mushra', 'nevarre_enquiry');
    expect(getGhostQuestStage()).toBe('has_book');

    const npc = createMushraNPC('mushra_test', { x: 0, y: 0 });
    const node = await getDialogue(npc, 'greeting');
    const nevarreOption = node?.responses?.find((r) => r.nextId === 'nevarre_enquiry');

    expect(nevarreOption).toBeUndefined();
  });

  it('advances the quest even if the player already holds the book (e.g. after a DevTools chain reset)', () => {
    inventoryManager.addItem('history_book', 1);
    expect(getGhostQuestStage()).toBe('searching');

    handleDialogueAction('mushra', 'nevarre_enquiry');

    expect(getGhostQuestStage()).toBe('has_book');
    expect(inventoryManager.getQuantity('history_book')).toBe(1);
  });

  it.each([
    'mushra',
    'mushra_shop',
    'village_mushra',
    'seed_shed_mushra',
    'harvest_feast_mushra',
    'festival_mushra',
    'debug_mushra',
  ])('the %s instance delivers the book on nevarre_enquiry', (npcId) => {
    handleDialogueAction(npcId, 'nevarre_enquiry');

    expect(getGhostQuestStage()).toBe('has_book');
    expect(inventoryManager.getQuantity('history_book')).toBe(1);
  });
});
