/**
 * Mr Bernards, the travelling salesman — NPC Factory Function
 *
 * Calls at the village every few days (utils/mrBernardsVisits.ts) with goods that
 * are hard to come by, and pays well for yours (data/mrBernardsStock.ts).
 *
 * His picture is a stand-in until he is drawn: replace the file, keep its name.
 */
import { npcAssets } from '../../assets';
import { type NPC, type Position } from '../../types';
import { isMrBernardsHere } from '../mrBernardsVisits';
import { createStaticNPC } from './createNPC';

export const MR_BERNARDS_SHOP_NODE = 'mr_bernards_shop';

const showGoods = { text: 'Let us trade', nextId: MR_BERNARDS_SHOP_NODE };

export function createMrBernardsNPC(position: Position): NPC {
  return createStaticNPC({
    id: 'mr_bernards',
    name: 'Mr Bernards',
    position,
    sprite: npcAssets.mr_bernards,
    portraitSprite: npcAssets.mr_bernards,
    customVisibility: isMrBernardsHere,
    dialogue: [
      {
        id: 'greeting',
        text: 'Good day, good day! Mr Bernards, purveyor of the hard to find. I have come a long way with a heavy pack. What can I tempt you with?',
        responses: [
          showGoods,
          { text: 'Do you buy things too?', nextId: 'buying' },
          { text: 'Will you be here long?', nextId: 'visits' },
          { text: 'Where do you find it all?', nextId: 'travels' },
        ],
      },
      { id: MR_BERNARDS_SHOP_NODE, text: 'Have a good rummage!' },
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
