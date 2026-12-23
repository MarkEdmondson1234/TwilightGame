/**
 * Eugene the Owl — NPC Factory Function
 *
 * A straw-hatted owl who sleeps through daylight and wakes after dark.
 * The artwork arrives as two time-of-day sets (asleep with drifting Z's,
 * awake with an occasional blink), so Eugene is two NPC entries sharing
 * one perch, of which exactly one is visible at any hour. (Not
 * visibilityConditions.timeOfDay: that knows only 'day' and 'night', so he
 * vanished at dawn and dusk.)
 *
 * He lives on the beach beside Shella, who is asleep whenever he is awake — see
 * data/eventChains/eugene_and_shella.yaml.
 */

import { type NPC, Direction, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { createStaticNPC } from '../createNPC';
import { isBeachNight } from '../beachHours';

export const EUGENE_QUEST_ID = 'eugene_and_shella';

/**
 * Create Eugene, asleep in the daylight (visible during the day only).
 *
 * @param id Unique ID for this Eugene
 * @param position Perch position
 * @param name Optional name (defaults to "Eugene")
 */
export function createEugeneNPC(id: string, position: Position, name: string = 'Eugene'): NPC {
  return createStaticNPC({
    id,
    name,
    position,
    direction: Direction.Down,
    sprite: npcAssets.eugene_asleep_1,
    portraitSprite: npcAssets.eugene_portrait,
    interactionRadius: 1.5,
    initialState: 'sleeping',
    states: {
      sleeping: {
        sprites: [npcAssets.eugene_asleep_1, npcAssets.eugene_asleep_2],
        animationSpeed: 1600, // Slow doze — the little Z's drift between two spots
      },
    },
    customVisibility: () => !isBeachNight(), // Owls sleep through the sun
    dialogue: [
      {
        id: 'greeting',
        text: '*Eugene dozes on his perch, straw hat tipping over his eyes. He murmurs:* "mm… whoo… five more minutes…"',
      },
      {
        id: 'still_asleep',
        text: '*He nestles deeper into his feathers. Talking to a sleeping owl is a quiet hobby, but a pleasant one.*',
      },
    ],
  });
}

/**
 * Create Eugene, awake at night (visible at night only).
 *
 * @param id Unique ID for this Eugene
 * @param position Perch position (same spot as his daytime self)
 * @param name Optional name (defaults to "Eugene")
 */
export function createEugeneNightNPC(id: string, position: Position, name: string = 'Eugene'): NPC {
  return createStaticNPC({
    id,
    name,
    position,
    direction: Direction.Down,
    sprite: npcAssets.eugene_awake_1,
    portraitSprite: npcAssets.eugene_awake_1,
    interactionRadius: 1.5,
    initialState: 'perched',
    states: {
      perched: {
        // awake_1 listed twice so the blink is brief: open, open, blink.
        sprites: [npcAssets.eugene_awake_1, npcAssets.eugene_awake_1, npcAssets.eugene_awake_2],
        animationSpeed: 900,
      },
    },
    customVisibility: isBeachNight,
    dialogue: [
      {
        id: 'greeting',
        text: "Whoo's there? Oh, hello. I'm Eugene. Pull up a rock. No rush.",
        responses: [
          {
            text: "Shella would like to know what you're like",
            nextId: 'about_me',
            requiredQuest: EUGENE_QUEST_ID,
            maxQuestStage: 1,
          },
          { text: 'What do you do all night?', nextId: 'night_life' },
          {
            text: 'Shella says hello',
            nextId: 'shella_hello',
            requiredQuest: EUGENE_QUEST_ID,
            requiredQuestStage: 3,
          },
        ],
      },
      {
        id: 'night_life',
        text: 'Oh, this and that. I watch the moon. I listen to the waves. Sometimes I tidy a feather. Then I have a little rest, because that is a lot for one night.',
      },
      {
        id: 'about_me',
        text: "Shella? From the ice cream truck? *He blinks, slowly.* Well now. There's not much to tell. I like the moon, the sea and a comfy rock. Nothing much bothers me.",
        responses: [{ text: 'Do you ever wonder about her?', nextId: 'about_shella' }],
      },
      {
        id: 'about_shella',
        text: "All the time. She's fast asleep when I wake up. But she leaves the bunting out, and it flutters, and I think: that's somebody cheerful. What makes her laugh, I wonder?",
        responses: [
          {
            text: "I'll tell her you asked",
            nextId: 'thanks',
            setsQuestStage: { questId: EUGENE_QUEST_ID, stage: 2 },
          },
        ],
      },
      {
        id: 'thanks',
        text: "That's kind. Whenever you like. The sea's not going anywhere, and neither am I.",
      },
      {
        id: 'shella_hello',
        text: '*He looks at the sleeping truck for a long, happy moment.* She left me a shell on my rock, you know. I left her a feather. We are getting on splendidly.',
      },
    ],
  });
}
