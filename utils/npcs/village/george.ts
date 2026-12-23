/**
 * George the bat — NPC Factory Function
 *
 * A tool pedlar in a red waistcoat who wears his stock on the inside of his
 * wings. The artwork is two poses facing left and two facing right, so he turns
 * from side to side, opening one wing and then the other.
 */

import { type NPC, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { createStaticNPC } from '../createNPC';

/** How long George shows off one side before turning to the other */
const TURN_MS = 6000;
const WING_MS = 1000;

export function createGeorgeNPC(id: string, position: Position, name: string = 'George'): NPC {
  return createStaticNPC({
    id,
    name,
    position,
    sprite: npcAssets.george_left_1,
    portraitSprite: npcAssets.george_portrait,
    noFlip: true, // Both sides are drawn; mirroring would undo that
    initialState: 'showingLeft',
    states: {
      showingLeft: {
        sprites: [npcAssets.george_left_1, npcAssets.george_left_2],
        animationSpeed: WING_MS,
        duration: TURN_MS,
        nextState: 'showingRight',
      },
      showingRight: {
        sprites: [npcAssets.george_right_1, npcAssets.george_right_2],
        animationSpeed: WING_MS,
        duration: TURN_MS,
        nextState: 'showingLeft',
      },
    },
    dialogue: [
      {
        id: 'greeting',
        text: 'Psst! Over here! George is the name, and tools are the game. *He opens one wing with a flourish.* Hammers, nails, a very fine pickaxe…',
        responses: [
          { text: 'Do you keep them all in your wings?', nextId: 'wings' },
          { text: 'Have you been down the mine?', nextId: 'mine' },
        ],
      },
      {
        id: 'wings',
        text: 'Best pockets in the village! The only trouble is flying. I tried it once with the big hammer in and went round in circles until teatime.',
      },
      {
        id: 'mine',
        text: "Every evening! It's lovely and dark, and the echoes are splendid company. Mind your head on the way in. I hang upside down, so I only ever bump my feet.",
      },
    ],
  });
}
