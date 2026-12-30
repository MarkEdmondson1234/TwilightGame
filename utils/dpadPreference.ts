/**
 * dpadPreference — whether the player has tucked the touch D-pad away.
 *
 * Tapping the ground already walks the player there, so on a small phone the
 * pad is the largest thing on screen and not the only way to move. The choice
 * is a per-device convenience, so it lives in localStorage (not the save): a
 * child who hides it on a phone still sees it on the family iPad.
 *
 * Several places need it at once — the controls, the quick bar (which slides
 * left into the freed space), the touch action menu and the camera overscroll
 * (utils/touchLayout.ts) — so it is a tiny external store read through
 * `useDpadHidden()`, not state threaded through App.
 */
import { useSyncExternalStore } from 'react';
import type { TouchLayoutTier } from './touchLayout';

export const DPAD_HIDDEN_STORAGE_KEY = 'twilight.touch.dpadHidden';

const listeners = new Set<() => void>();

function read(): boolean | null {
  try {
    const stored = window.localStorage.getItem(DPAD_HIDDEN_STORAGE_KEY);
    return stored === null ? null : stored === '1';
  } catch {
    return null;
  }
}

let hidden = read();

export function isDpadHidden(tier: TouchLayoutTier = 'regular'): boolean {
  return hidden ?? tier === 'tiny';
}

const HINT_KEY = 'twilight.tip.tapToWalk';

/** Called once the world is playable. An explicit choice means the player knows the controls. */
export function takeMovementHint(tier: TouchLayoutTier): boolean {
  if (tier !== 'tiny' || hidden !== null) return false;
  try {
    if (window.localStorage.getItem(HINT_KEY)) return false;
    window.localStorage.setItem(HINT_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function setDpadHidden(next: boolean): void {
  if (next === hidden) return;
  hidden = next;
  try {
    window.localStorage.setItem(DPAD_HIDDEN_STORAGE_KEY, next ? '1' : '0');
  } catch {
    // Private mode or blocked storage: the choice still holds for this session.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDpadHidden(tier: TouchLayoutTier): boolean {
  return useSyncExternalStore(subscribe, () => isDpadHidden(tier), () => false);
}
