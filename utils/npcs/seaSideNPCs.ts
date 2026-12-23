/**
 * Sea Side NPC Factory Functions
 *
 * Shella - runs a food truck on the beach, selling sea shells and ice cream.
 * Summer only. By night she is asleep in the truck and the shop is shut, which is
 * why she has never really met Eugene the owl. She's a static decorative sprite embedded in the truck artwork
 * (not a walking character) with a slow, occasional blink animation.
 */

import { type NPC, type Position } from '../../types';
import { npcAssets, dialogueSpriteAssets } from '../../assets';
import { createStaticNPC } from './createNPC';
import { isBeachNight } from './beachHours';
import { EUGENE_QUEST_ID } from './forest/eugene';

/** Shella's NPC id - shared with the shop-counter click provider (shopCounters.ts). */
export const SHELLA_NPC_ID = 'shella';
export const SHELLA_ASLEEP_NPC_ID = 'shella_asleep';

/**
 * Create Shella, the summer-only food truck vendor on the Sea Side beach.
 *
 * Behaviour:
 * - Static (parked truck, not a walking character)
 * - Slow blink: eyes open for ~5s, closed briefly for ~250ms
 * - Only visible in summer
 * - No collision - she's background art, not an obstacle
 *
 * @param position Where to anchor the truck sprite on the seaSide map
 */
export function createShellaNPC(position: Position): NPC {
  return createStaticNPC({
    id: SHELLA_NPC_ID,
    name: 'Shella',
    position,
    sprite: npcAssets.shella_food_truck_1,
    portraitSprite: npcAssets.shella_portrait,
    dialogueExpressions: dialogueSpriteAssets.shella,
    scale: 7.0,
    collisionRadius: 0,
    // Deliberately tiny (not 0 - NPCManager's `npc.interactionRadius || radius` treats 0 as
    // falsy and falls back to the 1.5 default). Shella's shop is opened purely via the
    // exclusive click-rectangle in shopCounters.ts, not by walking close to her - the truck
    // sits near enough to the walkable sand that the default radius would otherwise trigger
    // NPCManager's "walk near an NPC" proximity radial menu (useInteractionController.ts),
    // which only surfaces her "Talk" interaction and conflicts with the click-based Talk/Buy
    // menu.
    interactionRadius: 0.01,
    states: {
      idle: {
        // Mostly open eyes, with a brief blink inserted periodically
        sprites: [...Array(20).fill(npcAssets.shella_food_truck_1), npcAssets.shella_food_truck_2],
        animationSpeed: 250, // 20 open frames (5s) + 1 closed frame (250ms)
      },
    },
    initialState: 'idle',
    visibilityConditions: {
      season: 'summer',
    },
    customVisibility: () => !isBeachNight(),
    dialogue: [
      {
        id: 'greeting',
        expression: 'default',
        text: "\"Welcome to the truck! I'm Shella — sea shells and ice cream, but only while the sun's out. Fancy a look at what I've got?\"",
        responses: [
          {
            text: "Who's that asleep on the rocks?",
            nextId: 'about_eugene',
            hiddenIfQuestStarted: EUGENE_QUEST_ID,
          },
          {
            text: "I haven't caught Eugene awake yet",
            nextId: 'eugene_reminder',
            requiredQuest: EUGENE_QUEST_ID,
            maxQuestStage: 1,
          },
          {
            text: 'I talked to Eugene!',
            nextId: 'eugene_news',
            requiredQuest: EUGENE_QUEST_ID,
            requiredQuestStage: 2,
            hiddenIfQuestCompleted: EUGENE_QUEST_ID,
          },
          {
            text: "How's Eugene?",
            nextId: 'eugene_friends',
            requiredQuest: EUGENE_QUEST_ID,
            requiredQuestStage: 3,
          },
        ],
      },
      {
        id: 'about_eugene',
        expression: 'default',
        text: "That's Eugene! We share this beach, and I hardly know him. He sleeps all day, and by the time he wakes up I'm fast asleep.",
        responses: [{ text: "Couldn't you wake him?", nextId: 'dont_wake_him' }],
      },
      {
        id: 'dont_wake_him',
        expression: 'serious',
        text: "Oh, I couldn't! He looks so comfy. But I do wonder what he's like. You could visit him at night, after nine. Would you find out for me?",
        responses: [
          {
            text: "I'll find out what he's like",
            nextId: 'eugene_accepted',
            startsQuest: EUGENE_QUEST_ID,
          },
          { text: 'Maybe another time' },
        ],
      },
      {
        id: 'eugene_accepted',
        expression: 'default',
        text: "Thank you! He'll be on his rock, just over there. Say hello from me, very quietly.",
      },
      {
        id: 'eugene_reminder',
        expression: 'default',
        text: 'No hurry! He wakes up after nine at night. Look for the straw hat.',
      },
      {
        id: 'eugene_news',
        expression: 'default',
        text: 'You did? Tell me everything! Is he grumpy? Is he terribly wise?',
        responses: [{ text: "He's just a chill owl", nextId: 'eugene_chill' }],
      },
      {
        id: 'eugene_chill',
        expression: 'default',
        text: '*She laughs so hard the bunting wobbles.* A chill owl! That is the best possible kind. Did he say anything else?',
        responses: [
          {
            text: "He's curious about you too. He wonders what makes you laugh",
            nextId: 'eugene_done',
            completesQuest: EUGENE_QUEST_ID,
            givesItems: [{ itemId: 'decoration_conch', quantity: 1 }],
          },
        ],
      },
      {
        id: 'eugene_done',
        expression: 'default',
        text: "He does? Oh, that's lovely. I'll leave a shell on his rock tonight. And here, this one is for you. It's my favourite: you can hear the sea in it.",
      },
      {
        id: 'eugene_friends',
        expression: 'default',
        text: "I found a feather on my counter this morning! We've still never been awake at the same time, but I think we're friends.",
      },
    ],
  });
}

/** Shella at night, asleep in her truck. The artwork is her blink, held. */
export function createShellaAsleepNPC(position: Position): NPC {
  return createStaticNPC({
    id: SHELLA_ASLEEP_NPC_ID,
    name: 'Shella',
    position,
    sprite: npcAssets.shella_food_truck_2,
    portraitSprite: npcAssets.shella_food_truck_2,
    scale: 7.0,
    collisionRadius: 0,
    interactionRadius: 0.01, // As above: reached by clicking the truck
    visibilityConditions: {
      season: 'summer',
    },
    customVisibility: isBeachNight,
    dialogue: [
      {
        id: 'greeting',
        text: '*Shella is fast asleep on her feet, elbows on the counter.* "…two scoops… mm… mind the seagull…" *Best come back in the morning.*',
      },
    ],
  });
}
