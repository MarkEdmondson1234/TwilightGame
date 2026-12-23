/**
 * StaminaManager - Handles player stamina/energy system
 *
 * Manages:
 * - Stamina drain from walking and activities
 * - Stamina restoration from food and home rest
 * - Exhaustion detection and handling
 *
 * Design:
 * - Drains when walking or performing activities (farming, foraging, cooking)
 * - Past bedtime (21:30), drains passively even when standing still
 * - Being at home slowly restores stamina
 * - Full stamina restore on new session (handled in GameState loadState)
 */

import { STAMINA } from '../constants';
import { gameState } from '../GameState';
import { eventBus, GameEvent } from './EventBus';
import { TimeManager } from './TimeManager';
import { debugLog } from './debugLog';

export type ActivityType =
  | 'till'
  | 'plant'
  | 'water'
  | 'harvest'
  | 'forage'
  | 'mine'
  | 'cook'
  | 'mess_clean'
  | 'clear_boulder_large'
  | 'clear_boulder_medium'
  | 'clear_boulder_small';

/**
 * Callbacks required by StaminaManager
 * Note: Stamina state is now managed via gameState + EventBus
 */
export interface StaminaCallbacks {
  showToast: (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  teleportHome: () => boolean; // Returns true if cutscene started (toast already suppressed by cutscene)
}

class StaminaManagerClass {
  private callbacks: StaminaCallbacks | null = null;
  private hasShownLowWarning = false;
  private isInitialised = false;
  private lastEmittedValue = -1;
  private lastCommitTime = 0;
  private lastCommittedValue = -1;

  /**
   * Initialise the stamina manager with callbacks
   */
  initialise(callbacks: StaminaCallbacks): void {
    this.callbacks = callbacks;
    this.isInitialised = true;
    this.hasShownLowWarning = false;
    debugLog('StaminaManager', 'Initialised');
  }

  /**
   * Emit stamina changed event via EventBus
   */
  private emitStaminaChanged(): void {
    const current = gameState.getStamina();
    this.lastEmittedValue = current;
    eventBus.emit(GameEvent.STAMINA_CHANGED, {
      value: current,
      maxValue: STAMINA.MAX,
    });
  }

  /**
   * Write a per-frame stamina change without waking the rest of the game.
   *
   * The continuous drains and restores in update() run on every frame, and
   * routing each through gameState.setStamina() meant a notify() per frame: the
   * HUD re-rendered at 60 Hz and a full-save JSON.stringify to localStorage was
   * scheduled continuously (design_docs/planned/PERFORMANCE_MOBILE_PLAN.md §3.1,
   * cause D). Instead the value is written quietly, the bar hears about it when
   * the whole number changes, and the state is committed (notify + save) at
   * most once per STAMINA.COMMIT_INTERVAL_MS or when it reaches an edge.
   */
  private applyContinuous(delta: number): number {
    const next = Math.max(0, Math.min(STAMINA.MAX, gameState.getStamina() + delta));
    gameState.setStaminaQuiet(next);

    if (Math.floor(next) !== Math.floor(this.lastEmittedValue)) {
      this.emitStaminaChanged();
    }

    const now = Date.now();
    const atEdge = next <= 0 || next >= STAMINA.MAX;
    if (
      next !== this.lastCommittedValue &&
      (atEdge || now - this.lastCommitTime >= STAMINA.COMMIT_INTERVAL_MS)
    ) {
      this.commit();
    }
    return next;
  }

  /** Notify listeners and schedule a save with the current stamina value. */
  private commit(): void {
    this.lastCommitTime = Date.now();
    this.lastCommittedValue = gameState.getStamina();
    gameState.setStamina(this.lastCommittedValue);
  }

  /** Continuous drain (per frame), returns true if exhausted. */
  private drainStamina(amount: number): boolean {
    return this.applyContinuous(-amount) <= 0;
  }

  /** Continuous restore (per frame). */
  private restoreStamina(amount: number): void {
    this.applyContinuous(amount);
  }

  /** Discrete drain (an activity cost): commits and announces immediately. */
  private drainStaminaNow(amount: number): boolean {
    const next = Math.max(0, gameState.getStamina() - amount);
    this.setStaminaNow(next);
    return next <= 0;
  }

  /** Discrete restore (food, potion): commits and announces immediately. */
  private restoreStaminaNow(amount: number): void {
    this.setStaminaNow(Math.min(STAMINA.MAX, gameState.getStamina() + amount));
  }

