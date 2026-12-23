/**
 * @vitest-environment node
 *
 * Which save wins at sign-in. Two real bugs are pinned here:
 *
 * - The local save is one slot per browser, not per account. On a family laptop
 *   it is whoever played last, and signing in used to upload that game over the
 *   account's own: "her personal garden is completely planted and she says she
 *   didn't do it".
 * - "Newer" was judged by clock, but the game saves while starting up. Opening a
 *   device with a week-old game made it the newest, and it was uploaded over the
 *   game played elsewhere in the meantime.
 */
import { describe, it, expect } from 'vitest';
import {
  decideSignInSync,
  leftBehindBy,
  ownerSeenBy,
  LOCAL_SAVE_OWNER_SIGNED_OUT,
  type SignInSyncInput,
} from '../firebase/syncDecision';

const ME = 'uid-nomi';
const SOMEONE_ELSE = 'uid-mark';

/** My own game, in step with the cloud, last saved there by another of my devices. */
const decide = (changes: Partial<SignInSyncInput>) =>
  decideSignInSync({
    uid: ME,
    localOwner: ME,
    hasLocalSave: true,
    cloudVersion: 100,
    cloudFromThisDevice: false,
    syncedVersion: 100,
    unsyncedPlay: false,
    localTimestamp: Date.now(),
    ...changes,
  });

describe('decideSignInSync: my own game', () => {
  it('takes the game played elsewhere, however recently this device wrote its old one', () => {
    expect(decide({ cloudVersion: 200, localTimestamp: Number.MAX_SAFE_INTEGER })).toBe('download');
  });

  it('uploads what was played here when nobody else has saved since', () => {
    expect(decide({ unsyncedPlay: true })).toBe('upload');
    expect(decide({ unsyncedPlay: true, localTimestamp: 1 })).toBe('upload');
  });

  it('does nothing when nothing was played on either side', () => {
    expect(decide({})).toBe('in-sync');
  });

  it('asks when both devices were played', () => {
    expect(decide({ cloudVersion: 200, unsyncedPlay: true })).toBe('conflict');
  });

  it('recognises its own upload even if the page closed before recording it', () => {
    expect(decide({ cloudVersion: 200, cloudFromThisDevice: true, unsyncedPlay: true })).toBe(
      'upload'
    );
  });

  it('never uploads an empty game over a cloud save', () => {
    expect(decide({ hasLocalSave: false, unsyncedPlay: true })).toBe('download');
  });

  it('uploads when the cloud is empty', () => {
    expect(decide({ cloudVersion: 0, syncedVersion: null })).toBe('upload');
  });

  it('asks rather than guesses on the first start after this rule arrived', () => {
    expect(decide({ syncedVersion: null, localTimestamp: 200 })).toBe('conflict');
    expect(decide({ syncedVersion: null, localTimestamp: 50 })).toBe('download');
    expect(decide({ syncedVersion: null, cloudFromThisDevice: true })).toBe('upload');
  });
});

describe('decideSignInSync: somebody else’s game on this device', () => {
  it('lets the cloud win, however new or played the local game is', () => {
    for (const localOwner of [SOMEONE_ELSE, LOCAL_SAVE_OWNER_SIGNED_OUT])
      expect(decide({ localOwner, unsyncedPlay: true })).toBe('download-foreign');
  });

  it('adopts signed-out play for an account with no cloud save yet', () => {
    expect(decide({ localOwner: LOCAL_SAVE_OWNER_SIGNED_OUT, cloudVersion: 0 })).toBe('upload');
  });

  it('starts a new account fresh rather than inheriting another account’s game', () => {
    expect(decide({ localOwner: SOMEONE_ELSE, cloudVersion: 0 })).toBe('reset-foreign');
  });

  it('never gives a new login the game another player signed out of', () => {
    const tag = leftBehindBy(SOMEONE_ELSE);
    expect(decide({ localOwner: ownerSeenBy(ME, tag), cloudVersion: 0 })).toBe('reset-foreign');
    // The player themselves gets it back, exactly as before the tag named them.
    expect(ownerSeenBy(SOMEONE_ELSE, tag)).toBe(LOCAL_SAVE_OWNER_SIGNED_OUT);
    expect(ownerSeenBy(ME, LOCAL_SAVE_OWNER_SIGNED_OUT)).toBe(LOCAL_SAVE_OWNER_SIGNED_OUT);
    expect(ownerSeenBy(ME, null)).toBeNull();
  });

  it('does nothing when there is no save anywhere', () => {
    expect(decide({ localOwner: SOMEONE_ELSE, cloudVersion: 0, hasLocalSave: false })).toBe(
      'in-sync'
    );
  });
});
