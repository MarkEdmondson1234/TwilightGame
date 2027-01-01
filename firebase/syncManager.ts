import { startDiagnosticOperation } from '../utils/sessionDiagnostics';
/**
 * Sync Manager - Hybrid Save System
 *
 * Coordinates between localStorage (fast, offline) and Firestore (cloud, canonical).
 *
 * Strategy:
 * - localStorage: Primary for speed, always available, immediate saves
 * - Firestore: Cloud backup, sync on login/logout/periodic
 * - A device never uploads over a save another device made. If both were
 *   played, the player chooses (SyncState.conflict, components/SaveConflict.tsx)
 *
 * Sync triggers:
 * - On login: syncDecision.ts decides whether to upload, download or ask
 * - On logout: Final backup to cloud
 * - Periodic: Every 5 minutes while playing (if signed in)
 * - Manual: User-triggered save to cloud
 */

import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb, isFirebaseInitialized } from './config';
import { authService } from './authService';
import { cloudSaveService } from './cloudSaveService';
import { syncDiaryFromFirestore } from '../services/diaryService';
import { gameState } from '../GameState';
import { FIRESTORE_PATHS, type SyncMetadata } from './types';
import { eventBus, GameEvent } from '../utils/EventBus';
import { reportError, reportMessageOnce } from '../utils/errorReporting';
import { debugLog } from '../utils/debugLog';
import { hasUnsyncedPlay, setUnsyncedPlay, SYNCED_SAVE_KEY } from '../utils/playActivity';
import {
  clearProgressForNewAccount,
  markProgressExchanged,
  restoreProgress,
} from '../utils/localProgress';
import {
  decideSignInSync,
  leftBehindBy,
  LOCAL_SAVE_OWNER_SIGNED_OUT,
  ownerSeenBy,
} from './syncDecision';

// ============================================
// Constants
// ============================================

const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
/** Offline, an upload never finishes; signing out must not wait for ever. */
const SIGN_OUT_WAIT_MS = 10_000;
const GAME_VERSION = '1.0.0';
const DEFAULT_SLOT = 'slot_1';

/**
 * Whose game the single local save belongs to: a uid, or `'local'` for play
 * while signed out. The local save is one slot per browser, not per account,
 * so on a shared family laptop it is whoever played last — and "newer than
 * the cloud" then means "someone else's game", not "this player's unsynced
 * progress". Without this tag, signing in on such a machine uploaded the
 * previous player's inventory and garden over your own cloud save.
 */
const LOCAL_SAVE_OWNER_KEY = 'twilight_last_save_owner';

/** The cloud save this tab last reloaded for. One reload each, whatever goes wrong. */
const RELOADED_FOR_KEY = 'twilight_reloaded_for_cloud_save';

