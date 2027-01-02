import { type NPC, type Position, Direction, NPCBehavior, isTileSolid } from './types';
import { getTileData, getTileCoords } from './utils/mapUtils';
import { PLAYER_SIZE } from './constants';
import { metadataCache } from './utils/MetadataCache';
import { TimeManager, type Season } from './utils/TimeManager';
import { eventBus, GameEvent } from './utils/EventBus';
import { audioManager } from './utils/AudioManager';
import { createDecisionRandom, slotPhaseOffset } from './utils/seededRandom';
import { debugLog } from './utils/debugLog';
import { findGridPath } from './utils/gridPath';
import { canSee, stepTowards } from './utils/npcs/mine/pursuit';

/**
 * NPCManager - Single Source of Truth for all NPC data
 *
 * Manages:
 * - NPC registration per map
 * - NPC positions and states
 * - NPC behaviors and movement
 * - NPC interaction detection
 * - NPC visibility conditions (seasonal, time of day, weather)
 * - Seasonal NPC locations and map transitions
 *
 * Following SSoT principle from CLAUDE.md
 */

interface NPCState {
  npc: NPC;
  lastMoveTime: number;
  moveDirection: Direction | null;
  moveDuration: number; // How long to move in current direction (ms)
  waitDuration: number; // How long to wait before next move (ms)
  isWaiting: boolean;
  /** Absolute wander slot this NPC last made a decision in (see WANDER_SLOT_MS) */
  lastWanderSlot?: number;
  isInDialogue: boolean; // Freeze movement when talking to player
  baseMapId: string; // Original map where NPC was registered
  basePosition: Position; // Original position when NPC was created
  baseDirection: Direction; // Original direction when NPC was created
  baseScale?: number; // Current base scale (state-based overrides restore to this); mutated by seasonal/event scale overrides
  defaultScale?: number; // True original scale from NPC creation, never mutated — fallback for seasons without a scale override
  // Proximity trigger tracking
  previousState?: string; // State before proximity trigger (for recovery)
  proximityRecoveryStartTime?: number; // Timestamp when player left proximity zone
  // Hostile NPC pursuit tracking
  lastCombatTime?: number; // Timestamp of last combat trigger (for cooldown)
  isPursuing?: boolean; // Currently in pursuit mode
  trail?: { x: number; y: number; path: Position[] | null; retryAt: number };
  // PATROL tracking
  patrolIndex?: number; // Index into the NPC's patrolPath of the waypoint being walked toward
}

/**
 * How long a getCurrentMapNPCs() answer may be reused. Well under one frame:
 * the cache exists to serve the several calls made within a single frame, and
 * updateNPCs drops it at the start of every frame anyway.
 */
const VISIBLE_NPC_CACHE_MAX_AGE_MS = 8;

class NPCManagerClass {
  private npcsByMap: Map<string, NPC[]> = new Map();
  private visibleNPCCache: { mapId: string; at: number; npcs: NPC[] } | null = null;
  /**
   * Bumped whenever anything the renderer draws changes: an NPC moved or
   * animated, or the list itself changed. The PixiJS NPC layer polls this once
   * per frame instead of being driven by a React re-render per NPC step.
   */
  private npcVersion = 0;
  private npcStates: Map<string, NPCState> = new Map();
  private currentMapId: string | null = null;
  private currentSeason: Season | null = null;

  // Global NPC registry for NPCs with seasonal locations (can appear on multiple maps)
  private globalNPCs: Map<string, NPC> = new Map();

  // Temporary position overrides applied during special events (e.g. Yule celebration)
  private eventOverrides: Map<string, Position> = new Map();

  // NPCs frozen in place during scripted events (separate from isInDialogue so talking doesn't unfreeze them)
  private frozenNPCIds: Set<string> = new Set();

  private readonly NPC_SPEED = 1.0; // tiles per second

  /** Default dwell time at each PATROL waypoint, in ms. */
  private readonly PATROL_DEFAULT_PAUSE_MS = 1500;
  /** How close (in tiles) a patrolling NPC must get to a waypoint to count as arrived. */
  private readonly PATROL_ARRIVAL_EPSILON = 0.05;

  /**
   * Length of one wander decision slot, in milliseconds.
   *
   * Wander decisions are keyed to absolute wall-clock slots rather than to
   * accumulated local state, so every client picks the same direction for the
   * same NPC at the same instant — no bandwidth, no host, no handoff. This is
   * the same technique WeatherManager uses for weather.
   *
   * Caveat, deliberately not hidden: identical *decisions* do not guarantee
   * identical *positions*. Two clients that started watching an NPC at
   * different times, or that reached a wall from different places, can still
   * drift apart. Full convergence would need the wander expressed as a
   * closed-form function of time; this gets the shared-moment benefit
   * ("look, the deer!") for a fraction of the risk.
   */
  private readonly WANDER_SLOT_MS = 2500;
  private readonly NPC_SIZE = PLAYER_SIZE; // Same size as player

  /**
   * Register NPCs for a specific map
   */
  registerNPCs(mapId: string, npcs: NPC[]): void {
    this.npcsByMap.set(mapId, npcs);
    this.invalidateVisibleNPCs();

    // Initialize state for each NPC (only if not already initialized)
    npcs.forEach((npc) => {
      // If NPC has seasonal locations, add to global registry
      if (npc.seasonalLocations) {
        this.globalNPCs.set(npc.id, npc);
      }

      if (!this.npcStates.has(npc.id)) {
        this.npcStates.set(npc.id, {
          npc,
          lastMoveTime: Date.now(),
          moveDirection: null,
          moveDuration: 0,
          waitDuration: 0,
          isWaiting: true,
          isInDialogue: false,
          baseMapId: mapId,
          basePosition: { ...npc.position },
          baseDirection: npc.direction,
          baseScale: npc.scale,
          defaultScale: npc.scale,
          patrolIndex: 0,
        });
      } else {
        // Update baseScale on re-registration (e.g., shop fox has different scale than village fox)
        const state = this.npcStates.get(npc.id)!;
        state.trail = undefined;
        state.baseScale = npc.scale;
        state.defaultScale = npc.scale;
      }
    });

    debugLog('NPCManager', `Registered ${npcs.length} NPCs for map: ${mapId}`);

    // Reset entry animations for NPCs being registered on the current map
    // This handles background-image maps where NPCs are registered via loadLayers()
    // after setCurrentMap() has already been called
    if (mapId === this.currentMapId) {
      this.resetEntryAnimations(npcs);
    }
  }

  /** The map NPC updates and lookups currently run against. */
  getCurrentMapId(): string | null {
    return this.currentMapId;
  }

