/**
 * PresenceIndicator — "2 friends here".
 *
 * Small enough to ignore and useful enough to glance at: it tells you whether
 * anyone else is in this map before you have spotted them behind a tree.
 * Renders nothing at all when you are alone, so single-player is untouched.
 */

import React from 'react';
import { Z_PRESENCE_INDICATOR, zClass } from '../zIndex';
import { presenceIndicatorTopPx, type TouchLayoutTier } from '../utils/touchLayout';

interface PresenceIndicatorProps {
  count: number;
  names: string[];
  /** Smaller layout for short screens */
  compact?: boolean;
  isTouchDevice?: boolean;
  touchTier?: TouchLayoutTier;
}

const PresenceIndicator: React.FC<PresenceIndicatorProps> = ({
  count,
  names,
  compact = false,
  isTouchDevice,
  touchTier = 'regular',
}) => {
  if (count <= 0) return null;

  const onTouch = isTouchDevice ?? compact;
  const topPx = presenceIndicatorTopPx(onTouch, touchTier);
  const useCompactPill = compact || onTouch;
  const label = count === 1 ? '1 friend here' : `${count} friends here`;

  return (
    <div
      className={`pointer-events-none fixed left-1/2 -translate-x-1/2 ${zClass(Z_PRESENCE_INDICATOR)}`}
      style={{ top: onTouch ? `calc(${topPx}px + env(safe-area-inset-top, 0px))` : `${topPx}px` }}
      title={names.join(', ')}
    >
      <div
        className={`flex items-center gap-1.5 rounded-full border border-amber-200/50 bg-stone-800/75 text-amber-50 shadow-md whitespace-nowrap ${
          useCompactPill ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
        }`}
      >
        <span aria-hidden="true">🧑‍🤝‍🧑</span>
        <span>{label}</span>
      </div>
    </div>
  );
};

// Memoised: always mounted, and App commits ~10 times a second while the player walks (PERFORMANCE_MOBILE_PLAN.md §5 M10).
export default React.memo(PresenceIndicator);
