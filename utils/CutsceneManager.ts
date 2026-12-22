/**
 * CutsceneManager - Single Source of Truth for cutscene state
 *
 * Manages:
 * - Active cutscene playback
 * - Cutscene registry and loading
 * - Trigger evaluation
 * - Completion tracking
 * - Player position save/restore
 */

import { type CutsceneDefinition, type CutsceneTrigger, type Position } from '../types';
import { TimeManager } from './TimeManager';
import { gameState } from '../GameState';
import { inventoryManager } from './inventoryManager';
import { debugLog } from './debugLog';

export interface CutsceneState {
  isPlaying: boolean;
  currentCutscene: CutsceneDefinition | null;
  currentSceneIndex: number;
  completedCutscenes: string[]; // IDs of cutscenes that have been viewed
  lastPlayedAt: Record<string, number>; // cutsceneId → Date.now() when last played
  // Saved player position for return
  savedPosition?: {
    mapId: string;
    position: Position;
  };
  // Track last season to prevent repeated season change cutscenes
  lastSeasonTriggered?: string;
}

class CutsceneManagerClass {
  private state: CutsceneState = {
    isPlaying: false,
    currentCutscene: null,
    currentSceneIndex: 0,
    completedCutscenes: [],
    lastPlayedAt: {},
  };

  private cutsceneRegistry: Map<string, CutsceneDefinition> = new Map();
  private listeners: Set<(state: CutsceneState) => void> = new Set();

  // Tracks whether cutscene audio has already been started for the currently running
  // cutscene, since CutscenePlayer can remount mid-cutscene (the loading-screen instance
  // is swapped for the gameplay-overlay instance once the map finishes initialising) —
  // without this, the second mount would restart the music from the beginning.
  private audioStartedForCutsceneId: string | null = null;
  private previousMusicBeforeCutscene: string | null = null;

  /**
   * Register a cutscene definition
   */
  registerCutscene(cutscene: CutsceneDefinition): void {
    this.cutsceneRegistry.set(cutscene.id, cutscene);
    debugLog('CutsceneManager', `Registered cutscene: ${cutscene.id} (${cutscene.name})`);
  }

  /**
   * Register multiple cutscenes
   */
  registerCutscenes(cutscenes: CutsceneDefinition[]): void {
    cutscenes.forEach((cutscene) => this.registerCutscene(cutscene));
  }

  /**
   * Get a cutscene by ID
   */
  getCutscene(cutsceneId: string): CutsceneDefinition | null {
    return this.cutsceneRegistry.get(cutsceneId) || null;
  }

  /**
   * Get all registered cutscenes
   */
  getAllCutscenes(): CutsceneDefinition[] {
    return Array.from(this.cutsceneRegistry.values());
  }

  /**
   * Start playing a cutscene
   */
  startCutscene(
    cutsceneId: string,
    savedPosition?: { mapId: string; position: Position }
  ): boolean {
    const cutscene = this.getCutscene(cutsceneId);

    if (!cutscene) {
      console.error(`[CutsceneManager] Cutscene not found: ${cutsceneId}`);
      return false;
    }

    // Check if cutscene should only play once
    if (cutscene.playOnce && this.state.completedCutscenes.includes(cutsceneId)) {
      debugLog('CutsceneManager', `Cutscene already played (playOnce): ${cutsceneId}`);
      return false;
    }

    // Check requirements
    if (!this.checkRequirements(cutscene)) {
      debugLog('CutsceneManager', `Requirements not met for cutscene: ${cutsceneId}`);
      return false;
    }

    debugLog('CutsceneManager', `Starting cutscene: ${cutscene.name}`);

    // Reset audio bookkeeping in case a previous cutscene's cleanup never fired
    this.audioStartedForCutsceneId = null;
    this.previousMusicBeforeCutscene = null;

    // Track season for season_change cutscenes
    let lastSeasonTriggered = this.state.lastSeasonTriggered;
    if (cutscene.trigger.type === 'season_change') {
      const currentTime = TimeManager.getCurrentTime();
      lastSeasonTriggered = currentTime.season.toLowerCase();
      debugLog('CutsceneManager', `Marking season ${lastSeasonTriggered} as triggered`);
    }

    this.state = {
      ...this.state,
      isPlaying: true,
      currentCutscene: cutscene,
      currentSceneIndex: 0,
      savedPosition,
      lastSeasonTriggered,
    };

    this.notifyListeners();
    return true;
  }

