/**
 * DialogueFrame - the conversation screen: both characters, and the painted box
 * holding a header (name, leave) above the conversation.
 *
 * Everything in the box is ordinary flow layout (src/styles/dialogue.css). Do
 * not place anything over the artwork by percentages: that is what used to
 * drift out of line at every size but one. `node scripts/ui-check/run.mjs`
 * measures it on eight screens.
 */

import React, { useState } from 'react';
import { useTouchDevice } from '../../hooks/useTouchDevice';
import { getTouchLayoutTier } from '../../utils/touchLayout';
import { useMenuViewport } from '../../hooks/useMenuViewport';
import '../../src/styles/dialogue.css';
import PaintedPanel, { WoodenSign } from '../PaintedPanel';
import FacePortrait from './FacePortrait';
import { DialogueHeaderSlot } from './dialogueHeaderSlot';
import { Z_DIALOGUE, zClass } from '../../zIndex';

interface DialogueFrameProps {
  npcName: string;
  npcSprite: string;
  playerSprite: string;
  nameExtra?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

const DialogueFrame: React.FC<DialogueFrameProps> = ({
  npcName,
  npcSprite,
  playerSprite,
  nameExtra,
  onClose,
  children,
}) => {
  const isTouchDevice = useTouchDevice();
  const viewport = useMenuViewport();
  const tinyLandscape =
    isTouchDevice && viewport.width > viewport.height && getTouchLayoutTier(viewport.height) === 'tiny';
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  return (
    <div
      className={`dialogue-screen fixed inset-0 ${zClass(Z_DIALOGUE)}`}
      // Follows the on-screen keyboard
      style={isTouchDevice ? viewport : undefined}
      data-touch={isTouchDevice || undefined}
      role="dialog"
      aria-modal="true"
      aria-label={`Conversation with ${npcName}`}
      data-game-ui="true"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <img src={playerSprite} alt="You" className="dialogue-character dialogue-character-you" />
      <img src={npcSprite} alt={npcName} className="dialogue-character dialogue-character-them" />

      <PaintedPanel data-dialogue-panel className="dialogue-panel">
        <header className="dialogue-header">
          <WoodenSign>
            <span>
              {npcName}
              {nameExtra}
            </span>
          </WoodenSign>
          {/* Shown when the screen is too short for the characters above (issue #157) */}
          {!tinyLandscape && <FacePortrait src={npcSprite} />}
          <div ref={setHeaderSlot} className="dialogue-header-actions" />
          <button
            className="dialogue-header-button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
          >
            Leave
          </button>
        </header>
        <DialogueHeaderSlot.Provider value={headerSlot}>
          <div data-dialogue-content className="dialogue-content" data-tiny={tinyLandscape || undefined}>
            {tinyLandscape && <FacePortrait src={npcSprite} />}
            {children}
          </div>
        </DialogueHeaderSlot.Provider>
      </PaintedPanel>
    </div>
  );
};

export default DialogueFrame;
