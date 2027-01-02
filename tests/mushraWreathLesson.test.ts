/** @vitest-environment node */
import { expect, it } from 'vitest';
import { gameState } from '../GameState';
import { getDialogue } from '../services/dialogueService';
import { getActivityCandidates } from '../utils/activityDiscovery';
import { getRememberedActivityLeads } from '../utils/activityLeadStorage';
import { handleDialogueAction } from '../utils/dialogueHandlers';
import { inventoryManager } from '../utils/inventoryManager';
import { createMushraNPC, createMushraShopNPC } from '../utils/npcs/forest/mushra';
import { createMumNPC } from '../utils/npcs/homeNPCs';
import { TINY_WREATH_LESSON, finishTinyWreathLesson } from '../utils/tinyWreathLesson';
import { NEWS_MILESTONES } from '../utils/villageNews';

const position = { x: 0, y: 0 };

it('leaves cooking and painting with Mum and removes her flower handout', () => {
  const mum = createMumNPC('mum_kitchen', position);
  expect(mum.dialogue.some((node) => node.id.startsWith('tiny_wreath'))).toBe(false);
  expect(
    getActivityCandidates({
      mapId: 'mums_kitchen',
      season: 'spring',
      nearbyNpcs: [mum],
    }).map((candidate) => candidate.id)
  ).toEqual(['cooking', 'painting']);
  handleDialogueAction(mum.id, 'tiny_wreath_accept');
  expect(gameState.isQuestStarted(TINY_WREATH_LESSON)).toBe(false);
});

it('keeps a single set of directions for players who remembered both old cards', () => {
  gameState.startQuest('activity_discovery_knowledge');
  for (const id of ['tiny-wreath', 'wreath-making']) {
    gameState.setQuestData('activity_discovery_knowledge', id, true);
    expect(getRememberedActivityLeads().map((lead) => lead.id)).toContain('wreath-making');
  }
  const leads = getRememberedActivityLeads().filter((lead) => lead.title.includes('wreath'));
  expect(leads).toHaveLength(1);
  expect(leads[0].directions).toContain('Mushra');
  expect(NEWS_MILESTONES['tiny-wreath'].story).not.toContain('Mum');
});

it('offers the flowers through Mushra in either location and keeps the workshop available', async () => {
  const forest = createMushraNPC('mushra', position);
  const shop = createMushraShopNPC('mushra_shop', position);
  for (const npc of [forest, shop]) {
    const invitation = await getDialogue(npc, 'wreath_invitation');
    expect(invitation?.responses?.some((r) => r.nextId === 'tiny_wreath_accept')).toBe(true);
  }
  handleDialogueAction(shop.id, 'tiny_wreath_accept');
  handleDialogueAction(forest.id, 'tiny_wreath_accept');
  expect(gameState.isQuestStarted(TINY_WREATH_LESSON)).toBe(true);
  expect(inventoryManager.getQuantity('crop_lavender')).toBe(2);
  expect(inventoryManager.getQuantity('heather_sprig')).toBe(2);
  finishTinyWreathLesson();
  const after = await getDialogue(forest, 'wreath_invitation');
  expect(after?.responses?.some((r) => r.nextId === 'tiny_wreath_accept')).toBe(false);
  expect(after?.text).toContain('Make a Wreath');
});
