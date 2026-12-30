/**
 * Eugene and Shella share the beach but are never awake together. This plays
 * their quest through the real dialogue filter, because every step hangs on a
 * reply being offered at the right stage: a wrong stage number leaves the
 * player with nobody to talk to and no error.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameState } from '../GameState';
import { seaSide } from '../maps/definitions/seaSide';
import { npcManager } from '../NPCManager';
import { getDialogue } from '../services/dialogueService';
import type { DialogueResponse, NPC } from '../types';
import { eventChainManager } from '../utils/EventChainManager';
import { EUGENE_QUEST_ID } from '../utils/npcs/forest/eugene';
import { shopCounterProvider } from '../utils/interactions/providers/shopCounters';
import { Season, TimeManager } from '../utils/TimeManager';
import { readQuestConversations } from '../utils/readQuestNextSteps';

const beachNPCs = (seaSide.layers ?? []).flatMap((layer) =>
  layer.type === 'npc' ? [layer.npc] : []
);
const now = TimeManager.getCurrentTime();
const setClock = (hour: number, season = Season.SUMMER) =>
  vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue({ ...now, hour, season });
const whoIsHere = () =>
  beachNPCs
    .filter((npc) => /eugene|shella/.test(npc.id) && npcManager.isNPCVisible(npc))
    .map((npc) => npc.id)
    .sort();
const find = (id: string): NPC => beachNPCs.find((npc) => npc.id === id)!;

/** Choose a reply by its words, as the dialogue box does, and return the next node. */
async function reply(npcId: string, nodeId: string, text: string): Promise<string> {
  const node = await getDialogue(find(npcId), nodeId);
  const response = node?.responses?.find((r: DialogueResponse) => r.text === text);
  expect(response, `"${text}" is not offered by ${npcId} at ${nodeId}`).toBeDefined();
  if (response!.startsQuest) gameState.startQuest(response!.startsQuest);
  if (response!.setsQuestStage)
    gameState.setQuestStage(response!.setsQuestStage.questId, response!.setsQuestStage.stage);
  if (response!.completesQuest) gameState.completeQuest(response!.completesQuest);
  await vi.waitFor(() => {}); // Stage changes finish on the next tick
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(await getDialogue(find(npcId), response!.nextId!)).not.toBeNull();
  return response!.nextId!;
}

beforeEach(() => {
  eventChainManager.initialise();
  eventChainManager.resetChain(EUGENE_QUEST_ID);
});
afterEach(() => vi.restoreAllMocks());

describe('Eugene and Shella', () => {
  it('are never awake together, and are only here in summer', () => {
    for (let hour = 0; hour < 24; hour++) {
      setClock(hour);
      const night = hour >= 21 || hour < 6;
      expect(whoIsHere(), `${hour}:00`).toEqual(
        night ? ['eugene_night', 'shella_asleep'] : ['eugene', 'shella']
      );
      setClock(hour, Season.WINTER);
      expect(whoIsHere()).toEqual([]);
    }
  });

  it('shuts the shop while Shella sleeps', () => {
    const click = { currentMapId: 'seaSide', tileX: 10, tileY: 5 } as never;
    const offered = () => shopCounterProvider(click).interactions.map((i) => i.type);
    setClock(12);
    expect(offered()).toEqual(['npc', 'open_shop']);
    setClock(23);
    expect(offered()).toEqual(['npc']);
  });

  it('can be played from start to finish', async () => {
    setClock(12);
    let node = await reply('shella', 'greeting', "Who's that asleep on the rocks?");
    node = await reply('shella', node, "Couldn't you wake him?");
    await reply('shella', node, "I'll find out what he's like");
    expect(gameState.getQuestStage(EUGENE_QUEST_ID)).toBe(1);
    expect(readQuestConversations().has('eugene_night')).toBe(false);
    setClock(23, Season.WINTER);
    expect(readQuestConversations().has('eugene_night')).toBe(false);

    setClock(23);
    expect(readQuestConversations().has('eugene_night')).toBe(true);
    node = await reply('eugene_night', 'greeting', "Shella would like to know what you're like");
    node = await reply('eugene_night', node, 'Do you ever wonder about her?');
    await reply('eugene_night', node, "I'll tell her you asked");
    expect(gameState.getQuestStage(EUGENE_QUEST_ID)).toBe(2);

    setClock(12);
    expect(readQuestConversations().has('shella')).toBe(true);
    node = await reply('shella', 'greeting', 'I talked to Eugene!');
    node = await reply('shella', node, "He's just a chill owl");
    await reply('shella', node, "He's curious about you too. He wonders what makes you laugh");
    expect(gameState.isQuestCompleted(EUGENE_QUEST_ID)).toBe(true);
    expect(readQuestConversations().has('shella')).toBe(false);
    await reply('shella', 'greeting', "How's Eugene?");
    setClock(23);
    await reply('eugene_night', 'greeting', 'Shella says hello');
  });
});
