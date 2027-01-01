/**
 * Progress kept in its own localStorage keys rather than in GameState: story
 * quests, the one-off quest flags, fruit trees and mini-game progress. It is
 * saved to and restored from the cloud as one bundle (the `world` document).
 *
 * Write these keys only through writeProgress()/removeProgress(). A plain
 * localStorage.setItem would neither mark the game as needing a cloud save nor
 * respect the freeze while the page reloads onto another save.
 * tests/localProgress.test.ts fails if a new progress key is written directly.
 */
import type { EventChainProgress } from './eventChainTypes';
import { eventBus, GameEvent } from './EventBus';

// Photo keys use the same write freeze, but travel as individual save documents.
// Including them in PROGRESS_PREFIXES would overflow the shared world document.
export const PHOTO_PREFIX = 'twilight_photo_';

const EVENT_CHAINS_KEY = 'twilight_event_chains';
/** Deepest lift stop reached in the mines. */
export const MINE_LIFT_KEY = 'twilight_mine_lift';
/** Furthest waystone reached in the forest. */
export const WAYSTONE_KEY = 'twilight_forest_waystone';
/** Where two devices disagree about these, the one that got further is right. */
const FURTHEST_KEYS = [MINE_LIFT_KEY, WAYSTONE_KEY];
export const PROGRESS_KEYS: readonly string[] = [
  EVENT_CHAINS_KEY,
  'twilight_fruit_trees',
  'twilight_npc_garden_requests',
  'gq_has_met',
  'gq_was_rude',
  'wizard_trials_passed',
  'wizard_trials_bubble_popped',
  'wizard_trials_mordecai_revealed',
  'mfp_declined_final',
  'twilight_mine_day',
  MINE_LIFT_KEY,
  'twilight_forest_day',
  WAYSTONE_KEY,
];
export const PROGRESS_PREFIXES: readonly string[] = ['twilight_minigame_'];

/** Account whose progress this device has already exchanged with the cloud. */
const EXCHANGED_KEY = 'twilight_progress_exchanged';
/** Another account's progress, set aside on a shared device until they return. */
const STASH_PREFIX = 'twilight_progress_of_';

/** localStorage key → its raw string value. */
export type ProgressBundle = Record<string, string>;

let frozen = false;

export function isProgressKey(key: string): boolean {
  return PROGRESS_KEYS.includes(key) || PROGRESS_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Throws like localStorage does when storage is full or blocked; callers already handle that. */
export function writeProgress(key: string, value: string): void {
  if (frozen) return;
  if (localStorage.getItem(key) === value) return;
  localStorage.setItem(key, value);
  eventBus.emit(GameEvent.LOCAL_PROGRESS_SAVED, {});
}

export function removeProgress(key: string): void {
  if (frozen) return;
  localStorage.removeItem(key);
  eventBus.emit(GameEvent.LOCAL_PROGRESS_SAVED, {});
}

export function collectProgress(): ProgressBundle {
  const bundle: ProgressBundle = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && isProgressKey(key)) bundle[key] = localStorage.getItem(key) ?? '';
  }
  return bundle;
}

/** Record that the cloud now holds this account's progress. */
export function markProgressExchanged(uid: string): void {
  localStorage.setItem(EXCHANGED_KEY, uid);
}

/**
 * Put a downloaded save's progress in place, just before the page reloads.
 *
 * @param downloaded undefined for a cloud save older than this feature
 * @param previousOwner whose progress is on the device now
 */
export function restoreProgress(
  downloaded: ProgressBundle | undefined,
  uid: string,
  previousOwner: string | null
): void {
  const mine = previousOwner === null || previousOwner === uid;
  // Older builds often tagged a signed-in player's save as signed-out play.
  const probablyMine = mine || previousOwner === 'local';
  const current = collectProgress();
  if (!mine && Object.keys(current).length > 0) {
    localStorage.setItem(STASH_PREFIX + previousOwner, JSON.stringify(current));
  }

  const stash = readBundle(STASH_PREFIX + uid);
  const next = downloaded ?? stash;
  if (next) {
    // Until now each device kept its own quests. The first exchange joins them,
    // so nobody loses a quest finished on the device that syncs second.
    const neverExchanged = localStorage.getItem(EXCHANGED_KEY) !== uid;
    replaceAll(probablyMine && neverExchanged ? joinProgress(current, next) : next);
  }
  // Nothing in the cloud and nothing set aside: leave what is here. It may be
  // the player's own from before progress was synced, and there is no other copy.
  if (downloaded) markProgressExchanged(uid);
  frozen = true;
}

/** A new account on a shared device starts with no quests; the old ones are set aside. */
export function clearProgressForNewAccount(previousOwner: string | null): void {
  localStorage.setItem(STASH_PREFIX + previousOwner, JSON.stringify(collectProgress()));
  replaceAll({});
  frozen = true;
}

function replaceAll(next: ProgressBundle): void {
  for (const key of Object.keys(collectProgress())) localStorage.removeItem(key);
  for (const [key, value] of Object.entries(next)) {
    if (isProgressKey(key)) localStorage.setItem(key, value);
  }
}

function readBundle(key: string): ProgressBundle | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ProgressBundle) : undefined;
  } catch {
    return undefined;
  }
}

/** Everything from both; the cloud wins a clash, except that the further-on quest and the furthest stop win. */
export function joinProgress(local: ProgressBundle, cloud: ProgressBundle): ProgressBundle {
  const joined = { ...local, ...cloud };
  for (const key of FURTHEST_KEYS) {
    if (local[key] && Number(local[key]) > Number(joined[key])) joined[key] = local[key];
  }
  if (local[EVENT_CHAINS_KEY] && cloud[EVENT_CHAINS_KEY]) {
    try {
      const chains = JSON.parse(cloud[EVENT_CHAINS_KEY]) as Record<string, EventChainProgress>;
      const ours = JSON.parse(local[EVENT_CHAINS_KEY]) as Record<string, EventChainProgress>;
      for (const [id, chain] of Object.entries(ours)) {
        if (!chains[id] || isFurther(chain, chains[id])) chains[id] = chain;
      }
      joined[EVENT_CHAINS_KEY] = JSON.stringify(chains);
    } catch {
      // Unreadable on one side: keep the cloud's.
    }
  }
  return joined;
}

function isFurther(a: EventChainProgress, b: EventChainProgress): boolean {
  if (a.completed !== b.completed) return a.completed;
  return a.stageEnteredDay > b.stageEnteredDay;
}