// Generate a unique device ID (persisted in localStorage)
function getDeviceId(): string {
  let deviceId = localStorage.getItem('twilight_device_id');
  if (!deviceId) {
    deviceId = `device_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    localStorage.setItem('twilight_device_id', deviceId);
  }
  return deviceId;
}

// ============================================
// Sync State
// ============================================

export type SyncStatus = 'idle' | 'syncing' | 'error' | 'offline';

export interface SyncState {
  status: SyncStatus;
  lastSyncTime: number | null;
  pendingChanges: boolean;
  error: string | null;
  /** Another device saved this game too, and only the player can say which to keep. */
  conflict: SaveConflictInfo | null;
}

export interface SaveConflictInfo {
  /** When the other device saved (its clock) */
  cloudSavedAt: number;
}

// ============================================
// SyncManager Class
// ============================================

class SyncManager {
  private syncInterval: ReturnType<typeof setInterval> | null = null;
  private state: SyncState = {
    status: 'idle',
    lastSyncTime: null,
    pendingChanges: false,
    error: null,
    conflict: null,
  };
  private listeners: Set<(state: SyncState) => void> = new Set();
  /** The page is reloading onto another save; what is in memory must not be uploaded. */
  private reloading = false;
  /** The account whose local and cloud saves have been compared. No uploads before that. */
  private reconciledUid: string | null = null;
  private reconciling = false;
  /** A guest's game may be adopted by the account they make next; a player's may not. */
  private lastPlayerWasGuest = false;
  /** Latest version known to be in the cloud. */
  private cloudVersion = 0;
  private stopWatchingCloud: (() => void) | null = null;
  private uploading: Promise<void> | null = null;

  /**
   * Initialize sync manager
   * Call after Firebase and auth are initialized
   */
  initialize(): void {
    // Listen for auth state changes
    authService.onAuthStateChange((authState) => {
      if (authState.isAuthenticated && !authState.isLoading) {
        // User signed in - sync immediately
        this.lastPlayerWasGuest = authState.isAnonymous;
        this.onSignIn();
      } else if (!authState.isAuthenticated && !authState.isLoading) {
        // User signed out - stop periodic sync. From here on the local save
        // is nobody's: whatever is played signed out must not be mistaken
        // for this account's progress when they next sign in.
        this.stopPeriodicSync();
        this.stopWatchingCloud?.();
        this.stopWatchingCloud = null;
        this.reconciledUid = null;
        this.updateState({ conflict: null });
        // Signing in again is the player's doing, not a reload going round in circles.
        sessionStorage.removeItem(RELOADED_FOR_KEY);
        this.tagSignedOutSave();
      }
    });

    // Mark pending changes whenever local state is saved, and stamp whose
    // game it is.
    eventBus.on(GameEvent.LOCAL_SAVE_FLUSHED, () => {
      if (hasUnsyncedPlay()) this.markPendingChanges();
      // Until Firebase has restored the session, "no user" is not "signed out";
      // and until the sign-in check is done, the game here may be someone else's.
      // Tagging it either way early uploads or discards the wrong player's game.
      if (authService.getState().isLoading) return;
      const uid = authService.getUserId();
      if (uid && this.reconciledUid !== uid) return;
      if (uid) this.setLocalSaveOwner(uid);
      else this.tagSignedOutSave();
    });

    eventBus.on(GameEvent.LOCAL_PROGRESS_SAVED, () => {
      if (hasUnsyncedPlay()) this.markPendingChanges();
    });

    // A sign-in check that failed for want of a connection should not wait five minutes.
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (authService.isAuthenticated()) void this.onSignIn();
      });
    }

    // Best-effort cloud save when page is hidden (tab switch, close, navigate away)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && hasUnsyncedPlay()) {
          this.attemptExitSave();
        }
      });
    }

    debugLog('SyncManager', 'Initialized');
  }

  /**
   * Handle user sign in - compare and sync saves. Runs once per account; again
   * only if it failed, in which case nothing is uploaded in the meantime.
   */
  private async onSignIn(): Promise<void> {
    const uid = authService.getUserId();
    if (!uid || this.reconciling || this.reloading || this.reconciledUid === uid) return;
    this.reconciling = true;
    debugLog('SyncManager', 'User signed in, checking for sync...');

    try {
      this.updateState({ status: 'syncing' });

      const cloudMeta = await this.getCloudSyncMeta();
      this.cloudVersion = cloudMeta?.lastCloudSync ?? 0;
      const localOwner = this.getLocalSaveOwner(uid);

      const decision = decideSignInSync({
        uid,
        localOwner,
        hasLocalSave: this.hasGameHere(uid, localOwner),
        cloudVersion: this.cloudVersion,
        cloudFromThisDevice: cloudMeta?.deviceId === getDeviceId(),
        syncedVersion: this.getSyncedVersion(uid),
        unsyncedPlay: hasUnsyncedPlay(),
        localTimestamp: this.getLocalSaveTimestamp(),
      });
      debugLog('SyncManager', 'Sign-in sync decision:', decision);

      if (decision === 'download-foreign') {
        // The local save is another account's (or was played signed out) and
        // this account has a cloud save: the cloud is the truth.
        console.warn(
          '[SyncManager] The save on this device belongs to someone else — loading your cloud save instead.'
        );
        reportMessageOnce('Local save belonged to another account; cloud save loaded', 'sync', {
          localOwner: localOwner ?? 'unknown',
        });
      }
      if (decision === 'download' || decision === 'download-foreign') {
        await this.downloadAndReload(uid);
        return;
      }
      if (decision === 'reset-foreign') {
        // Another account's game on this device, and this account has no
        // cloud save yet: a fresh account must start fresh, not inherit and
        // upload somebody else's inventory. Reload so the game starts from
        // the empty state (character creation) with the session kept.
        console.warn(
          '[SyncManager] The save on this device belongs to another account and you have no cloud save — starting a new game.'
        );
        reportMessageOnce('Local save belonged to another account; new game started', 'sync', {
          localOwner: localOwner ?? 'unknown',
        });
        gameState.resetState();
        gameState.flushAndFreezeSaves();
        clearProgressForNewAccount(localOwner);
        setUnsyncedPlay(false);
        this.reloading = true;
        this.setLocalSaveOwner(uid);
        window.location.reload();
        return;
      }

      this.reconciledUid = uid;
      this.setLocalSaveOwner(uid);
      if (decision === 'conflict') {
        this.raiseConflict();
      } else if (decision === 'upload') {
        await this.uploadToCloud();
      } else {
        this.updateState({ status: 'idle', lastSyncTime: Date.now(), error: null });
      }
      this.watchCloud(uid);

      // Sync diary entries from Firestore (non-blocking)
      syncDiaryFromFirestore().catch((err) => {
        console.warn('[SyncManager] Diary sync failed:', err);
      });
    } catch (error) {
      console.error('[SyncManager] Sync failed:', error);
      this.updateState({
        status: 'error',
        error: error instanceof Error ? error.message : 'Sync failed',
      });
    } finally {
      this.reconciling = false;
      // Started even after a failure: its tick is what tries again.
      if (!this.reloading && authService.isAuthenticated()) this.startPeriodicSync();
    }
  }

  /**
   * Notice when another device saves while this one is open. A laptop left on
   * the table used to upload its old game over the tablet's every five minutes.
   */
  private watchCloud(uid: string): void {
    this.stopWatchingCloud?.();
    this.stopWatchingCloud = onSnapshot(
      doc(getFirebaseDb(), FIRESTORE_PATHS.syncMeta(uid)),
      (snapshot) => {
        const meta = snapshot.data() as SyncMetadata | undefined;
        if (!meta || this.reloading || meta.deviceId === getDeviceId()) return;
        if (meta.lastCloudSync === this.cloudVersion) return;
        this.cloudVersion = meta.lastCloudSync;
        this.raiseConflict();
      },
      (error) => reportError(error, 'sync', { action: 'watchCloud' })
    );
  }

  private raiseConflict(): void {
    reportMessageOnce('Game played on two devices; asked which to keep', 'sync');
    this.updateState({ status: 'idle', conflict: { cloudSavedAt: this.cloudVersion } });
  }

  /** The player's answer to SyncState.conflict. */
  async resolveConflict(keep: 'cloud' | 'local'): Promise<void> {
    const uid = authService.getUserId();
    if (!uid || !this.state.conflict) return;
    if (keep === 'cloud') {
      try {
        await this.downloadAndReload(uid, true);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Download failed';
        this.updateState({ status: 'error', error: message });
        throw error;
      }
      return;
    }
    const { conflict } = this.state;
    this.updateState({ conflict: null });
    try {
      await this.uploadToCloud();
    } catch (error) {
      this.updateState({ conflict });
      throw error;
    }
  }

  private getSyncedVersion(uid: string): number | null {
    const saved = localStorage.getItem(SYNCED_SAVE_KEY);
    return saved?.startsWith(`${uid}:`) ? Number(saved.slice(uid.length + 1)) : null;
  }

  private setSyncedVersion(uid: string, version: number): void {
    localStorage.setItem(SYNCED_SAVE_KEY, `${uid}:${version}`);
  }

  /**
   * Restart the game on the save just downloaded.
   *
   * The inventory, farm, friendship and other managers copy the save once at
   * startup and are the source of truth from then on, and the player's map,
   * position and character are read at mount. Replacing GameState under them
   * did nothing visible — and the next item picked up wrote the old bag back
   * over the downloaded one, which was then uploaded.
   *
   * If it cannot finish, this device stays unreconciled and uploads nothing.
   */
  private async downloadAndReload(uid: string, askedFor = false): Promise<void> {
    const version = this.cloudVersion;
    const key = `${uid}:${version}`;
    if (!askedFor && sessionStorage.getItem(RELOADED_FOR_KEY) === key) {
      reportMessageOnce('Cloud save downloaded twice in one tab; not reloading again', 'sync');
      throw new Error('Your cloud save could not be opened. Please reload the page.');
    }

    const progress = await this.downloadFromCloud(uid);
    sessionStorage.setItem(RELOADED_FOR_KEY, key);
    if (!gameState.flushAndFreezeSaves()) {
      reportMessageOnce('Downloaded cloud save could not be stored on this device', 'sync');
      this.reconciledUid = null;
      throw new Error('There is no room on this device to store your saved game.');
    }
    this.reloading = true;
    restoreProgress(progress, uid, this.getLocalSaveOwner(uid));
    this.setLocalSaveOwner(uid);
    this.setSyncedVersion(uid, version);
    setUnsyncedPlay(false);
    window.location.reload();
  }

  /** Why this device may not upload right now, if it may not. */
  private uploadBlock(): string | null {
    if (this.reloading) return 'The game is reloading.';
    if (this.state.conflict) return 'Choose which game to keep first.';
    if (this.reconciledUid !== authService.getUserId()) {
      return 'Your cloud save has not been checked yet. Please try again in a moment.';
    }
    return null;
  }

  /**
   * Upload current game state to cloud
   */
  async uploadToCloud(slotId: string = DEFAULT_SLOT): Promise<void> {
    const upload = this.upload(slotId);
    this.uploading = upload;
    try {
      await upload;
    } finally {
      if (this.uploading === upload) this.uploading = null;
    }
  }

  private async upload(slotId: string): Promise<void> {
    const uid = authService.getUserId();
    if (!uid || !authService.isAuthenticated()) {
      debugLog('SyncManager', 'Not authenticated, skipping upload');
      return;
    }
    const block = this.uploadBlock();
    if (block) {
      debugLog('SyncManager', 'Upload skipped:', block);
      return;
    }

    const finishDiagnostic = startDiagnosticOperation('cloud_upload');
    this.updateState({ status: 'syncing' });
    eventBus.emit(GameEvent.CLOUD_SYNC_STARTED, {});
    // Cleared before the state is read, so anything played while the upload is
    // in flight counts as new.
    setUnsyncedPlay(false);

    try {
      const state = gameState.getFullState();
      const playTime = state.stats?.totalPlayTime || 0;
      // Always above the version it replaces, whatever this device's clock says:
      // devices still on an older build compare the two as times.
      const version = Math.max(Date.now(), this.cloudVersion + 1);

      await cloudSaveService.saveGame(slotId, state, playTime, {
        lastLocalSave: this.getLocalSaveTimestamp(),
        lastCloudSync: version,
        deviceId: getDeviceId(),
        version: GAME_VERSION,
      });
      this.cloudVersion = Math.max(version, this.cloudVersion);
      this.setSyncedVersion(uid, version);
      markProgressExchanged(uid);

      this.updateState({
        status: 'idle',
        lastSyncTime: Date.now(),
        pendingChanges: hasUnsyncedPlay(),
        error: null,
      });

      eventBus.emit(GameEvent.CLOUD_SYNC_COMPLETED, { success: true });
      debugLog('SyncManager', 'Uploaded to cloud successfully');
      finishDiagnostic();
    } catch (error) {
      setUnsyncedPlay(true);
      finishDiagnostic(false);
      console.error('[SyncManager] Upload failed:', error);
      this.updateState({
        status: 'error',
        error: error instanceof Error ? error.message : 'Upload failed',
      });
      eventBus.emit(GameEvent.CLOUD_SYNC_COMPLETED, { success: false });
      // Reported once here (not at each caller) since every caller —
      // onSignIn, periodic sync, syncBeforeSignOut, exit-save, manual Save
      // Now — funnels through this one method and either rethrows or
      // swallows the same error.
      reportError(error, 'sync', { action: 'uploadToCloud', slotId });
      throw error;
    }
  }

  /**
   * Load the cloud save into GameState. Only half the job: see
   * downloadAndReload(), its one caller. Returns the save's quest progress.
   */
  private async downloadFromCloud(uid: string, slotId: string = DEFAULT_SLOT) {
    const finishDiagnostic = startDiagnosticOperation('cloud_download');
    this.updateState({ status: 'syncing' });

    try {
      const { state, progress } = await cloudSaveService.loadGame(slotId);
      // Older cloud saves omitted private albums. Preserve the local copy
      // only for its owner, never for another child on the same tablet.
      if (!state.photography) {
        const owner = this.getLocalSaveOwner(uid);
        state.photography = (owner === uid || owner === null
          ? gameState.loadPhotographyState()
          : null) ?? { albumPhotos: [] };
      }
      gameState.loadFromCloud(state);
      finishDiagnostic();
      return progress;
    } catch (error) {
      finishDiagnostic(false);
      console.error('[SyncManager] Download failed:', error);
      this.updateState({
        status: 'error',
        error: error instanceof Error ? error.message : 'Download failed',
      });
      reportError(error, 'sync', { action: 'downloadFromCloud', slotId });
      throw error;
    }
  }

  /**
   * Manual sync - force upload current state to cloud + pull diary entries
   */
  async syncNow(): Promise<void> {
    if (!authService.isAuthenticated()) {
      throw new Error('Not authenticated');
    }

    await this.onSignIn(); // A no-op unless the sign-in check has yet to succeed
    const block = this.uploadBlock();
    if (block) throw new Error(this.state.error ?? block);
    await this.uploadToCloud();

    // Also pull diary entries from other devices (non-blocking)
    syncDiaryFromFirestore().catch((err) => {
      console.warn('[SyncManager] Diary sync failed:', err);
    });
  }

  /**
   * Sync before sign-out. Call BEFORE authService.signOut() so auth token is still valid.
   * False if the game has not reached the cloud: whoever plays here next would
   * replace the only copy, so ask before signing out.
   */
  async syncBeforeSignOut(): Promise<boolean> {
    if (!authService.isAuthenticated()) return true;
    const finish = async () => {
      // An upload counts its play as synced from the moment it starts. Signing
      // out halfway lost that play as soon as the next player took the device.
      await this.uploading?.catch(() => {});
      if (hasUnsyncedPlay()) await this.uploadToCloud();
      else await this.uploading; // One that began in the meantime
      return true;
    };
    const giveUp = new Promise<boolean>((resolve) =>
      setTimeout(() => resolve(false), SIGN_OUT_WAIT_MS)
    );
    try {
      return await Promise.race([finish(), giveUp]);
    } catch (error) {
      console.warn('[SyncManager] Final sync before sign-out failed:', error);
      return false;
    }
  }

  /**
   * Best-effort save on page exit (visibilitychange → hidden).
   * Fire-and-forget — may not complete if page is closed immediately.
   */
  private attemptExitSave(): void {
    if (!authService.isAuthenticated() || !hasUnsyncedPlay()) return;

    debugLog('SyncManager', 'Attempting exit save...');
    this.uploadToCloud().catch((error) => {
      console.warn('[SyncManager] Exit save failed (expected if page closed):', error);
    });
  }

  /**
   * Mark that local changes exist (for UI indicator)
   */
  markPendingChanges(): void {
    if (this.state.pendingChanges) return;
    this.updateState({ pendingChanges: true });
  }

  /**
   * Get current sync state
   */
  getState(): SyncState {
    return { ...this.state };
  }

  /**
   * Subscribe to sync state changes
   */
  onStateChange(callback: (state: SyncState) => void): () => void {
    this.listeners.add(callback);
    callback(this.state);
    return () => this.listeners.delete(callback);
  }

  // ============================================
  // Periodic Sync
  // ============================================

  private startPeriodicSync(): void {
    if (this.syncInterval) return;

    this.syncInterval = setInterval(async () => {
      if (!authService.isAuthenticated()) return;
      await this.onSignIn(); // A no-op unless the sign-in check has yet to succeed

      // Upload game state if there are pending changes
      if (hasUnsyncedPlay()) {
        debugLog('SyncManager', 'Periodic sync triggered');
        try {
          await this.uploadToCloud();
        } catch (error) {
          console.error('[SyncManager] Periodic sync failed:', error);
        }
      }

      // Always pull diary entries (may have entries from other devices)
      syncDiaryFromFirestore().catch((err) => {
        console.warn('[SyncManager] Periodic diary sync failed:', err);
      });
    }, SYNC_INTERVAL_MS);

    debugLog('SyncManager', 'Periodic sync started (every 5 minutes)');
  }

  private stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      debugLog('SyncManager', 'Periodic sync stopped');
    }
  }

  // ============================================
  // Sync Metadata
  // ============================================

  private async getCloudSyncMeta(): Promise<SyncMetadata | null> {
    if (!isFirebaseInitialized() || !authService.isAuthenticated()) {
      return null;
    }

    const userId = authService.getUserId()!;
    const db = getFirebaseDb();
    const metaRef = doc(db, FIRESTORE_PATHS.syncMeta(userId));

    try {
      const metaDoc = await getDoc(metaRef);
      if (metaDoc.exists()) {
        return metaDoc.data() as SyncMetadata;
      }
    } catch (error) {
      // Never treat "could not read" as "no cloud save": that answer uploaded
      // whatever was on this device over the real one.
      reportError(error, 'sync', { action: 'getCloudSyncMeta' });
      throw error;
    }

    return null;
  }

  private getLocalSaveTimestamp(): number {
    const saved = localStorage.getItem('twilight_last_save');
    return saved ? parseInt(saved, 10) : 0;
  }

  /** null on a save written before the owner tag existed. */
  private getLocalSaveOwner(uid: string): string | null {
    return ownerSeenBy(uid, localStorage.getItem(LOCAL_SAVE_OWNER_KEY));
  }

  /** Nobody is signed in: is the game here a player's copy, or nobody's? */
  private tagSignedOutSave(): void {
    const tag = localStorage.getItem(LOCAL_SAVE_OWNER_KEY);
    const owner = tag?.replace(leftBehindBy(''), '');
    if (!owner || this.lastPlayerWasGuest || !this.hasGameHere(owner, owner)) {
      this.setLocalSaveOwner(LOCAL_SAVE_OWNER_SIGNED_OUT);
    } else if (owner !== LOCAL_SAVE_OWNER_SIGNED_OUT) {
      this.setLocalSaveOwner(leftBehindBy(owner));
    }
  }

  /**
   * Is there a game here, rather than the empty save a first visit writes?
   *
   * Choosing a character is optional, so not having one proves nothing: such a
   * game was taken for no game, downloaded over on every visit and never
   * uploaded again. Having matched the cloud, or being another account's, does.
   */
  private hasGameHere(uid: string, owner: string | null): boolean {
    if (gameState.hasSelectedCharacter() || this.getSyncedVersion(uid) !== null) return true;
    return owner !== null && owner !== uid && owner !== LOCAL_SAVE_OWNER_SIGNED_OUT;
  }

  private setLocalSaveOwner(owner: string): void {
    localStorage.setItem(LOCAL_SAVE_OWNER_KEY, owner);
  }

  // ============================================
  // State Management
  // ============================================

  private updateState(partial: Partial<SyncState>): void {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((cb) => cb(this.state));
  }

  /**
   * Clean up (call on app unmount)
   */
  destroy(): void {
    this.stopPeriodicSync();
    this.stopWatchingCloud?.();
    this.listeners.clear();
  }
}

// Singleton instance
export const syncManager = new SyncManager();