  private setStaminaNow(value: number): void {
    gameState.setStamina(value);
    this.lastCommitTime = Date.now();
    this.lastCommittedValue = value;
    this.emitStaminaChanged();
  }

  /**
   * Restore stamina to full
   */
  private restoreStaminaFull(): void {
    this.setStaminaNow(STAMINA.MAX);
  }

  /**
   * Update stamina based on player state
   * Call this from the game loop each frame
   *
   * @param deltaTime - Time since last frame in seconds
   * @param isWalking - Whether the player is currently walking
   * @param mapId - Current map ID (for home restoration)
   * @param isOnLavaTile - Whether the player is standing on a lava lake tile
   * @param isOnBed - Whether the player is resting on a placed furniture bed
   * @param isOnBench - Whether the player is resting on an outdoor garden bench
   * @returns true if player became exhausted this frame
   */
  update(
    deltaTime: number,
    isWalking: boolean,
    mapId: string,
    isOnLavaTile = false,
    isOnBed = false,
    isOnBench = false
  ): boolean {
    if (!this.callbacks || !this.isInitialised) {
      return false;
    }

    const currentStamina = gameState.getStamina();

    // Bed restoration (faster passive restore while resting on a placed bed; suppresses all drains)
    if (isOnBed) {
      const restoreAmount = STAMINA.BED_RESTORE_PER_SECOND * deltaTime;
      if (currentStamina < STAMINA.MAX) {
        this.restoreStamina(restoreAmount);
        if (gameState.getStamina() > STAMINA.LOW_THRESHOLD) {
          this.hasShownLowWarning = false;
        }
      }
      return false; // Resting in bed suppresses all drains and exhaustion
    }

    // Bench restoration (slow outdoor rest; suppresses drains but much slower than bed)
    if (isOnBench) {
      const restoreAmount = STAMINA.BENCH_RESTORE_PER_SECOND * deltaTime;
      if (currentStamina < STAMINA.MAX) {
        this.restoreStamina(restoreAmount);
        if (gameState.getStamina() > STAMINA.LOW_THRESHOLD) {
          this.hasShownLowWarning = false;
        }
      }
      return false; // Resting on bench suppresses drains
    }

    // Home restoration (slow passive restore while at home)
    if (mapId === 'mums_kitchen' || mapId === 'home_upstairs') {
      const restoreAmount = STAMINA.HOME_RESTORE_PER_SECOND * deltaTime;
      if (currentStamina < STAMINA.MAX) {
        this.restoreStamina(restoreAmount);
        // Reset warning when stamina recovers above threshold
        if (gameState.getStamina() > STAMINA.LOW_THRESHOLD) {
          this.hasShownLowWarning = false;
        }
      }
      return false; // Can't exhaust while at home
    }

    // Lava lake hazard drain (whenever standing on a lava lake, regardless of other state)
    if (isOnLavaTile) {
      const lavaDrain = STAMINA.LAVA_LAKE_DRAIN_PER_SECOND * deltaTime;
      const exhausted = this.drainStamina(lavaDrain);
      this.checkLowStaminaWarning();
      if (exhausted) {
        this.handleExhaustion();
        return true;
      }
    }

    // Late-night passive drain (after bedtime, even when standing still)
    const currentHour = TimeManager.getCurrentTime().hour;
    const isPastBedtime = currentHour >= STAMINA.BEDTIME_HOUR || currentHour < 5;

    if (isPastBedtime) {
      const lateNightDrain = STAMINA.LATE_NIGHT_DRAIN_PER_SECOND * deltaTime;
      const exhausted = this.drainStamina(lateNightDrain);
      this.checkLowStaminaWarning();
      if (exhausted) {
        this.handleExhaustion();
        return true;
      }
    }

    // Walking drain (only when moving, stacks with late-night drain)
    if (isWalking) {
      const drainAmount = STAMINA.WALKING_DRAIN_PER_SECOND * deltaTime;
      const exhausted = this.drainStamina(drainAmount);

      // Check for low stamina warning
      this.checkLowStaminaWarning();

      if (exhausted) {
        this.handleExhaustion();
        return true;
      }
    }

    return false;
  }

