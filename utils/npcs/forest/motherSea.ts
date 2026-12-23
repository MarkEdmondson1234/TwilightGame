/**
 * Mother Sea NPC Factory Function
 */

import { type NPC, Direction, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { createStaticNPC } from '../createNPC';

/** Also her friendship save key, so do not rename it. */
export const MOTHER_SEA_NPC_ID = 'mother_sea';

/**
 * Create Mother Sea - the ancient spirit of the sea, who comes close to shore in winter.
 *
 * Winter only, so her dialogue has no lines for the other seasons. She stands in the
 * water at the Sea Side, sized for that map's 1.8x characterScale.
 *
 * @param position Centre of her sprite, out on the water
 */
export function createMotherSeaNPC(position: Position): NPC {
  return createStaticNPC({
    id: MOTHER_SEA_NPC_ID,
    name: 'Mother Sea',
    position,
    direction: Direction.Down,
    sprite: npcAssets.mother_sea_01,
    portraitSprite: npcAssets.mother_sea_portrait,
    scale: 3.5,
    collisionRadius: 0, // She is out on the water, where nobody can walk
    // Wide enough to reach her from the shore, short of the lower beach so that a click
    // there still means "walk"
    interactionRadius: 3.7,
    visibilityConditions: { season: 'winter' },
    glow: {
      color: 0x66ccff, // Soft ethereal blue
      radius: 4, // Large mystical aura
      dayIntensity: 0.1, // Very subtle during day
      nightIntensity: 0.4, // More visible at night
      pulseSpeed: 3000, // Slow, spiritual pulse (3 seconds)
    },
    states: {
      rising: {
        sprites: [npcAssets.mother_sea_01, npcAssets.mother_sea_02],
        animationSpeed: 1500,
      },
    },
    initialState: 'rising',
    dialogue: [
      {
        id: 'greeting',
        text: '*The winter sea stirs, and an ancient presence rises from its depths. Mother Sea regards you with eyes as deep as the ocean itself.*',
        timeOfDayText: {
          day: "*In the pale winter light, Mother Sea's form glitters with countless reflections. She seems to study you with patient wisdom.*",
          night:
            '*Under the stars, Mother Sea glows with an inner light. The cold sea reflects the heavens in her watery form.*',
        },
        weatherText: {
          rain: '*The rain falls gently around Mother Sea, each drop joining her form. She seems stronger, more present in the rain.*',
          fog: '*Mother Sea merges with the mist, her outline shimmering and shifting. She feels more spirit than form today.*',
          mist: '*The mist rises from the waves to embrace Mother Sea. Ancient and eternal, she speaks of times before memory.*',
        },
        responses: [
          { text: 'Bow respectfully.', nextId: 'blessing' },
          { text: 'Ask about the sea.', nextId: 'sea_wisdom' },
          { text: 'Listen quietly.', nextId: 'quiet_wisdom' },
        ],
      },
      {
        id: 'blessing',
        text: '"You honour the old ways, young one. Even in winter\'s cold, the sea endures. May you find strength in stillness and patience."',
      },
      {
        id: 'sea_wisdom',
        text: '"I was here before the first trees grew. My waters touch all the waters of the world - every river, every lake, every tear and every rainfall."',
        responses: [
          { text: 'Ask why she comes in winter.', nextId: 'winter_wisdom' },
          { text: 'Thank her and take your leave.' },
        ],
      },
      {
        id: 'winter_wisdom',
        text: '"In summer this shore is full of laughter, and I am happy to listen from far out. In winter it grows quiet, so I come close. Nobody should have to be alone in the cold, young one."',
      },
      {
        id: 'quiet_wisdom',
        text: '*Mother Sea smiles at your silence. The winter world is hushed. You hear the gentle lap of water against the shore, and something deeper - a heartbeat as old as the world itself.*',
      },
    ],
    friendshipConfig: {
      canBefriend: true,
      startingPoints: 100,
    },
  });
}
