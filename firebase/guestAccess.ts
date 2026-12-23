/**
 * Guests may look at the shared world but not add to it.
 *
 * What a guest does stays on their own device, exactly as for someone signed
 * out: they can still farm the village and put furniture down, but only they
 * see it. The database rules refuse their writes (`mayShare()` in
 * firestore.rules, `auth.token.world` in database.rules.json); asking here first
 * is what keeps the game from treating those refusals as faults.
 *
 * Only where Sunholo sign-in is set up. Without it there is no other way to
 * join in, so guests share as they always have.
 */
import { sunholoAuthUrl } from './sunholoAuth';

export function isLookingOnly(auth: { getState(): { isAnonymous: boolean } }): boolean {
  return sunholoAuthUrl() !== null && auth.getState().isAnonymous;
}

export const SIGN_IN_TO_JOIN = 'Sign in to join in with other players. Look under Account in Help.';