  /**
   * Set the current active map
   */
  setCurrentMap(mapId: string): void {
    this.currentMapId = mapId;
    this.invalidateVisibleNPCs();

    // Reset entry animations for NPCs already registered on this map
    const npcs = this.getNPCsForMap(mapId);
    if (npcs.length > 0) {
      this.resetEntryAnimations(npcs);
    }
  }

  /**
   * Reset entry animations for NPCs that have walk-in behaviour
   * Moves NPCs to their start position and transitions to walk state
   */
  private resetEntryAnimations(npcs: NPC[]): void {
    for (const npc of npcs) {
      if (!npc.entryAnimation) continue;

      const entry = npc.entryAnimation;

      // Move NPC to start position
      npc.position = { ...entry.startPosition };

      // Set walk direction
      if (entry.walkDirection !== undefined) {
        npc.direction = entry.walkDirection;
      }

      // Transition to walk state
      if (npc.animatedStates && npc.animatedStates.states[entry.walkState]) {
        this.transitionNPCState(npc.id, entry.walkState);
      }

      // Play entry sound effect (e.g., fox humming)
      if (entry.sound && audioManager.hasSound(entry.sound)) {
        audioManager.playSfx(entry.sound);
      }

      debugLog(
        'NPCManager',
        `Entry animation: ${npc.id} starts at (${entry.startPosition.x}, ${entry.startPosition.y})`
      );
    }
  }

  /**
   * Check if an NPC is visible based on its visibility conditions
   * Checks season, time of day, weather, and day schedule
   */
  isNPCVisible(npc: NPC): boolean {
    if (npc.customVisibility && !npc.customVisibility()) {
      return false;
    }

    if (!npc.visibilityConditions) {
      return true; // No conditions means always visible
    }

    const conditions = npc.visibilityConditions;
    const currentTime = TimeManager.getCurrentTime();

    // Check season condition (supports single value or array)
    if (conditions.season) {
      const allowed = Array.isArray(conditions.season) ? conditions.season : [conditions.season];
      if (
        !allowed.includes(
          currentTime.season.toLowerCase() as 'spring' | 'summer' | 'autumn' | 'winter'
        )
      ) {
        return false;
      }
    }

    // Check time of day condition (supports single value or array)
    if (conditions.timeOfDay) {
      const allowed = Array.isArray(conditions.timeOfDay)
        ? conditions.timeOfDay
        : [conditions.timeOfDay];
      if (!allowed.includes(currentTime.timeOfDay.toLowerCase() as 'day' | 'night')) {
        return false;
      }
    }

    // Check day schedule (periodic presence: NPC visible for first N days of each cycle)
    if (conditions.daySchedule) {
      const { cycleLength, presentDays } = conditions.daySchedule;
      if (currentTime.totalDays % cycleLength >= presentDays) {
        return false;
      }
    }

    // Weather conditions can be added here in the future
    // if (conditions.weather && conditions.weather !== currentWeather) {
    //   return false;
    // }

    return true; // All conditions passed
  }

  /**
   * Get all NPCs for a specific map
   */
  getNPCsForMap(mapId: string): NPC[] {
    return this.npcsByMap.get(mapId) || [];
  }

  /**
   * Get all NPCs for the current map (filtered by visibility conditions)
   */
  getCurrentMapNPCs(): NPC[] {
    if (!this.currentMapId) return [];
    // This is asked several times per frame (movement, animation, proximity,
    // fairies, the renderer, interaction lookups) and each answer re-filtered
    // the map's NPCs through isNPCVisible, which reads the game clock per NPC.
    // Answer once per frame: the cache is dropped at the top of updateNPCs and
    // by every method that adds, removes or relocates an NPC.
    const cache = this.visibleNPCCache;
    const now = Date.now();
    if (
      cache &&
      cache.mapId === this.currentMapId &&
      now - cache.at < VISIBLE_NPC_CACHE_MAX_AGE_MS
    ) {
      return cache.npcs;
    }
    const allNPCs = this.getNPCsForMap(this.currentMapId);
    // Filter by visibility conditions (seasonal creatures, time-based NPCs, etc.)
    const npcs = allNPCs.filter((npc) => this.isNPCVisible(npc));
    this.visibleNPCCache = { mapId: this.currentMapId, at: now, npcs };
    return npcs;
  }

  /** Forget the per-frame visible-NPC answer (call after any NPC list change). */
  private invalidateVisibleNPCs(): void {
    this.visibleNPCCache = null;
    this.npcVersion++;
  }

  /**
   * A counter that changes whenever an NPC moved, animated, appeared or left.
   * Compare against a remembered value to know whether to redraw — cheaper
   * than an event per frame, and it never touches React.
   */
  getVersion(): number {
    return this.npcVersion;
  }

  /**
   * Get NPC by ID from current map (respects visibility conditions)
   */
  getNPCById(npcId: string): NPC | null {
    const npcs = this.getCurrentMapNPCs();
    return npcs.find((npc) => npc.id === npcId) || null;
  }

  /**
   * Start a fight with a hostile NPC.
   *
   * The one entry point for combat, whether the NPC caught the player or the
   * player chose "Confront" from its menu. It freezes the NPC and emits
   * COMBAT_INITIATED, which is what App.tsx keys its post-combat cleanup on —
   * the passage opening and the goblin despawning. "Confront" used to open the
   * combat screen directly instead, so a fight started that way was won for
   * nothing: no passage, the goblin still standing, and a rematch seconds later.
   *
   * `route` is only for the log trail (`?debug=combat`), so a report of "we
   * beat it and nothing happened" can say which door the fight came in by.
   *
   * Returns false if the NPC is not hostile or is not on the current map.
   */
  initiateCombat(
    npcId: string,
    route: 'contact' | 'confront' = 'contact',
    now: number = Date.now()
  ): boolean {
    const npc = this.getNPCById(npcId);
    const state = this.npcStates.get(npcId);
    if (!npc?.hostileConfig || !state) {
      console.warn(
        `[Combat] Cannot start a fight with ${npcId} (${route}): ` +
          (!npc
            ? `not on map ${this.currentMapId}`
            : !npc.hostileConfig
              ? 'not hostile'
              : 'no state')
      );
      return false;
    }

    debugLog(
      'Combat',
      `Fight started with ${npc.name} (${npc.id}) by ${route} on ${this.currentMapId} at ` +
        `(${npc.position.x.toFixed(1)}, ${npc.position.y.toFixed(1)})`
    );
    state.trail = undefined;
    state.lastCombatTime = now;
    state.isPursuing = false;
    state.isInDialogue = true; // Freeze during combat
    const portrait = npc.portraitSprite || npc.dialogueSprite || npc.sprite;
    eventBus.emit(GameEvent.COMBAT_INITIATED, {
      npcId: npc.id,
      npcName: npc.name,
      npcSprite: portrait,
      miniGameId: npc.hostileConfig.combatMiniGameId,
    });
    return true;
  }

