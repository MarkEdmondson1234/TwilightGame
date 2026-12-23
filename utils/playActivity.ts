/**
 * Has anyone played on this device since its last cloud sync?
 *
 * The time of the last local save cannot answer that: the game saves while it
 * starts up and again as the page closes, so a week-old game looked brand new
 * two seconds after its title screen appeared — and was uploaded over the one
 * played on another device. A tap or key press in the world can.
 *
 * Persisted, because the upload may only happen the next time the game opens.
 */
const UNSYNCED_PLAY_KEY = 'twilight_unsynced_play';
/**
 * `uid:version` of the cloud save this device last matched, for firebase/syncManager.ts.
 * The version is SyncMetadata.lastCloudSync: compared only for equality, never
 * against this device's clock.
 */
export const SYNCED_SAVE_KEY = 'twilight_applied_cloud_save';

/**
 * The game on this device is gone or unreadable, so it no longer matches any
 * cloud save. Otherwise the empty game replacing it would pass for the player's.
 */
export function forgetCloudMatch(): void {
  try {
    localStorage.removeItem(SYNCED_SAVE_KEY);
    localStorage.removeItem(UNSYNCED_PLAY_KEY);
  } catch {
    // Storage blocked: nothing was remembered either.
  }
}

let tracking = false;

export function hasUnsyncedPlay(): boolean {
  return localStorage.getItem(UNSYNCED_PLAY_KEY) === '1';
}

export function setUnsyncedPlay(unsynced: boolean): void {
  if (unsynced === hasUnsyncedPlay()) return;
  if (unsynced) localStorage.setItem(UNSYNCED_PLAY_KEY, '1');
  else localStorage.removeItem(UNSYNCED_PLAY_KEY);
}

/** Call when the player leaves the title screen. */
export function startPlayTracking(): void {
  if (tracking) return;
  tracking = true;
  const onInput = (): void => {
    try {
      setUnsyncedPlay(true);
    } catch {
      // Storage blocked: there is no local save to protect either.
    }
  };
  window.addEventListener('pointerdown', onInput, { capture: true, passive: true });
  window.addEventListener('keydown', onInput, { capture: true, passive: true });
}