  /**
   * Perform an activity that costs stamina
   * @returns true if the activity was performed, false if not enough stamina
   */
  performActivity(activity: ActivityType): boolean {
    if (!this.callbacks || !this.isInitialised) {
      return true; // Allow activity if not initialised
    }

    const cost = this.getActivityCost(activity);
    const currentStamina = gameState.getStamina();

    // Allow activity if we have any stamina (will exhaust after)
    if (currentStamina <= 0) {
      this.callbacks.showToast("You're too tired to do that!", 'warning');
      return false;
    }

    const exhausted = this.drainStaminaNow(cost);
    eventBus.emit(GameEvent.STAMINA_ACTIVITY_PERFORMED, { activity, cost });
    this.checkLowStaminaWarning();

    if (exhausted) {
      this.handleExhaustion();
    }

    return true;
  }

  /**
   * Eat food to restore stamina
   * @param isMastered - if true, applies 1.5× mastery bonus
   * @returns the amount of stamina restored
   */
  eatFood(foodId: string, isMastered = false): number {
    if (!this.isInitialised) {
      return 0;
    }

    const base = STAMINA.FOOD_RESTORATION[foodId] ?? 10; // Default 10 if unknown food
    const restoration = isMastered ? Math.round(base * STAMINA.MASTERY_FOOD_MULTIPLIER) : base;
    this.restoreStaminaNow(restoration);

    // Reset warning if stamina recovers
    if (gameState.getStamina() > STAMINA.LOW_THRESHOLD) {
      this.hasShownLowWarning = false;
    }

    return restoration;
  }

  /**
   * Restore stamina from a potion effect
   */
  restoreFromPotion(amount: number): void {
    if (!this.isInitialised) {
      return;
    }

    if (amount >= STAMINA.MAX) {
      this.restoreStaminaFull();
    } else {
      this.restoreStaminaNow(amount);
    }

    // Reset warning if stamina recovers
    if (gameState.getStamina() > STAMINA.LOW_THRESHOLD) {
      this.hasShownLowWarning = false;
    }
  }

  /**
   * Get the stamina cost for an activity. Public so callers can show it
   * (e.g. in a toast) without duplicating the STAMINA constant lookup.
   */
  getActivityCost(activity: ActivityType): number {
    switch (activity) {
      case 'till':
        return STAMINA.TILL_COST;
      case 'plant':
        return STAMINA.PLANT_COST;
      case 'water':
        return STAMINA.WATER_COST;
      case 'harvest':
        return STAMINA.HARVEST_COST;
      case 'forage':
        return STAMINA.FORAGE_COST;
      case 'mine':
        return STAMINA.MINE_COST;
      case 'cook':
        return STAMINA.COOK_COST;
      case 'mess_clean':
        return STAMINA.MESS_CLEAN_COST;
      case 'clear_boulder_large':
        return STAMINA.BOULDER_LARGE_COST;
      case 'clear_boulder_medium':
        return STAMINA.BOULDER_MEDIUM_COST;
      case 'clear_boulder_small':
        return STAMINA.BOULDER_SMALL_COST;
      default:
        return 1;
    }
  }

  /**
   * Check and show low stamina warning
   */
  private checkLowStaminaWarning(): void {
    if (!this.callbacks || this.hasShownLowWarning) {
      return;
    }

    const currentStamina = gameState.getStamina();
    if (currentStamina <= STAMINA.LOW_THRESHOLD && currentStamina > 0) {
      this.callbacks.showToast("You're feeling tired... find something to eat!", 'warning');
      this.hasShownLowWarning = true;
    }
  }

  /**
   * Trigger exhaustion from external code (e.g. combat defeat).
   * Shows toast, teleports home, restores stamina.
   */
  triggerExhaustion(): void {
    this.handleExhaustion();
  }

  /**
   * Handle player exhaustion (teleport home)
   */
  private handleExhaustion(): void {
    if (!this.callbacks) {
      return;
    }

    const cutsceneStarted = this.callbacks.teleportHome();
    // Only show the toast if the cutscene didn't play (cutscene conveys the collapse narrative)
    if (!cutsceneStarted) {
      this.callbacks.showToast('You collapsed from exhaustion...', 'warning');
    }
    this.restoreStaminaFull();
    this.hasShownLowWarning = false;
  }

  /**
   * Reset manager state (e.g., on game reset)
   */
  reset(): void {
    this.hasShownLowWarning = false;
    this.lastEmittedValue = -1;
    this.lastCommitTime = 0;
    this.lastCommittedValue = -1;
  }
}

// Export singleton instance
export const staminaManager = new StaminaManagerClass();
