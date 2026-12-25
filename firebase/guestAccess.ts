/**
 * Guests may look at the shared world but not add to it.
 *
 * What a guest does stays on their own device, exactly as for someone signed
 * out: they can still farm the village and put furniture down, but only they
 * see it. The database rules refuse their writes (`mayShare()` in
 * firestore.rules, `auth.token.world` in database.rules.json); asking here first
 * is what keeps the game from treating those refusals as faults.
 *
 * The same goes for a player still signed in from before Sunholo sign-in: the
 * rules refuse them too, so they are asked to sign in again.
 *
 * Only where Sunholo sign-in is set up. Without it there is no other way to
 * join in, so guests share as they always have.
 */
import { sunholoAuthUrl } from './sunholoAuth';

export function isLookingOnly(auth: {
  getState(): { isAnonymous: boolean; mustSignInAgain?: boolean };
}): boolean {
  if (sunholoAuthUrl() === null) return false;
  const { isAnonymous, mustSignInAgain } = auth.getState();
  return isAnonymous || mustSignInAgain === true;
}

export const SIGN_IN_TO_JOIN = 'Sign in to join in with other players. Look under Account in Help.';
