/**
 * The signed-out half of the account screen.
 *
 * With Sunholo sign-in set up, "Sign in" leaves for its page, where children use
 * a username and grown-ups an email. Without it, Google as before. There is no
 * email form: Firebase's email sign-in is off, so it could only ever fail.
 */

import React, { useEffect, useRef, useState } from 'react';
import { getAuthService, getSyncManager } from '../../firebase/safe';
import {
  askedToSignInAs,
  clearSignInRequest,
  isAskedToSignIn,
  isReturningFromSignIn,
  startSignIn,
  type SignInOptions,
  sunholoAuthUrl,
} from '../../firebase/sunholoAuth';
import { gameState } from '../../GameState';
import { reportError } from '../../utils/errorReporting';

export interface AccountColours {
  parchment: string;
  parchmentDark: string;
  parchmentDarker: string;
  wood: string;
  text: string;
  textLight: string;
}

const BUTTON =
  'w-full min-h-12 px-4 py-2 font-serif font-semibold rounded transition-all hover:brightness-110 disabled:opacity-50';

interface SignInButtonProps {
  colours: AccountColours;
  onError: (message: string) => void;
}

export const SunholoSignInButton: React.FC<SignInButtonProps> = ({ colours, onError }) => {
  const [leaving, setLeaving] = useState(false);
  const signIn = async (options: SignInOptions = {}) => {
    setLeaving(true);
    onError('');
    try {
      const address = await startSignIn(options);
      // The page is about to go: a guest's last minute must not go with it.
      gameState.flushSave();
      await getSyncManager().syncBeforeSignOut();
      window.location.assign(address);
    } catch (error: unknown) {
      setLeaving(false);
      onError('Could not open the sign-in page. Please try again.');
      reportError(error, 'auth', { action: 'startSunholoSignIn' });
    }
  };

  // Someone who followed a mailed link has signed in to the service, but not to
  // the game; a personal link is there to sign in with. Go on for them, unless this browser has a player already.
  const signInRef = useRef(signIn);
  signInRef.current = signIn;
  useEffect(() => {
    if (!isAskedToSignIn()) return;
    return getAuthService().onAuthStateChange(({ user, isLoading, mustSignInAgain }) => {
      if (isLoading || !isAskedToSignIn()) return;
      const name = askedToSignInAs();
      clearSignInRequest();
      if (!user || user.isAnonymous || mustSignInAgain) {
        // A personal link always asks: someone else may have used this browser.
        void signInRef.current(name ? { name } : { justSignedIn: true });
      }
    });
  }, []);

  return (
    <div className="space-y-2">
      <button
        onClick={() => void signIn()}
        disabled={leaving}
        className={BUTTON}
        style={{
          background: 'linear-gradient(to bottom, #4a7c4a, #3d663d)',
          color: '#ffeedd',
          border: '2px solid #2d4d2d',
        }}
      >
        {leaving ? 'Opening…' : 'Sign in'}
      </button>
      <p className="text-sm" style={{ color: colours.textLight }}>
        <strong>Children:</strong> use the username and password your grown-up gave you.
        <br />
        <strong>Grown-ups:</strong> use your email and password. New here? You need an invitation
        first: ask the grown-up who told you about the game.
      </p>
    </div>
  );
};

interface AccountSignInProps extends SignInButtonProps {
  /** null while still loading */
  firebaseReady: boolean | null;
  ensureFirebaseReady: () => Promise<boolean>;
}

const AccountSignIn: React.FC<AccountSignInProps> = ({
  colours,
  firebaseReady,
  ensureFirebaseReady,
  onError,
}) => {
  const [busy, setBusy] = useState(false);
  const [returning] = useState(isReturningFromSignIn);
  const run = async (action: string, failed: string, signIn: () => Promise<unknown>) => {
    setBusy(true);
    onError('');
    try {
      await signIn();
    } catch (error: unknown) {
      onError(error instanceof Error ? error.message : failed);
      reportError(error, 'auth', { action });
    } finally {
      setBusy(false);
    }
  };

  if (returning && firebaseReady === null) {
    return (
      <p role="status" className="font-serif" style={{ color: colours.text }}>
        Signing you in…
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="inline-flex items-center px-3 py-1 rounded-full text-sm font-serif font-semibold mb-2"
        style={{
          background: colours.parchmentDarker,
          color: colours.textLight,
          border: `1px solid ${colours.wood}`,
        }}
      >
        ○ Not signed in
      </div>
      {firebaseReady === false && (
        <button
          onClick={() => void ensureFirebaseReady()}
          className="w-full min-h-12 underline"
          style={{ color: colours.text }}
        >
          Reconnect to sign-in service
        </button>
      )}
      {sunholoAuthUrl() ? (
        <SunholoSignInButton colours={colours} onError={onError} />
      ) : (
        <button
          // No await before the pop-up: the browser only allows it from the tap itself.
          onClick={() =>
            void run('signInWithGoogle', 'Google sign in failed', () =>
              getAuthService().signInWithGoogle()
            )
          }
          disabled={busy || !firebaseReady}
          className={`${BUTTON} flex items-center justify-center gap-2`}
          style={{
            background: 'linear-gradient(to bottom, #fff, #f5f5f5)',
            color: '#333',
            border: '2px solid #ddd',
          }}
        >
          <span aria-hidden="true">🔵</span>{' '}
          {firebaseReady === null ? 'Preparing sign-in…' : 'Sign in with Google'}
        </button>
      )}
      <button
        onClick={() =>
          void run('signInAnonymously', 'Guest sign in failed', async () => {
            if (await ensureFirebaseReady()) await getAuthService().signInAnonymously();
          })
        }
        disabled={busy}
        className={BUTTON}
        style={{
          background: `linear-gradient(to bottom, ${colours.parchment}, ${colours.parchmentDark})`,
          color: colours.textLight,
          border: `2px solid ${colours.wood}`,
        }}
      >
        Play as Guest
      </button>
    </div>
  );
};

export default AccountSignIn;
