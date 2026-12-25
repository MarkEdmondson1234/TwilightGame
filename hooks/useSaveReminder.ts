import { useCallback, useEffect, useState } from 'react';
import { TIMING } from '../constants';
import { getAuthService, safeInitializeFirebase } from '../firebase/safe';
import { eventBus, GameEvent } from '../utils/EventBus';

export const SAVE_REMINDER_SNOOZE_KEY = 'twilight.saveReminder.snoozedUntil';

/** The first things a new player would be sorry to lose. */
const WORTH_SAVING = new Set(['gardening', 'cooking']);

function isSnoozed(): boolean {
  try {
    return Date.now() < Number(window.localStorage.getItem(SAVE_REMINDER_SNOOZE_KEY) ?? 0);
  } catch {
    return false;
  }
}

/**
 * Whether to suggest an account: a signed-out player's game lives in this one
 * browser, and iOS deletes a site's storage after seven days without a visit.
 * Raised by a harvest or a cooked dish, so there is something to keep, and never
 * when accounts are unavailable. Guests are left alone: the account screen
 * already tells them, and offers no sign-up until they sign out.
 *
 * On any device, it also asks a player whose old sign-in no longer lets them
 * share (firebase/guestAccess.ts) to sign in again. Nothing else tells them:
 * they look signed in, and simply play alone.
 */
export function useSaveReminder(enabled: boolean) {
  const [due, setDue] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [signInAgain, setSignInAgain] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void safeInitializeFirebase().then((ready) => {
      if (cancelled || !ready) return;
      unsubscribe = getAuthService().onAuthStateChange((state) => {
        // While the session is being restored, "no user" does not mean signed out.
        setSignedOut(!state.isLoading && !state.isAuthenticated);
        setSignInAgain(state.mustSignInAgain === true);
      });
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(
    () =>
      eventBus.on(GameEvent.PLAYER_MILESTONE, ({ milestoneId }) => {
        if (WORTH_SAVING.has(milestoneId) && !isSnoozed()) setDue(true);
      }),
    []
  );

  const dismiss = useCallback(() => {
    if (signInAgain) return setSignInAgain(false); // Until the next visit
    setDue(false);
    try {
      window.localStorage.setItem(
        SAVE_REMINDER_SNOOZE_KEY,
        String(Date.now() + TIMING.SAVE_REMINDER_SNOOZE_MS)
      );
    } catch {
      // Storage blocked: it may come back after the next harvest.
    }
  }, [signInAgain]);

  return { showing: signInAgain || (enabled && due && signedOut), signInAgain, dismiss };
}