  /** Unfreeze a hostile NPC after combat ends (allows pursuit to resume after cooldown). */
  unfreezeNPC(npcId: string): void {
    const state = this.npcStates.get(npcId);
    if (state) {
      state.isInDialogue = false;
    }
  }

  /** Freeze a wandering NPC in place during a scripted event (e.g. Yule celebration). */
  freezeWandering(npcId: string): void {
    this.frozenNPCIds.add(npcId);
  }

  /** Unfreeze a wandering NPC after the scripted event ends. */
  unfreezeWandering(npcId: string): void {
    this.frozenNPCIds.delete(npcId);
  }

  /**
   * Check if there's an NPC at or near a position (respects visibility conditions)
   */
  getNPCAtPosition(position: Position, radius: number = 1.5): NPC | null {
    const npcs = this.getCurrentMapNPCs();

    for (const npc of npcs) {
      // Skip NPCs performing entry walk-in animation
      if (npc.entryAnimation && npc.animatedStates?.currentState === npc.entryAnimation.walkState) {
        continue;
      }

      const dx = Math.abs(npc.position.x - position.x);
      const dy = Math.abs(npc.position.y - position.y);
      const distance = Math.sqrt(dx * dx + dy * dy);

      const interactionRadius = npc.interactionRadius || radius;
      if (distance <= interactionRadius) {
        return npc;
      }
    }

    return null;
  }

  /**
   * Update NPC position (for animated/moving NPCs)
   */
  updateNPCPosition(npcId: string, newPosition: Position): void {
    const npc = this.getNPCById(npcId);
    if (npc) {
      npc.position = newPosition;
    }
  }

  /**
   * Update NPC direction (for animated NPCs)
   */
  updateNPCDirection(npcId: string, direction: Direction): void {
    const npc = this.getNPCById(npcId);
    if (npc) {
      npc.direction = direction;
    }
  }

  /** Follow tile centres round bends. Cache misses too, so a sealed path costs
   * one bounded search per second while the player stays on the same tile. */
  private followScent(
    state: NPCState,
    start: Position,
    goal: Position,
    now: number,
    maxSteps: number
  ): Position | undefined {
    const { x, y } = getTileCoords(goal);
    let trail = state.trail;
    if (!trail || trail.x !== x || trail.y !== y || (!trail.path && now >= trail.retryAt)) {
      // Neighbouring collision scans overlap. Resolve each tile only once per search.
      const rows = new Map<number, Map<number, ReturnType<typeof getTileData>>>();
      const tileAt = (tx: number, ty: number) => {
        let row = rows.get(ty);
        if (!row) {
          row = new Map();
          rows.set(ty, row);
        }
        if (!row.has(tx)) row.set(tx, getTileData(tx, ty));
        return row.get(tx) ?? null;
      };
      const path = findGridPath(
        getTileCoords(start),
        { x, y },
        (tx, ty) =>
          !!tileAt(tx, ty) && !this.checkCollision({ x: tx + 0.5, y: ty + 0.5 }, false, tileAt),
        maxSteps
      );
      trail = { x, y, path, retryAt: now + 1000 };
      state.trail = trail;
    }
    const path = trail.path;
    if (!path) return undefined;
    if (path.length && Math.hypot(path[0].x - start.x, path[0].y - start.y) < 0.001) {
      path.shift();
    }
    return path[0] ?? goal;
  }

  /** Whether a point is inside a wall. Scenery drawn over several tiles can be seen past. */
  private readonly isWallAt = (x: number, y: number): boolean => {
    const tile = getTileData(Math.floor(x), Math.floor(y));
    return !!tile && isTileSolid(tile.collisionType) && !metadataCache.isMultiTileSprite(tile.type);
  };