  /**
   * Start the current season's cutscene, but only if it is genuinely due.
   *
   * Exists because startCutscene() alone is NOT enough for season cutscenes:
   * they are `playOnce: false` (they should come back each year), so its only
   * replay guard never fires for them. The once-per-season rule lives in
   * checkTrigger(), which a direct startCutscene() call skips entirely — App
   * used to do exactly that, which meant the season cutscene replayed on every
   * single page load rather than once when the season turned.
   *
   * Returns the id of the cutscene it started, or null if none was due.
   */
  startSeasonCutsceneIfDue(savedPosition?: { mapId: string; position: Position }): string | null {
    const season = TimeManager.getCurrentTime().season.toLowerCase();
    const cutsceneId = `season_change_${season}`;

    const cutscene = this.getCutscene(cutsceneId);
    if (!cutscene) {
      console.warn(`[CutsceneManager] No season cutscene registered for: ${cutsceneId}`);
      return null;
    }

    if (!this.checkTrigger(cutscene.trigger, {})) {
      return null;
    }

    return this.startCutscene(cutsceneId, savedPosition) ? cutsceneId : null;
  }

  /**
   * Count this season's cutscene as seen without playing it, for a player
   * continuing a saved game. Left due, the in-world trigger check would start
   * it a moment after they arrive. Returns the season, for the caller to save.
   */
  skipSeasonCutscene(): string {
    const season = TimeManager.getCurrentTime().season.toLowerCase();
    this.state = { ...this.state, lastSeasonTriggered: season };
    return season;
  }

  /**
   * Force-start a cutscene, bypassing requirements and playOnce checks.
   * Used by DevTools for testing.
   */
  forceStartCutscene(cutsceneId: string): boolean {
    const cutscene = this.getCutscene(cutsceneId);
    if (!cutscene) {
      console.error(`[CutsceneManager] Cutscene not found: ${cutsceneId}`);
      return false;
    }

    debugLog('CutsceneManager', `Force-starting cutscene: ${cutscene.name}`);

    // Reset audio bookkeeping in case a previous cutscene's cleanup never fired
    this.audioStartedForCutsceneId = null;
    this.previousMusicBeforeCutscene = null;

    this.state = {
      ...this.state,
      isPlaying: true,
      currentCutscene: cutscene,
      currentSceneIndex: 0,
      savedPosition: undefined,
    };

    this.notifyListeners();
    return true;
  }

  /**
   * Advance to next scene or end cutscene
   */
  advanceScene(nextSceneIndex?: number): void {
    if (!this.state.currentCutscene) return;

    const targetIndex =
      nextSceneIndex !== undefined ? nextSceneIndex : this.state.currentSceneIndex + 1;

    // Check if we've reached the end
    if (targetIndex >= this.state.currentCutscene.scenes.length) {
      this.endCutscene();
      return;
    }

    debugLog('CutsceneManager', `Advancing to scene ${targetIndex}`);

    this.state = {
      ...this.state,
      currentSceneIndex: targetIndex,
    };

    this.notifyListeners();
  }

  /**
   * End the current cutscene
   */
  endCutscene(): {
    action: string;
    cutsceneId?: string;
    mapId?: string;
    position?: Position;
  } | null {
    if (!this.state.currentCutscene) {
      return null;
    }

    const cutscene = this.state.currentCutscene;
    const cutsceneId = cutscene.id;
    debugLog('CutsceneManager', `Ending cutscene: ${cutscene.name}`);

    // Mark as completed and record play time (for cooldown checks)
    if (!this.state.completedCutscenes.includes(cutscene.id)) {
      this.state.completedCutscenes.push(cutscene.id);
    }
    this.state.lastPlayedAt = { ...this.state.lastPlayedAt, [cutscene.id]: Date.now() };

    const completionAction = cutscene.onComplete;
    const savedPosition = this.state.savedPosition;

    // Reset state
    this.state = {
      ...this.state,
      isPlaying: false,
      currentCutscene: null,
      currentSceneIndex: 0,
      savedPosition: undefined,
    };

    this.notifyListeners();

    // Return completion action for caller to handle
    switch (completionAction.action) {
      case 'return':
        return {
          action: 'return',
          cutsceneId,
          mapId: savedPosition?.mapId,
          position: savedPosition?.position,
        };
      case 'transition':
        return {
          action: 'transition',
          cutsceneId,
          mapId: completionAction.mapId,
          position: completionAction.position,
        };
      case 'trigger_cutscene':
        // Start next cutscene
        this.startCutscene(completionAction.cutsceneId, savedPosition);
        return { action: 'trigger_cutscene', cutsceneId };
      case 'none':
      default:
        return { action: 'none', cutsceneId };
    }
  }

