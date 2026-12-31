import { useHomeScreenTip } from '../hooks/useHomeScreenTip';
import { TOUCH_HUD_SIZE_PX } from '../utils/touchLayout';
import { Z_HUD } from '../zIndex';

export default function HomeScreenCard({ active, height }: { active: boolean; height: number }) {
  const { showing, dismiss } = useHomeScreenTip(active, height);
  if (!showing) return null;

  return (
    <aside
      data-game-ui
      aria-label="More room to play"
      className="fixed left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-xl border-2 border-amber-800 bg-amber-50 p-3 text-sm text-amber-950 shadow-lg"
      style={{ zIndex: Z_HUD + 1, width: 'min(380px, 90vw)', maxHeight: '90dvh', overflowY: 'auto' }}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <p>
        <strong>Want more room to play?</strong> In Safari or Chrome, tap <b>Share</b>, then{' '}
        <b>Add to Home Screen</b>. Tap Add, then open the game from its new icon.
      </p>
      <button
        type="button"
        className="shrink-0 rounded-lg bg-amber-900 px-3 font-bold text-white"
        style={{ minHeight: TOUCH_HUD_SIZE_PX }}
        onClick={dismiss}
      >
        Got it
      </button>
    </aside>
  );
}
