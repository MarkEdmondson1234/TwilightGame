/**
 * Guests may look at the shared world but not add to it, and do not meet the
 * other players: where people are and what they say, to each other or to the
 * villagers, is for those who share.
 *
 * What a guest does stays on their own device, exactly as for someone signed
 * out: they can still farm the village and put furniture down, but only they
 * see it. The database rules refuse their writes (`mayShare()` in
 * firestore.rules, `auth.token.world` in database.rules.json); asking here first
 * is what keeps the game from treating those refusals as faults.
 *
 * The same goes for a player still signed in from before Sunholo sign-in (the
 * rules refuse them too, so they are asked to sign in again), and for one whose
 * group a game admin has not let into the shared world (`waitingToShare`).
 *
 * Only where Sunholo sign-in is set up. Without it there is no other way to
 * join in, so guests share as they always have.
 */
import { sunholoAuthUrl } from './sunholoAuth';

interface SharingAuth {
  getState(): { isAnonymous: boolean; mustSignInAgain?: boolean; waitingToShare?: boolean };
}

export function isLookingOnly(auth: SharingAuth): boolean {
  if (sunholoAuthUrl() === null) return false;
  const { isAnonymous, mustSignInAgain, waitingToShare } = auth.getState();
  return isAnonymous || mustSignInAgain === true || waitingToShare === true;
}

const SIGN_IN_TO_JOIN = 'Sign in to join in with other players. Look under Account in Help.';
const WAITING_TO_JOIN = 'A game admin has not let your group join other players yet.';

/** What to tell someone who tries to join in and cannot. */
export const howToJoinIn = (auth: SharingAuth): string =>
  auth.getState().waitingToShare ? WAITING_TO_JOIN : SIGN_IN_TO_JOIN;
