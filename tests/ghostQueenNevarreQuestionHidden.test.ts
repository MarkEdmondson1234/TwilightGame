/** @vitest-environment node */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { eventChainManager } from '../utils/EventChainManager';
import { getDialogue } from '../services/dialogueService';
import { GHOST_QUEEN_QUEST_ID } from '../data/questHandlers/ghostQueenHandler';
import { createMumNPC } from '../utils/npcs/homeNPCs';
import {
  createMushraNPC,
  createMushraShopNPC,
  createVillageMushraNPC,
  createSeedShedMushraNPC,
} from '../utils/npcs/forest/mushra';
import { createOldWomanKnittingNPC } from '../utils/npcs/village/oldWomanKnitting';
import { createShopkeeperNPC } from '../utils/npcs/village/shopkeeper';
import { createVillageElderNPC } from '../utils/npcs/village/villageElder';
import { createWitchWolfNPC } from '../utils/npcs/forest/witchWolf';
import { type NPC } from '../types';

/**
 * Every villager and Mushra instance who can be asked about Nevarre during
 * `ghost_queen` shares the stage-1 (`searching`) gate, so the question
 * disappears as soon as Mushra hands over the history book (`has_book`) as
 * well as after Queen Avaricia reveals herself (`completed`).
 */

const NEVARRE_QUESTION = 'Do you know anything about a place called Nevarre?';

const NPC_FACTORIES: Array<{ label: string; create: () => NPC }> = [
  { label: 'Mum', create: () => createMumNPC('mum_test', { x: 0, y: 0 }) },
  { label: 'Mushra', create: () => createMushraNPC('mushra_test', { x: 0, y: 0 }) },
  { label: 'Mushra (shop)', create: () => createMushraShopNPC('mushra_shop', { x: 0, y: 0 }) },
  {
    label: 'Mushra (village workshop)',
    create: () => createVillageMushraNPC('village_mushra', { x: 0, y: 0 }),
  },
  {
    label: 'Mushra (seed shed)',
    create: () => createSeedShedMushraNPC('seed_shed_mushra', { x: 0, y: 0 }),
  },
  {
    label: 'Mushra (harvest feast)',
    create: () => createMushraNPC('harvest_feast_mushra', { x: 0, y: 0 }, 'Mushra'),
  },
  {
    label: 'Mushra (Yule festival)',
    create: () => createMushraNPC('festival_mushra', { x: 0, y: 0 }, 'Mushra'),
  },
  { label: 'Althea', create: () => createOldWomanKnittingNPC('althea_test', { x: 0, y: 0 }) },
  { label: 'Shopkeeper', create: () => createShopkeeperNPC('shopkeeper_test', { x: 0, y: 0 }) },
  {
    label: 'Village Elder',
    create: () => createVillageElderNPC('village_elder_test', { x: 0, y: 0 }),
  },
  { label: 'The Witch', create: () => createWitchWolfNPC('witch_test', { x: 0, y: 0 }) },
];

async function findNevarreOption(npc: NPC) {
  const node = await getDialogue(npc, 'greeting');
  return node?.responses?.find((r) => r.text === NEVARRE_QUESTION);
}

describe('Nevarre dialogue option visibility across ghost_queen stages', () => {
  beforeEach(async () => {
    eventChainManager.initialise();
    eventChainManager.resetChain(GHOST_QUEEN_QUEST_ID);
    await eventChainManager.startChain(GHOST_QUEEN_QUEST_ID, {});
  });

  afterAll(() => {
    eventChainManager.resetChain(GHOST_QUEEN_QUEST_ID);
  });

  it.each(NPC_FACTORIES)(
    '$label offers the Nevarre question during the searching stage',
    async ({ create }) => {
      expect(await findNevarreOption(create())).toBeDefined();
    }
  );

  it.each(NPC_FACTORIES)(
    '$label hides the Nevarre question once the book is obtained (has_book)',
    async ({ create }) => {
      await eventChainManager.advanceToStage(GHOST_QUEEN_QUEST_ID, 'has_book');
      expect(await findNevarreOption(create())).toBeUndefined();
    }
  );

  it.each(NPC_FACTORIES)(
    '$label hides the Nevarre question once ghost_queen is completed',
    async ({ create }) => {
      await eventChainManager.advanceToStage(GHOST_QUEEN_QUEST_ID, 'completed');
      expect(await findNevarreOption(create())).toBeUndefined();
    }
  );
});