  /**
   * Check if position would collide with solid tiles or multi-tile sprites
   * Uses the same collision detection logic as the player (from useCollisionDetection.ts)
   */
  private checkCollision(pos: Position, canFly: boolean = false, tileAt = getTileData): boolean {
    const halfSize = this.NPC_SIZE / 2;
    const minTileX = Math.floor(pos.x - halfSize);
    const maxTileX = Math.floor(pos.x + halfSize);
    const minTileY = Math.floor(pos.y - halfSize);
    const maxTileY = Math.floor(pos.y + halfSize);

    // Flying NPCs bypass tile/sprite collision but must stay within map bounds
    if (canFly) {
      for (let y = minTileY; y <= maxTileY; y++) {
        for (let x = minTileX; x <= maxTileX; x++) {
          if (tileAt(x, y) === null) return true; // Out of bounds
        }
      }
      return false;
    }

    // First check regular tile collision
    for (let y = minTileY; y <= maxTileY; y++) {
      for (let x = minTileX; x <= maxTileX; x++) {
        const tileData = tileAt(x, y);
        if (
          tileData &&
          isTileSolid(tileData.collisionType) &&
          !metadataCache.isMultiTileSprite(tileData.type)
        ) {
          return true;
        }
      }
    }

    // Check for multi-tile sprite collision in a wider area
    // Need to check tiles that might have sprites extending into NPC position
    const searchRadius = 10; // Large enough to catch any sprite
    for (let tileY = minTileY - searchRadius; tileY <= maxTileY + searchRadius; tileY++) {
      for (let tileX = minTileX - searchRadius; tileX <= maxTileX + searchRadius; tileX++) {
        const tileData = tileAt(tileX, tileY);
        const spriteMetadata = tileData ? metadataCache.getMetadata(tileData.type) : undefined;

        if (spriteMetadata && tileData && isTileSolid(tileData.collisionType)) {
          // Use collision-specific dimensions if provided, otherwise use sprite dimensions
          const collisionWidth = spriteMetadata.collisionWidth ?? spriteMetadata.spriteWidth;
          const collisionHeight = spriteMetadata.collisionHeight ?? spriteMetadata.spriteHeight;
          const collisionOffsetX = spriteMetadata.collisionOffsetX ?? spriteMetadata.offsetX;
          const collisionOffsetY = spriteMetadata.collisionOffsetY ?? spriteMetadata.offsetY;

          // Calculate collision bounds based on tile position and metadata
          const spriteLeft = tileX + collisionOffsetX;
          const spriteRight = spriteLeft + collisionWidth;
          const spriteTop = tileY + collisionOffsetY;
          const spriteBottom = spriteTop + collisionHeight;

          // Check if NPC position overlaps with collision bounds
          if (
            pos.x + halfSize > spriteLeft &&
            pos.x - halfSize < spriteRight &&
            pos.y + halfSize > spriteTop &&
            pos.y - halfSize < spriteBottom
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private isStandingStill(npc: NPC): boolean {
    const state = this.npcStates.get(npc.id);
    return (
      npc.behavior === NPCBehavior.STATIC ||
      this.frozenNPCIds.has(npc.id) ||
      !state ||
      state.isWaiting ||
      state.isInDialogue
    );
  }

  /**
   * Update animated NPC states (for NPCs with state machines like the cat)
   * Returns true if any animation frame changed (needs re-render)
   */
  private updateAnimatedStates(currentTime: number): boolean {
    const npcs = this.getCurrentMapNPCs();
    let anyAnimationChanged = false;

    npcs.forEach((npc) => {
      if (!npc.animatedStates) return;

      const states = npc.animatedStates;
      const currentState = states.states[states.currentState];
      if (!currentState) return;

      // Determine which sprite array to use based on direction
      let spriteArray = currentState.sprites; // Default fallback

      if (currentState.directionalSprites) {
        const dirSprites = currentState.directionalSprites;
        switch (npc.direction) {
          case Direction.Up:
            if (dirSprites.up && dirSprites.up.length > 0) spriteArray = dirSprites.up;
            break;
          case Direction.Down:
            if (dirSprites.down && dirSprites.down.length > 0) spriteArray = dirSprites.down;
            break;
          case Direction.Left:
            if (dirSprites.left && dirSprites.left.length > 0) spriteArray = dirSprites.left;
            break;
          case Direction.Right:
            if (dirSprites.right && dirSprites.right.length > 0) spriteArray = dirSprites.right;
            break;
        }
      }

      const npcState = this.npcStates.get(npc.id);
      if (currentState.idleSprites && this.isStandingStill(npc)) {
        // Turns round to talk, whichever way it was facing
        spriteArray =
          (npc.direction === Direction.Up && !npcState?.isInDialogue
            ? currentState.idleUpSprites
            : undefined) ?? currentState.idleSprites;
      }

      // Apply per-state scale override (e.g., smaller during walk animation)
      if (npcState?.baseScale !== undefined) {
        const targetScale = currentState.scale ?? npcState.baseScale;
        if (npc.scale !== targetScale) {
          npc.scale = targetScale;
          anyAnimationChanged = true;
        }
      }

      // Update animation frame
      if (currentTime - states.lastFrameChange >= currentState.animationSpeed) {
        // Reset frame if sprite array changed (different length)
        if (states.currentFrame >= spriteArray.length) {
          states.currentFrame = 0;
        }
        states.currentFrame = (states.currentFrame + 1) % spriteArray.length;
        states.lastFrameChange = currentTime;

        // Update NPC sprite to current frame from appropriate array
        npc.sprite = spriteArray[states.currentFrame];
        anyAnimationChanged = true; // Animation frame changed
      } else {
        // Even when not advancing frame, ensure correct sprite array is used
        const oldSprite = npc.sprite;
        if (states.currentFrame >= spriteArray.length) {
          states.currentFrame = 0;
        }
        npc.sprite = spriteArray[states.currentFrame];
        if (npc.sprite !== oldSprite) {
          anyAnimationChanged = true; // Sprite changed due to direction change
        }
      }

      // Check for auto-transitions (duration-based state changes)
      if (currentState.duration && currentState.nextState) {
        const timeInState = currentTime - states.lastStateChange;
        if (timeInState >= currentState.duration) {
          this.transitionNPCState(npc.id, currentState.nextState);
          anyAnimationChanged = true; // State transition
        }
      }
    });

    return anyAnimationChanged;
  }

  /**
   * Transition an animated NPC to a new state
   */
  transitionNPCState(npcId: string, newState: string): void {
    const npc = this.getNPCById(npcId);
    if (!npc || !npc.animatedStates) return;

    const states = npc.animatedStates;
    if (!states.states[newState]) {
      console.warn(
        `[NPCManager] Invalid state transition: ${states.currentState} -> ${newState} for NPC ${npcId}`
      );
      return;
    }

    debugLog('NPCManager', `NPC ${npcId} transitioning: ${states.currentState} -> ${newState}`);

    states.currentState = newState;
    states.lastStateChange = Date.now();
    states.currentFrame = 0;
    states.lastFrameChange = Date.now();

    // Update sprite to first frame of new state
    const newStateData = states.states[newState];
    npc.sprite = newStateData.sprites[0];
  }

  /**
   * Trigger an event on an animated NPC (e.g., 'interact')
   */
  triggerNPCEvent(npcId: string, eventName: string): void {
    const npc = this.getNPCById(npcId);
    if (!npc || !npc.animatedStates) return;

    const states = npc.animatedStates;
    const currentState = states.states[states.currentState];

    if (currentState.transitionsTo && currentState.transitionsTo[eventName]) {
      const nextState = currentState.transitionsTo[eventName];
      this.transitionNPCState(npcId, nextState);
    }
  }

  /**
   * Check proximity triggers for all NPCs
   * Triggers state changes when player enters/leaves proximity zones
   * (e.g., possum plays dead when player approaches)
   */
  private checkProximityTriggers(playerPos: Position): boolean {
    const currentTime = Date.now();
    const npcs = this.getCurrentMapNPCs();
    let anyStateChanged = false;

    for (const npc of npcs) {
      if (!npc.animatedStates) continue;

      const npcState = this.npcStates.get(npc.id);
      if (!npcState) continue;

      // Calculate distance to player
      const dx = npc.position.x - playerPos.x;
      const dy = npc.position.y - playerPos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      // Check each state for proximity triggers
      for (const [stateName, state] of Object.entries(npc.animatedStates.states)) {
        if (!state.proximityTrigger) continue;

        const trigger = state.proximityTrigger;
        const currentStateName = npc.animatedStates.currentState;

        // If we're in a state WITH a trigger and player is within radius -> trigger
        if (currentStateName === stateName && distance <= trigger.radius) {
          // Store previous state for recovery
          npcState.previousState = currentStateName;
          npcState.proximityRecoveryStartTime = undefined; // Reset recovery timer
          this.transitionNPCState(npc.id, trigger.triggerState);
          anyStateChanged = true;
          break; // Only process one trigger per NPC per frame
        }

        // If we're in the TRIGGERED state and player has moved away -> recover
        if (currentStateName === trigger.triggerState) {
          const recoveryRadius = trigger.recoveryRadius ?? trigger.radius + 1.5;

          if (distance > recoveryRadius) {
            const recoveryDelay = trigger.recoveryDelay ?? 0;

            // Start recovery timer if not started
            if (npcState.proximityRecoveryStartTime === undefined) {
              npcState.proximityRecoveryStartTime = currentTime;
            }

            // Check if delay has passed
            if (currentTime - npcState.proximityRecoveryStartTime >= recoveryDelay) {
              const recoveryState = trigger.recoveryState ?? npcState.previousState ?? 'roaming';
              this.transitionNPCState(npc.id, recoveryState);
              npcState.proximityRecoveryStartTime = undefined;
              anyStateChanged = true;
            }
          } else {
            // Player came back within radius, reset recovery timer
            npcState.proximityRecoveryStartTime = undefined;
          }
          break; // Only process one trigger per NPC per frame
        }
      }
    }

    return anyStateChanged;
  }

  /**
   * Update NPC movement and behavior
   * Call this in the game loop with deltaTime (seconds) and optional player position
   * Returns true if any NPC moved or animation changed (needs re-render)
   *
   * @param deltaTime Time since last frame in seconds
   * @param playerPos Optional player position for proximity triggers
   */
  updateNPCs(deltaTime: number, playerPos?: Position): boolean {
    const currentTime = Date.now();
    this.invalidateVisibleNPCs(); // new frame: visibility conditions may have changed
    const npcs = this.getCurrentMapNPCs();
    let anyNPCMoved = false;

    // Update animated states for all NPCs (returns true if any animation changed)
    const animationChanged = this.updateAnimatedStates(currentTime);
    if (animationChanged) {
      anyNPCMoved = true;
    }

    // Check proximity triggers if player position provided
    if (playerPos) {
      const proximityChanged = this.checkProximityTriggers(playerPos);
      if (proximityChanged) {
        anyNPCMoved = true;
      }
    }

    npcs.forEach((npc) => {
      // Process entry animations (walk-in) regardless of behavior type
      if (npc.entryAnimation) {
        const entry = npc.entryAnimation;
        const currentState = npc.animatedStates?.currentState;

        // Only move during the walk state
        if (currentState === entry.walkState) {
          const speed = entry.speed ?? this.NPC_SPEED;
          const movement = speed * deltaTime;

          const dx = entry.targetPosition.x - npc.position.x;
          const dy = entry.targetPosition.y - npc.position.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance <= movement) {
            // Arrived at target - snap to position and transition to idle
            npc.position = { ...entry.targetPosition };
            this.transitionNPCState(npc.id, entry.idleState);
          } else {
            // Move towards target
            npc.position.x += (dx / distance) * movement;
            npc.position.y += (dy / distance) * movement;
          }
          anyNPCMoved = true;
        }
      }

      if (npc.behavior === NPCBehavior.STATIC) return; // Static NPCs don't move

      const state = this.npcStates.get(npc.id);
      if (!state) return;

      // Don't move if NPC is in dialogue
      if (state.isInDialogue) return;

      // Don't move if NPC is frozen for a scripted event (e.g. Yule celebration)
      if (this.frozenNPCIds.has(npc.id)) return;

      // HOSTILE PURSUIT — chase player and trigger combat on contact
      if (npc.hostileConfig && playerPos) {
        const hc = npc.hostileConfig;
        const dx = playerPos.x - npc.position.x;
        const dy = playerPos.y - npc.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // Check cooldown
        const cooldownElapsed =
          !state.lastCombatTime || currentTime - state.lastCombatTime >= hc.combatCooldownMs;

        const nearby = distance <= hc.detectionRadius && cooldownElapsed;
        const visible = nearby && canSee(npc.position, playerPos, this.isWallAt);
        let target: Position | undefined = visible ? playerPos : undefined;
        if (nearby && hc.tracksByScent && (!visible || state.trail?.path?.length)) {
          // Finish the bend at tile centres so the wolf clears the inside corner.
          target =
            this.followScent(state, npc.position, playerPos, currentTime, hc.detectionRadius * 2) ??
            target;
        } else {
          state.trail = undefined;
        }

        if (target) {
          // Switch to pursuing state if not already
          if (!state.isPursuing) {
            state.isPursuing = true;
            if (npc.animatedStates && npc.animatedStates.states['pursuing']) {
              this.transitionNPCState(npc.id, 'pursuing');
            }
          }

          // Contact — trigger combat
          if (visible && distance <= hc.contactRadius) {
            this.initiateCombat(npc.id, 'contact', currentTime);
            return; // Skip all other movement
          }

          // Move toward player
          const movement = this.NPC_SPEED * hc.pursuitSpeed * deltaTime;
          const towardsX = target.x - npc.position.x;
          const towardsY = target.y - npc.position.y;
          const step = Math.min(movement, Math.hypot(towardsX, towardsY));
          const newPos = stepTowards(npc.position, target, step, (position) =>
            this.checkCollision(position, npc.canFly)
          );

          if (Math.abs(towardsX) > Math.abs(towardsY)) {
            npc.direction = towardsX > 0 ? Direction.Right : Direction.Left;
          } else {
            npc.direction = towardsY > 0 ? Direction.Down : Direction.Up;
          }

          if (newPos) {
            npc.position = newPos;
            anyNPCMoved = true;
          }
          return; // Skip normal wander/follow
        } else if (state.isPursuing) {
          // Player left detection range — return to normal wandering
          state.isPursuing = false;
          if (npc.animatedStates) {
            // Return to first non-pursuing state
            const fallbackState =
              Object.keys(npc.animatedStates.states).find((s) => s !== 'pursuing') ?? 'standing';
            this.transitionNPCState(npc.id, fallbackState);
          }
        }
      }

      const timeSinceLastMove = currentTime - state.lastMoveTime;

      // FOLLOW behavior (for NPCs with followTarget)
      if (npc.followTarget) {
        const targetNPC = this.getNPCById(npc.followTarget);
        if (targetNPC) {
          const dx = targetNPC.position.x - npc.position.x;
          const dy = targetNPC.position.y - npc.position.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          // Follow if target is more than 2 tiles away, but not too close (stay 1-2 tiles away)
          if (distance > 2.0) {
            // Move towards target
            const movement = this.NPC_SPEED * deltaTime * 1.2; // Slightly faster to catch up
            const newPos = { ...npc.position };

            // Normalize direction and move
            const moveX = (dx / distance) * movement;
            const moveY = (dy / distance) * movement;

            newPos.x += moveX;
            newPos.y += moveY;

            // Update direction based on movement
            if (Math.abs(dx) > Math.abs(dy)) {
              npc.direction = dx > 0 ? Direction.Right : Direction.Left;
            } else {
              npc.direction = dy > 0 ? Direction.Down : Direction.Up;
            }

            // Check collision before moving (flying NPCs bypass obstacles)
            if (!this.checkCollision(newPos, npc.canFly)) {
              npc.position = newPos;
              anyNPCMoved = true;
            }
          }
        }
      }
      // WANDER behavior
      else if (npc.behavior === NPCBehavior.WANDER) {
        // If NPC has animated states, only move when in a "roaming" or "walking" state
        // This synchronizes movement with the animation state machine
        if (npc.animatedStates) {
          const currentAnimState = npc.animatedStates.currentState;
          // Only allow movement in states that should show walking animation
          if (currentAnimState !== 'roaming' && currentAnimState !== 'walking') {
            // Force waiting state when not in a movement animation state
            state.isWaiting = true;
            return; // Skip movement updates, just animate in place
          }
        }

        // Which absolute slot are we in? The per-NPC phase offset staggers
        // decisions so the whole village does not turn on the same tick.
        const phase = slotPhaseOffset(npc.id, this.WANDER_SLOT_MS);
        const slot = Math.floor((currentTime + phase) / this.WANDER_SLOT_MS);

        if (state.lastWanderSlot !== slot) {
          // New slot: decide where to go and for how long, from the slot seed.
          const random = createDecisionRandom(npc.id, slot);
          const directions = npc.allowedDirections?.length
            ? npc.allowedDirections
            : [Direction.Up, Direction.Down, Direction.Left, Direction.Right];

          state.lastWanderSlot = slot;
          state.moveDirection = directions[Math.floor(random() * directions.length)];
          // Move for part of the slot, then stand for the remainder — this
          // preserves the old 1-3s amble/1-4s pause rhythm within a fixed slot.
          state.moveDuration = 800 + random() * (this.WANDER_SLOT_MS - 1000);
          state.waitDuration = this.WANDER_SLOT_MS - state.moveDuration;
          state.isWaiting = false;
          state.lastMoveTime = currentTime;
          npc.direction = state.moveDirection;
        }

        if (state.isWaiting) {
          // Standing still until the next slot boundary — nothing to do.
        } else {
          // Moving. Not `timeSinceLastMove`: that was taken before a new slot reset the
          // clock, so it would end every walk on the frame it began.
          if (currentTime - state.lastMoveTime >= state.moveDuration) {
            // Stop moving for the rest of this slot
            state.isWaiting = true;
          } else {
            // Continue moving in current direction
            const movement = this.NPC_SPEED * deltaTime;
            const newPos = { ...npc.position };

            switch (state.moveDirection) {
              case Direction.Up:
                newPos.y -= movement;
                break;
              case Direction.Down:
                newPos.y += movement;
                break;
              case Direction.Left:
                newPos.x -= movement;
                break;
              case Direction.Right:
                newPos.x += movement;
                break;
            }

            // Check collision before moving (flying NPCs bypass obstacles)
            if (!this.checkCollision(newPos, npc.canFly)) {
              npc.position = newPos;
              anyNPCMoved = true; // NPC actually moved
            } else {
              // Hit an obstacle, try other directions before giving up
              const allDirections = [Direction.Up, Direction.Down, Direction.Left, Direction.Right];
              const otherDirections = allDirections.filter((d) => d !== state.moveDirection);

              // Shuffle other directions for variety. Seeded from the same
              // (npc, slot) pair, so two clients that hit the same wall pick
              // the same way out rather than diverging on the bounce.
              const fallbackRandom = createDecisionRandom(`${npc.id}:fallback`, slot);
              for (let i = otherDirections.length - 1; i > 0; i--) {
                const j = Math.floor(fallbackRandom() * (i + 1));
                [otherDirections[i], otherDirections[j]] = [otherDirections[j], otherDirections[i]];
              }

              let foundAlternative = false;
              for (const dir of otherDirections) {
                const altPos = { ...npc.position };
                switch (dir) {
                  case Direction.Up:
                    altPos.y -= movement;
                    break;
                  case Direction.Down:
                    altPos.y += movement;
                    break;
                  case Direction.Left:
                    altPos.x -= movement;
                    break;
                  case Direction.Right:
                    altPos.x += movement;
                    break;
                }
                if (!this.checkCollision(altPos, npc.canFly)) {
                  // Found a clear direction, switch to it
                  state.moveDirection = dir;
                  npc.direction = dir;
                  npc.position = altPos;
                  anyNPCMoved = true;
                  foundAlternative = true;
                  break;
                }
              }

              // Boxed in: stand until the next slot picks a new direction.
              if (!foundAlternative) {
                state.isWaiting = true;
              }
            }
          }
        }
      }

      // PATROL behaviour: walk the authored waypoint loop, dwelling at each stop.
      // Movement is axis-by-axis toward the current waypoint (like a person walking
      // a beat: step to line up, then step along), clamped so a step can never
      // overshoot the waypoint. Collisions hold the NPC in place rather than
      // skipping waypoints — a patrol must stay on its route; it resumes as soon
      // as the tile clears.
      else if (npc.behavior === NPCBehavior.PATROL && npc.patrolPath && npc.patrolPath.length > 0) {
        const path = npc.patrolPath;
        const pauseMs = npc.patrolPauseMs ?? this.PATROL_DEFAULT_PAUSE_MS;

        // Patrol NPCs with animated states move only in their walking animation
        // states, exactly like WANDER — the state machine owns when motion looks right.
        if (npc.animatedStates) {
          const currentAnimState = npc.animatedStates.currentState;
          if (currentAnimState !== 'roaming' && currentAnimState !== 'walking') {
            state.isWaiting = true;
            return; // Skip movement updates, just animate in place
          }
        }

        // Safety for re-registered NPCs whose path changed while off-map.
        if (state.patrolIndex === undefined || state.patrolIndex >= path.length) {
          state.patrolIndex = 0;
        }

        const target = path[state.patrolIndex];
        const dx = target.x - npc.position.x;
        const dy = target.y - npc.position.y;
        const step = this.NPC_SPEED * deltaTime;

        if (
          Math.abs(dx) <= this.PATROL_ARRIVAL_EPSILON &&
          Math.abs(dy) <= this.PATROL_ARRIVAL_EPSILON
        ) {
          // At the waypoint: dwell, then head for the next one (the path loops).
          if (!state.isWaiting) {
            state.isWaiting = true;
            state.lastMoveTime = currentTime;
          } else if (timeSinceLastMove >= pauseMs) {
            state.patrolIndex = (state.patrolIndex + 1) % path.length;
            state.isWaiting = false;
            state.lastMoveTime = currentTime;
          }
        } else {
          // Walk the dominant axis first, without overshooting the waypoint.
          const walkAxis = (axis: 'x' | 'y', delta: number): Position => {
            const pos = { ...npc.position };
            const move = Math.min(step, Math.abs(delta));
            if (axis === 'x') {
              pos.x += delta > 0 ? move : -move;
              npc.direction = delta > 0 ? Direction.Right : Direction.Left;
            } else {
              pos.y += delta > 0 ? move : -move;
              npc.direction = delta > 0 ? Direction.Down : Direction.Up;
            }
            return pos;
          };

          const primary: 'x' | 'y' = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
          const primaryDelta = primary === 'x' ? dx : dy;
          let newPos = walkAxis(primary, primaryDelta);

          if (!this.checkCollision(newPos, npc.canFly)) {
            npc.position = newPos;
            anyNPCMoved = true;
          } else {
            // Primary axis blocked (a wall, or an NPC standing in the way): try
            // the other axis this frame so a detour starts immediately, then
            // simply stand until the way clears — never skip the waypoint.
            const secondary: 'x' | 'y' = primary === 'x' ? 'y' : 'x';
            const secondaryDelta = secondary === 'x' ? dx : dy;
            if (Math.abs(secondaryDelta) > this.PATROL_ARRIVAL_EPSILON) {
              newPos = walkAxis(secondary, secondaryDelta);
              if (!this.checkCollision(newPos, npc.canFly)) {
                npc.position = newPos;
                anyNPCMoved = true;
              }
            }
          }
        }
      }
    });

    // Emit event if any NPC moved. The renderer does not listen for this — it
    // polls getVersion() per frame — so the event exists for DOM consumers,
    // which coalesce it (see hooks/useGameEvents.ts).
    if (anyNPCMoved) {
      this.npcVersion++;
      eventBus.emit(GameEvent.NPC_MOVED, { npcId: 'multiple' });
    }

    return anyNPCMoved;
  }

  /**
   * Set dialogue state for an NPC (freeze/unfreeze movement)
   */
  setNPCDialogueState(npcId: string, inDialogue: boolean): void {
    const state = this.npcStates.get(npcId);
    if (state) {
      state.isInDialogue = inDialogue;
    }
  }

  /**
   * Add a dynamic NPC to the current map (for time-based spawning like fairies)
   */
  addDynamicNPC(npc: NPC): void {
    if (!this.currentMapId) {
      console.warn('[NPCManager] Cannot add dynamic NPC: No current map');
      return;
    }

    const mapNPCs = this.npcsByMap.get(this.currentMapId) || [];

    // Check if NPC already exists
    if (mapNPCs.find((n) => n.id === npc.id)) {
      console.warn(`[NPCManager] NPC ${npc.id} already exists on map ${this.currentMapId}`);
      return;
    }

    // Add to map
    mapNPCs.push(npc);
    this.npcsByMap.set(this.currentMapId, mapNPCs);
    this.invalidateVisibleNPCs();

    // Initialize state
    if (!this.npcStates.has(npc.id)) {
      this.npcStates.set(npc.id, {
        npc,
        lastMoveTime: Date.now(),
        moveDirection: null,
        moveDuration: 0,
        waitDuration: 0,
        isWaiting: true,
        isInDialogue: false,
        baseMapId: this.currentMapId,
        basePosition: { ...npc.position },
        baseDirection: npc.direction,
      });
    }

    debugLog('NPCManager', `Added dynamic NPC ${npc.id} to map ${this.currentMapId}`);
    eventBus.emit(GameEvent.NPC_SPAWNED, { npcId: npc.id, mapId: this.currentMapId });
  }

  /**
   * Remove a dynamic NPC from a map (for despawning). Defaults to the current map,
   * but accepts an explicit `mapId` for callers (e.g. YuleCelebrationManager) that
   * may run after `currentMapId` has already moved on — MapManager.loadMap() sets
   * it as soon as a transition starts, before any "player is leaving map X" cleanup
   * gets a chance to run.
   */
  removeDynamicNPC(npcId: string, mapId?: string): void {
    const targetMapId = mapId ?? this.currentMapId;
    if (!targetMapId) {
      console.warn('[NPCManager] Cannot remove dynamic NPC: No current map');
      return;
    }

    const mapNPCs = this.npcsByMap.get(targetMapId) || [];
    const filteredNPCs = mapNPCs.filter((n) => n.id !== npcId);

    if (filteredNPCs.length === mapNPCs.length) {
      console.warn(`[NPCManager] NPC ${npcId} not found on map ${targetMapId}`);
      return;
    }

    this.npcsByMap.set(targetMapId, filteredNPCs);
    this.invalidateVisibleNPCs();
    this.npcStates.delete(npcId);

    debugLog('NPCManager', `Removed dynamic NPC ${npcId} from map ${targetMapId}`);
    eventBus.emit(GameEvent.NPC_DESPAWNED, { npcId, mapId: targetMapId });
  }

  /**
   * Temporarily override an NPC's scale for a special event (e.g. Yule celebration).
   * Updates both npc.scale AND npcState.baseScale so the animation system respects the
   * new size (otherwise per-state scale logic resets it every tick).
   * Returns the original scale so the caller can restore it.
   */
  setEventScaleOverride(npcId: string, scale: number): number | null {
    // Find NPC across all maps (it may have been moved cross-map by setEventOverridePosition)
    let npc: NPC | undefined;
    for (const npcs of this.npcsByMap.values()) {
      const found = npcs.find((n) => n.id === npcId);
      if (found) {
        npc = found;
        break;
      }
    }
    if (!npc) return null;

    const npcState = this.npcStates.get(npcId);
    const originalScale = npc.scale ?? npcState?.baseScale ?? 3.0;

    npc.scale = scale;
    if (npcState) npcState.baseScale = scale;

    return originalScale;
  }

  /**
   * Restore an NPC's scale after a special event.
   * Updates both npc.scale AND npcState.baseScale.
   */
  restoreEventScale(npcId: string, scale: number): void {
    let npc: NPC | undefined;
    for (const npcs of this.npcsByMap.values()) {
      const found = npcs.find((n) => n.id === npcId);
      if (found) {
        npc = found;
        break;
      }
    }
    if (!npc) return;

    npc.scale = scale;
    const npcState = this.npcStates.get(npcId);
    if (npcState) npcState.baseScale = scale;
  }

  /**
   * Temporarily override an NPC's position for a special event (e.g. Yule celebration).
   * Only works for NPCs already on the current map.
   */
  setEventOverridePosition(npcId: string, position: Position): void {
    const npc = this.getNPCById(npcId);
    if (!npc) {
      console.warn(
        `[NPCManager] setEventOverridePosition: NPC "${npcId}" not found on current map`
      );
      return;
    }
    if (!this.eventOverrides.has(npcId)) {
      this.eventOverrides.set(npcId, { ...npc.position });
    }
    npc.position = { ...position };
    this.npcVersion++;
    eventBus.emit(GameEvent.NPC_MOVED, { npcId, position });
  }

  /**
   * Restore all NPCs to their positions before event overrides were applied,
   * then clear the override registry.
   *
   * Looks the NPC up across all maps (like setEventScaleOverride/restoreEventScale
   * already do) rather than via getNPCById/currentMapId — MapManager.loadMap() sets
   * currentMapId as soon as a transition starts, so a caller cleaning up after
   * "player left map X" can no longer rely on currentMapId still being X.
   */
  clearEventOverrides(): void {
    for (const [npcId, originalPosition] of this.eventOverrides) {
      let npc: NPC | undefined;
      for (const npcs of this.npcsByMap.values()) {
        const found = npcs.find((n) => n.id === npcId);
        if (found) {
          npc = found;
          break;
        }
      }
      if (npc) {
        npc.position = { ...originalPosition };
        this.npcVersion++;
        eventBus.emit(GameEvent.NPC_MOVED, { npcId, position: originalPosition });
      }
    }
    this.eventOverrides.clear();
    this.frozenNPCIds.clear();
  }

  /**
   * Get the current location for an NPC based on the current season
   * Returns null if NPC should not appear this season
   */
  private getSeasonalLocationForNPC(npc: NPC): {
    mapId: string;
    position: Position;
    direction: Direction;
    static?: boolean;
    scale?: number;
  } | null {
    if (!npc.seasonalLocations) {
      // No seasonal locations, use base location
      const state = this.npcStates.get(npc.id);
      if (!state) return null;

      return {
        mapId: state.baseMapId,
        position: state.basePosition,
        direction: state.baseDirection,
      };
    }

    const currentTime = TimeManager.getCurrentTime();
    const season = currentTime.season.toLowerCase() as 'spring' | 'summer' | 'autumn' | 'winter';
    const seasonalData = npc.seasonalLocations[season];

    if (seasonalData) {
      return {
        mapId: seasonalData.mapId,
        position: seasonalData.position,
        direction: seasonalData.direction || npc.direction,
        static: seasonalData.static,
        scale: seasonalData.scale,
      };
    }

    // No data for this season, use base location
    const state = this.npcStates.get(npc.id);
    if (!state) return null;

    return {
      mapId: state.baseMapId,
      position: state.basePosition,
      direction: state.baseDirection,
    };
  }

  /**
   * Update NPC positions based on current season
   * Call this when the season changes
   */
  updateSeasonalLocations(): void {
    const currentTime = TimeManager.getCurrentTime();
    const newSeason = currentTime.season;

    // Only update if season actually changed
    if (this.currentSeason === newSeason) {
      return;
    }

    debugLog(
      'NPCManager',
      `Season changed from ${this.currentSeason} to ${newSeason}, updating NPC locations`
    );
    this.currentSeason = newSeason;

    // Process all NPCs with seasonal locations
    this.globalNPCs.forEach((npc) => {
      const locationData = this.getSeasonalLocationForNPC(npc);
      if (!locationData) return;

      const { mapId, position, direction, static: isStatic, scale } = locationData;

      // Remove NPC from all maps first
      this.npcsByMap.forEach((mapNPCs, currentMapId) => {
        const filtered = mapNPCs.filter((n) => n.id !== npc.id);
        if (filtered.length !== mapNPCs.length) {
          this.npcsByMap.set(currentMapId, filtered);
          this.invalidateVisibleNPCs();
        }
      });

      // Add NPC to the appropriate map for this season
      const targetMapNPCs = this.npcsByMap.get(mapId) || [];

      // Update NPC position and direction
      npc.position = { ...position };
      npc.direction = direction;

      // Apply a per-season scale override, falling back to the NPC's true default
      // scale when this season doesn't specify one. Updates baseScale (not just
      // npc.scale) so the per-state animation scale logic in the update loop
      // doesn't stomp on it — defaultScale itself is never mutated, so switching
      // back to an unscaled season always restores the original size.
      const npcState = this.npcStates.get(npc.id);
      const resolvedScale = scale ?? npcState?.defaultScale;
      if (resolvedScale !== undefined) {
        npc.scale = resolvedScale;
        if (npcState) npcState.baseScale = resolvedScale;
      }

      // Freeze wandering when the seasonal location is marked as static (e.g. indoors)
      if (isStatic) {
        this.frozenNPCIds.add(npc.id);
      } else {
        this.frozenNPCIds.delete(npc.id);
      }

      // Only add if not already in the map
      if (!targetMapNPCs.find((n) => n.id === npc.id)) {
        targetMapNPCs.push(npc);
        this.npcsByMap.set(mapId, targetMapNPCs);
        this.invalidateVisibleNPCs();
      }

      debugLog(
        'NPCManager',
        `Moved NPC ${npc.id} to map ${mapId} at (${position.x}, ${position.y}) for ${newSeason}`
      );
    });
  }

  /**
   * Initialize seasonal locations (call this after all maps are registered)
   */
  initializeSeasonalLocations(): void {
    // Set currentSeason to null first to force the initial placement
    this.currentSeason = null;
    // Now update to the actual current season (this will trigger placement)
    this.updateSeasonalLocations();
    debugLog('NPCManager', `Initialized seasonal locations for ${this.currentSeason}`);
  }

  /**
   * Check if season has changed and update NPC locations if needed
   * Call this periodically (e.g., in the game loop)
   * @returns true if season changed and NPCs were relocated
   */
  checkSeasonChange(): boolean {
    const currentTime = TimeManager.getCurrentTime();
    if (this.currentSeason !== currentTime.season) {
      this.updateSeasonalLocations();
      return true;
    }
    return false;
  }

  /**
   * Clear all NPCs (useful for testing/reset)
   */
  clear(): void {
    this.npcsByMap.clear();
    this.invalidateVisibleNPCs();
    this.npcStates.clear();
    this.globalNPCs.clear();
    this.currentMapId = null;
    this.currentSeason = null;
    debugLog('NPCManager', 'Cleared all NPCs');
  }
}

// Singleton export
export const npcManager = new NPCManagerClass();