  /**
   * Skip current cutscene (if allowed)
   */
  skipCutscene(): boolean {
    if (!this.state.currentCutscene) {
      return false;
    }

    if (this.state.currentCutscene.canSkip === false) {
      debugLog('CutsceneManager', `Cutscene cannot be skipped: ${this.state.currentCutscene.id}`);
      return false;
    }

    debugLog('CutsceneManager', `Skipping cutscene: ${this.state.currentCutscene.name}`);
    this.endCutscene();
    return true;
  }

  /**
   * Check if a cutscene's requirements are met
   */
  private checkRequirements(cutscene: CutsceneDefinition): boolean {
    if (!cutscene.requirements) {
      return true;
    }

    const { minGold, requiredItems, completedCutscenes, flags, isFairyForm, timeRange } =
      cutscene.requirements;

    // Check gold
    if (minGold !== undefined && gameState.getGold() < minGold) {
      return false;
    }

    // Check items
    if (requiredItems && requiredItems.length > 0) {
      const hasAllItems = requiredItems.every((itemId) => inventoryManager.hasItem(itemId));
      if (!hasAllItems) {
        return false;
      }
    }

    // Check completed cutscenes
    if (completedCutscenes && completedCutscenes.length > 0) {
      const allCompleted = completedCutscenes.every((id) =>
        this.state.completedCutscenes.includes(id)
      );
      if (!allCompleted) {
        return false;
      }
    }

    // Check flags — there is no general game-flag store yet. Fail closed (block
    // the cutscene) rather than silently ignoring the requirement, so a cutscene
    // author discovers immediately that this field isn't usable yet instead of
    // shipping a narrative gate that never actually gates anything.
    if (flags && flags.length > 0) {
      console.error(
        `[CutsceneManager] Cutscene "${cutscene.id}" requires flags [${flags.join(', ')}] but no flag system exists yet — blocking playback`
      );
      return false;
    }

    // Check fairy form
    if (isFairyForm && !gameState.isFairyForm()) {
      return false;
    }

    // Check time range (inclusive fromHour, exclusive toHour)
    if (timeRange) {
      const currentHour = TimeManager.getCurrentTime().hour;
      if (currentHour < timeRange.fromHour || currentHour >= timeRange.toHour) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check if a trigger condition is met
   */
  checkTrigger(
    trigger: CutsceneTrigger,
    context: {
      playerPosition?: Position;
      currentMapId?: string;
      npcId?: string;
      nodeId?: string;
      eventId?: string;
    }
  ): boolean {
    switch (trigger.type) {
      case 'manual':
        // Manual triggers are activated explicitly by code
        return false;

      case 'position': {
        if (!context.playerPosition || !context.currentMapId) {
          return false;
        }
        if (trigger.mapId !== context.currentMapId) {
          return false;
        }
        const dx = context.playerPosition.x - trigger.position.x;
        const dy = context.playerPosition.y - trigger.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const radius = trigger.radius || 1.0;
        return distance <= radius;
      }

      case 'dialogue':
        return trigger.npcId === context.npcId && trigger.nodeId === context.nodeId;

      case 'season_change': {
        const currentTime = TimeManager.getCurrentTime();
        const currentSeason = currentTime.season.toLowerCase();
        const triggerSeason = trigger.season.toLowerCase();

        // Only trigger if the season matches AND we haven't triggered it this season yet
        if (currentSeason === triggerSeason) {
          // Check if we already triggered a cutscene this season
          if (this.state.lastSeasonTriggered === currentSeason) {
            return false; // Already triggered this season
          }
          return true; // Season matches and not yet triggered
        }
        return false;
      }

      case 'time': {
        const gameTime = TimeManager.getCurrentTime();
        const hourMatch = gameTime.hour === trigger.hour;
        const dayMatch = trigger.day === undefined || gameTime.day === trigger.day;
        const seasonMatch =
          trigger.season === undefined ||
          gameTime.season.toLowerCase() === trigger.season.toLowerCase();
        return hourMatch && dayMatch && seasonMatch;
      }

      case 'event':
        return trigger.eventId === context.eventId;

      default:
        return false;
    }
  }

  /**
   * Find and trigger cutscenes based on current game state
   * Returns the triggered cutscene ID or null
   */
  checkAndTriggerCutscenes(context: {
    playerPosition?: Position;
    currentMapId?: string;
    npcId?: string;
    nodeId?: string;
    eventId?: string;
  }): string | null {
    // Don't trigger if already playing
    if (this.state.isPlaying) {
      return null;
    }

    // Check all registered cutscenes
    for (const cutscene of this.cutsceneRegistry.values()) {
      // Skip if already completed and playOnce is true
      if (cutscene.playOnce && this.state.completedCutscenes.includes(cutscene.id)) {
        continue;
      }

      // Skip if still within cooldown window (for repeatable cutscenes)
      if (cutscene.cooldownMs !== undefined) {
        const lastPlayed = this.state.lastPlayedAt[cutscene.id];
        if (lastPlayed !== undefined && Date.now() - lastPlayed < cutscene.cooldownMs) {
          continue;
        }
      }

      // Check if trigger conditions are met
      if (this.checkTrigger(cutscene.trigger, context)) {
        // Start the cutscene
        const savedPosition =
          context.playerPosition && context.currentMapId
            ? { mapId: context.currentMapId, position: context.playerPosition }
            : undefined;

        if (this.startCutscene(cutscene.id, savedPosition)) {
          return cutscene.id;
        }
      }
    }

    return null;
  }

  /**
   * Manually trigger a cutscene by ID (for manual triggers)
   */
  triggerManualCutscene(
    triggerId: string,
    savedPosition?: { mapId: string; position: Position }
  ): boolean {
    // Find cutscene with matching manual trigger
    for (const cutscene of this.cutsceneRegistry.values()) {
      if (cutscene.trigger.type === 'manual' && cutscene.trigger.id === triggerId) {
        return this.startCutscene(cutscene.id, savedPosition);
      }
    }

    console.warn(`[CutsceneManager] No cutscene found with manual trigger: ${triggerId}`);
    return false;
  }

  /**
   * Get current state
   */
  getState(): CutsceneState {
    return { ...this.state };
  }

  /**
   * Whether cutscene audio has already been started for this cutscene ID — used by
   * CutscenePlayer to avoid restarting music when it remounts mid-cutscene (see the
   * loading-screen → gameplay-overlay swap in App.tsx).
   */
  hasAudioStarted(cutsceneId: string): boolean {
    return this.audioStartedForCutsceneId === cutsceneId;
  }

  /**
   * Record that cutscene audio has started, along with whatever music was playing
   * beforehand so it can be restored once the cutscene truly ends.
   */
  markAudioStarted(cutsceneId: string, previousMusic: string | null): void {
    this.audioStartedForCutsceneId = cutsceneId;
    this.previousMusicBeforeCutscene = previousMusic;
  }

  /**
   * The music that was playing before the current cutscene's audio took over.
   */
  getPreviousMusicBeforeCutscene(): string | null {
    return this.previousMusicBeforeCutscene;
  }

  /**
   * Clear cutscene audio bookkeeping once the cutscene has genuinely ended.
   */
  clearAudioState(): void {
    this.audioStartedForCutsceneId = null;
    this.previousMusicBeforeCutscene = null;
  }

  /**
   * Get current scene
   */
  getCurrentScene() {
    if (!this.state.currentCutscene) {
      return null;
    }
    return this.state.currentCutscene.scenes[this.state.currentSceneIndex] || null;
  }

  /**
   * Check if a cutscene has been completed
   */
  hasCompletedCutscene(cutsceneId: string): boolean {
    return this.state.completedCutscenes.includes(cutsceneId);
  }

  /**
   * Load state from saved data
   */
  loadState(savedCompletedCutscenes: string[], lastSeasonTriggered?: string): void {
    this.state.completedCutscenes = savedCompletedCutscenes;
    this.state.lastSeasonTriggered = lastSeasonTriggered;
    debugLog('CutsceneManager', `Loaded ${savedCompletedCutscenes.length} completed cutscenes`);
    if (lastSeasonTriggered) {
      debugLog('CutsceneManager', `Restored lastSeasonTriggered: ${lastSeasonTriggered}`);
    }
  }

  /**
   * Get completed cutscenes for saving
   */
  getCompletedCutscenes(): string[] {
    return [...this.state.completedCutscenes];
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: CutsceneState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify all listeners of state change
   */
  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }

  /**
   * Reset manager (for testing or new game)
   */
  reset(): void {
    this.state = {
      isPlaying: false,
      currentCutscene: null,
      currentSceneIndex: 0,
      completedCutscenes: [],
      lastPlayedAt: {},
    };
    this.notifyListeners();
  }
}

// Export singleton instance
export const cutsceneManager = new CutsceneManagerClass();
