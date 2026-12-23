/**
 * Nigel the bat — NPC Factory Functions
 *
 * A tool pedlar in a red waistcoat who wears his stock on the inside of his
 * wings. He keeps to the first cave, near the way in, and comes out to the
 * village at night. That is two NPC entries, one per map, of which exactly one
 * is visible at any time.
 *
 * He waits wrapped up in his wings, looking about and blinking, and opens them
 * to show his tools when the player is near.
 */

import { type NPC, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { TimeManager, TimeOfDay } from '../../TimeManager';
import { createStaticNPC } from '../createNPC';

export const NIGEL_CAVE_ID = 'nigel';
export const NIGEL_VILLAGE_ID = 'nigel_night';
/** Choosing this reply opens his shop — see utils/dialogueHandlers.ts */
export const NIGEL_SHOP_NODE = 'nigel_shop';

/** Wrapped in his wings: look one way, blink, look the other way, blink */
const WAITING_FRAME_MS = 250;
const waitingFrames = [
  ...Array<string>(14).fill(npcAssets.nigel_waiting_1),
  npcAssets.nigel_waiting_blink,
  ...Array<string>(14).fill(npcAssets.nigel_waiting_2),
  npcAssets.nigel_waiting_blink,
];

/** Wings open: show the left side, then the right */
const SELLING_FRAME_MS = 1000;
const sellingFrames = [
  npcAssets.nigel_left_1,
  npcAssets.nigel_left_2,
  npcAssets.nigel_left_1,
  npcAssets.nigel_right_1,
  npcAssets.nigel_right_2,
  npcAssets.nigel_right_1,
];

/** Close enough to be a customer, in tiles */
const NEAR = 3;

/** visibilityConditions only knows 'day' and 'night'; he would vanish at dawn and dusk. */
const isNight = () => TimeManager.getCurrentTime().timeOfDay === TimeOfDay.NIGHT;

function createNigel(
  id: string,
  position: Position,
  isHere: () => boolean,
  greeting: string,
  about: { question: string; answer: string }
): NPC {
  return createStaticNPC({
    id,
    name: 'Nigel',
    position,
    sprite: npcAssets.nigel_waiting_1,
    portraitSprite: npcAssets.nigel_portrait,
    noFlip: true, // Both sides are drawn; mirroring would undo that
    customVisibility: isHere,
    // A dark bat in a dark cave: without a lantern's worth of light nobody finds him
    glow: { color: 0xffc070, radius: 2, dayIntensity: 0.2, nightIntensity: 0.2 },
    initialState: 'waiting',
    states: {
      waiting: {
        sprites: waitingFrames,
        animationSpeed: WAITING_FRAME_MS,
        proximityTrigger: {
          radius: NEAR,
          triggerState: 'selling',
          recoveryRadius: NEAR + 0.5,
          recoveryState: 'waiting',
        },
      },
      selling: { sprites: sellingFrames, animationSpeed: SELLING_FRAME_MS },
    },
    dialogue: [
      {
        id: 'greeting',
        text: greeting,
        responses: [
          { text: 'Show me your tools', nextId: NIGEL_SHOP_NODE },
          { text: 'Do you keep them all in your wings?', nextId: 'wings' },
          { text: about.question, nextId: 'about' },
        ],
      },
      { id: NIGEL_SHOP_NODE, text: 'Feast your eyes!' },
      {
        id: 'wings',
        text: 'Best pockets anywhere! The only trouble is flying. I tried it once with the big hammer in and went round in circles until teatime.',
        responses: [{ text: 'Show me your tools', nextId: NIGEL_SHOP_NODE }],
      },
      {
        id: 'about',
        text: about.answer,
        responses: [{ text: 'Show me your tools', nextId: NIGEL_SHOP_NODE }],
      },
    ],
  });
}

/** Nigel at home in the cave, whenever it is not night. */
export function createNigelNPC(position: Position): NPC {
  return createNigel(
    NIGEL_CAVE_ID,
    position,
    () => !isNight(),
    'Psst! Over here! Nigel is the name, and tools are the game. *He opens one wing with a flourish.* See anything you fancy?',
    {
      question: 'Do you live in here?',
      answer:
        "I do! It's lovely and dark, and the echoes are splendid company. Come and find me in the village at night, when that dreadful sun has gone to bed.",
    }
  );
}

/** Nigel out in the village, at night only. */
export function createNigelNightNPC(position: Position): NPC {
  return createNigel(
    NIGEL_VILLAGE_ID,
    position,
    isNight,
    "Good evening! Lovely and dark, isn't it? *He opens one wing with a flourish.* Nigel's tools, fresh from the cave. See anything you fancy?",
    {
      question: 'Where do you go in the daytime?',
      answer:
        'Back into the cave, just inside the entrance. Far too bright out here! Pop in if you need a tool before bedtime. My bedtime, I mean. Breakfast, to you.',
    }
  );
}
