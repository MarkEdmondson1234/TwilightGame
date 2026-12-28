/**
 * Mr Acorn, the travelling salesman — NPC Factory Function
 *
 * Calls at the village every few days (utils/mrAcornVisits.ts) with goods that
 * are hard to come by, and pays well for yours (data/mrAcornStock.ts).
 *
 * He is drawn on the player's own scale, so the usual size makes him, pack and
 * all, as tall as the player.
 */
import { npcAssets } from '../../assets';
import { type NPC, type Position } from '../../types';
import { isMrAcornHere } from '../mrAcornVisits';
import { createStaticNPC } from './createNPC';

export const MR_ACORN_SHOP_NODE = 'mr_acorn_shop';

/** Stands a while, then blinks twice as he rings his bell. */
const { mr_acorn_01: standing, mr_acorn_02: blinking } = npcAssets;
const waiting = [...Array<string>(10).fill(standing), blinking, standing, blinking];

const showGoods = { text: 'Let us trade', nextId: MR_ACORN_SHOP_NODE };

export function createMrAcornNPC(position: Position): NPC {
  return createStaticNPC({
    id: 'mr_acorn',
    name: 'Mr Acorn',
    position,
    sprite: standing,
    portraitSprite: standing,
    states: { waiting: { sprites: waiting } },
    initialState: 'waiting',
    customVisibility: isMrAcornHere,
    dialogue: [
      {
        id: 'greeting',
        text: 'Good day, good day! Mr Acorn, purveyor of the hard to find. I have come a long way with a heavy pack. What can I tempt you with?',
        responses: [
          showGoods,
          { text: 'Do you buy things too?', nextId: 'buying' },
          { text: 'Will you be here long?', nextId: 'visits' },
          { text: 'Where do you find it all?', nextId: 'travels' },
        ],
      },
      { id: MR_ACORN_SHOP_NODE, text: 'Have a good rummage!' },
      {
        id: 'buying',
        text: 'I certainly do, and I pay better than any shop hereabouts. Good vegetables and home cooking fetch a fortune where I am going next.',
        responses: [showGoods],
      },
      {
        id: 'visits',
        text: 'Two days, and then the road calls. Three days after that I am back again, always with something different in the pack.',
        responses: [showGoods],
      },
      {
        id: 'travels',
        text: 'Here and there! There is a bear in the forest who finds the most splendid truffles. Lovely manners, and there is always tea.',
        responses: [showGoods],
      },
    ],
  });
}
