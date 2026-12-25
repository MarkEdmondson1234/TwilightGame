/**
 * The game's shop and conversation screens on their own, filled with awkward
 * content, for run.mjs to measure. Dev server only: open
 * /TwilightGame/scripts/ui-check/index.html?scene=chat-long to look at one.
 */
import React, { useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/global.css';
import AIControls from '../../components/dialogue/AIControls';
import DialogueChatHistory from '../../components/dialogue/DialogueChatHistory';
import DialogueFrame from '../../components/dialogue/DialogueFrame';
import UnifiedDialogueBox from '../../components/dialogue/UnifiedDialogueBox';
import { ReportProblemForm } from '../../components/ReportProblem';
import ShopUI from '../../components/ShopUI';
import { npcAssets } from '../../assets';
import { ITEMS } from '../../data/items';
import { MR_BERNARDS_SHOP_ID, NIGELS_SHOP_ID } from '../../data/shopIds';
import { MAGIC_SHOP_ID } from '../../maps/magicShopId';
import { createStaticNPC } from '../../utils/npcs/createNPC';
import { createShellaNPC } from '../../utils/npcs/seaSideNPCs';

const PLAYER = '/TwilightGame/assets-optimized/character1/base/down_0.png';
const noop = () => {};

const longNPC = createStaticNPC({
  id: 'ui_check_long',
  name: 'The King of All the Fairies',
  position: { x: 0, y: 0 },
  sprite: npcAssets.eugene_awake_1,
  dialogue: [
    {
      id: 'greeting',
      text: 'Good evening, traveller. You have come a very long way through the deep forest to find me, past the old ruins and the whispering lake, and I dare say your feet are sore. Sit down. There is honey cake, and there are stories, and neither will run out before the morning. What would you like to know?',
      responses: [
        'Who are you?',
        'What is this place, and how long have you lived here?',
        'Could you tell me about the bluebells that only open at night?',
        "I'm looking for someone who can help me with a very old recipe",
        'Is there any honey cake left?',
        'I should be getting home before it gets dark',
        'Goodbye',
      ].map((text) => ({ text })),
    },
  ],
});

function AIScene({ typing }: { typing: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    role: (i % 2 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: i % 2 ? 'What do you do all day?' : longNPC.dialogue[0].text,
  }));
  return (
    <DialogueFrame npcName="Mum" npcSprite={longNPC.sprite} playerSprite={PLAYER} onClose={noop}>
      <DialogueChatHistory
        messages={messages}
        scrollRef={scrollRef}
        onScroll={noop}
        npcName="Mum"
        playerName="Traveller"
        isLoading={false}
      />
      <AIControls
        suggestions={[
          'Tell me about the village when you were young',
          'What should I plant this season?',
          'Can you teach me to bake?',
        ]}
        isLoading={false}
        isStreaming={false}
        showCustomInput={typing}
        inputText=""
        pendingSendToBed={false}
        onSendMessage={noop}
        onToggleCustomInput={noop}
        onInputChange={noop}
        onSwitchToScripted={noop}
        onClose={noop}
      />
    </DialogueFrame>
  );
}

const bag = Object.keys(ITEMS)
  .filter((_, i) => i % 9 === 0)
  .slice(0, 40)
  .map((itemId, i) => ({ itemId, quantity: 1 + ((i * 7) % 99) }));
const shop = (shopId: string, playerInventory = bag) => (
  <ShopUI
    isOpen
    shopId={shopId}
    onClose={noop}
    playerGold={12345}
    playerInventory={playerInventory}
    onTransaction={noop}
  />
);
const chat = (npc: typeof longNPC) => (
  <UnifiedDialogueBox npc={npc} playerSprite={PLAYER} onClose={noop} />
);

/** A picture the shape of this screen, as the game would take it. */
const reportPicture = async () => {
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#4a7c4a';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg'));
};
const pictureTaken = reportPicture();

const SCENES: Record<string, () => React.ReactNode> = {
  'chat-short': () => chat(createShellaNPC({ x: 0, y: 0 })),
  'chat-long': () => chat(longNPC),
  'chat-ai': () => <AIScene typing={false} />,
  'chat-ai-typing': () => <AIScene typing />,
  'shop-general': () => shop('shop'),
  'shop-mushra': () => shop('mushras_shop'),
  'shop-shella': () => shop('seaSide'),
  'shop-nigel': () => shop(NIGELS_SHOP_ID, []),
  'shop-bernards': () => shop(MR_BERNARDS_SHOP_ID),
  'shop-magic': () => shop(MAGIC_SHOP_ID),
  'report-problem': () => <ReportProblemForm picture={pictureTaken} onClose={noop} />,
};

const scene = new URLSearchParams(location.search).get('scene') ?? 'chat-short';
document.body.style.background = '#7a9a6a';
createRoot(document.getElementById('root')!).render(SCENES[scene]());
