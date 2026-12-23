/**
 * What to do with the local and cloud saves when an account signs in.
 *
 * Decided by lineage, not by clocks: each device remembers the cloud save it
 * last matched (`syncedVersion`) and whether anyone has played since. "Whose
 * timestamp is newer" let a stale device overwrite a day's play elsewhere —
 * see utils/playActivity.ts. Pure, so tests/localSaveOwner.test.ts can pin it.
 */

/** Owner tag of a save played while signed out. */
export const LOCAL_SAVE_OWNER_SIGNED_OUT = 'local';

/**
 * The tag for a game left behind when its account signs out. Without it that
 * game looked like nobody's, and the next new login on the device adopted it:
 * a second child on a shared tablet would start with the first one's game.
 */
export const leftBehindBy = (uid: string): string => `${LOCAL_SAVE_OWNER_SIGNED_OUT}:${uid}`;

/** The tag as `uid` should see it: their own left-behind game counts as signed-out play. */
export function ownerSeenBy(uid: string, tag: string | null): string | null {
  const prefix = leftBehindBy('');
  if (!tag?.startsWith(prefix)) return tag;
  const owner = tag.slice(prefix.length);
  return owner === uid ? LOCAL_SAVE_OWNER_SIGNED_OUT : owner;
}

export type SignInSyncDecision =
  | 'upload'
  | 'download'
  | 'in-sync'
  /** Both this device and another have been played since they last matched: ask */
  | 'conflict'
  /** Local save is someone else's (or signed-out play) and a cloud save exists */
  | 'download-foreign'
  /** Local save is another account's and this account has nothing in the cloud */
  | 'reset-foreign';

export interface SignInSyncInput {
  uid: string;
  localOwner: string | null;
  /** A game with a character in it — not the empty save a first visit writes. */
  hasLocalSave: boolean;
  /** `lastCloudSync` of the cloud save; 0 when there is none. */
  cloudVersion: number;
  cloudFromThisDevice: boolean;
  /** The cloud version this device last uploaded or loaded; null if never recorded. */
  syncedVersion: number | null;
  unsyncedPlay: boolean;
  /** Only used for a device that has not recorded a `syncedVersion` yet. */
  localTimestamp: number;
}

export function decideSignInSync(input: SignInSyncInput): SignInSyncDecision {
  const { uid, localOwner, hasLocalSave, cloudVersion, syncedVersion, unsyncedPlay } = input;

  // Anyone else's game never wins: the cloud does, or, for a brand-new account,
  // an empty game does. Signed-out play with no cloud save to protect is the one
  // "adopt it" case: that is offline play being signed up to keep.
  if (localOwner !== null && localOwner !== uid) {
    if (cloudVersion > 0) return 'download-foreign';
    if (!hasLocalSave) return 'in-sync';
    return localOwner === LOCAL_SAVE_OWNER_SIGNED_OUT ? 'upload' : 'reset-foreign';
  }

  if (!hasLocalSave) return cloudVersion > 0 ? 'download' : 'in-sync';
  if (cloudVersion === 0) return 'upload';

  // Nobody else has uploaded since. (This device's own upload counts even if the
  // page closed before recording it.)
  if (syncedVersion === cloudVersion || input.cloudFromThisDevice) {
    return unsyncedPlay || syncedVersion === null ? 'upload' : 'in-sync';
  }
  if (syncedVersion === null) {
    // First start since lineage was recorded: "newer" cannot be trusted, so ask.
    return input.localTimestamp > cloudVersion ? 'conflict' : 'download';
  }
  return unsyncedPlay ? 'conflict' : 'download';
}
