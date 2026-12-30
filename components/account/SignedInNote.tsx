/**
 * Says on the title screen whether the player is signed in. "Continue" shows the
 * character saved on this device, which people took to mean they were.
 */
import React, { useEffect, useState } from 'react';
import { getAuthService, whenFirebaseSettled, type AuthState } from '../../firebase/safe';
import { sunholoAuthUrl } from '../../firebase/sunholoAuth';

function words({ user, mustSignInAgain }: AuthState): string {
  if (!user) return 'Not signed in. This game is saved on this device only.';
  if (user.isAnonymous) return 'Playing as a guest, not signed in';
  if (mustSignInAgain) return 'Please sign in again';
  return `Signed in as ${user.displayName || user.email || 'a player'}`;
}

const SignedInNote: React.FC = () => {
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!sunholoAuthUrl()) return;
    let gone = false;
    let stop: (() => void) | undefined;
    void whenFirebaseSettled().then((loaded) => {
      if (gone || !loaded) return;
      stop = getAuthService().onAuthStateChange((state) => {
        if (!state.isLoading) setNote(words(state));
      });
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return note ? (
    <p role="status" className="px-4 text-sm text-center text-amber-100">
      {note}
    </p>
  ) : null;
};

export default SignedInNote;
