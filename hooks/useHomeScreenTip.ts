import { useState } from 'react';
import { isStandalone } from '../utils/homeScreen';

const SHOWN_KEY = 'twilight.tip.homeScreen';

/** Below this height a browser's toolbars cost a real share of the screen. */
const SHORT_SCREEN_PX = 400;

/**
 * Whether to suggest adding the game to the Home Screen: an iPhone or iPad
 * browser tab (not already the installed app) on a short screen. Chrome on iOS
 * cannot go full screen, and its toolbars took a small iPhone's landscape view
 * down to 568x260 in production; installed, the same phone gets 568x320.
 */
export function shouldSuggestHomeScreen(env: {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  standalone: boolean;
  viewportHeight: number;
}): boolean {
  const isIOS =
    /iPhone|iPad|iPod/.test(env.userAgent) ||
    (env.platform === 'MacIntel' && env.maxTouchPoints > 1);
  return isIOS && !env.standalone && env.viewportHeight < SHORT_SCREEN_PX;
}

/** Dismissal is a browser preference, shared by characters on this device. */
export function useHomeScreenTip() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return !!window.localStorage.getItem(SHOWN_KEY);
    } catch {
      return true;
    }
  });

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(SHOWN_KEY, '1');
    } catch {
      // The card still closes if storage becomes unavailable.
    }
  }

  const showing = !dismissed && shouldSuggestHomeScreen({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
    viewportHeight: window.innerHeight,
  });
  return { showing, dismiss };
}
