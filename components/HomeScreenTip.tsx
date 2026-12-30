import React from 'react';
import { useHomeScreenTip } from '../hooks/useHomeScreenTip';
import { Z_QUEST_GUIDANCE_RAISED } from '../zIndex';

export default function HomeScreenTip() {
  const { showing, dismiss } = useHomeScreenTip();
  if (!showing) return null;

  return (
    <section
      aria-label="More room to play"
      data-game-ui="true"
      className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl border-2 border-amber-800 bg-amber-50 p-3 text-center text-sm text-amber-950 shadow-lg"
      style={{ zIndex: Z_QUEST_GUIDANCE_RAISED, width: 'min(90vw, 340px)', maxHeight: '90dvh', overflowY: 'auto' }}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <strong>More room to play</strong>
      <p>
        In Safari or Chrome, tap <b>Share</b>, then <b>Add to Home Screen</b>.
        Tap Add and open the game from its new icon to play full screen.
      </p>
      <button
        type="button"
        className="mt-2 min-h-11 rounded-lg bg-amber-900 px-6 text-white"
        onClick={dismiss}
      >
        Got it
      </button>
    </section>
  );
}
