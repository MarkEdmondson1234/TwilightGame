/**
 * EventBus - Central event system for game state changes
 *
 * Provides a type-safe pub/sub system to decouple managers from React components.
 * Managers emit events when state changes, React components subscribe to update.
 *
 * Usage:
 *   // Emit an event (in manager)
 *   eventBus.emit(GameEvent.FARM_PLOT_CHANGED, { position: { x: 5, y: 3 } });
 *
 *   // Subscribe to events (in React hook)
 *   useEffect(() => {
 *     return eventBus.on(GameEvent.FARM_PLOT_CHANGED, (payload) => {
 *       setFarmUpdateTrigger(prev => prev + 1);
 *     });
 *   }, []);
 */

import type { Position, Photo } from '../types';
import type { BattlePhase } from '../multiplayer/battle';

// ============================================================================
// Event Types
// ============================================================================

/**
 * All game events that can be emitted through the EventBus
 */
export enum GameEvent {
  PLAYER_MILESTONE = 'player:milestone',
  // Farm events
  FARM_PLOT_CHANGED = 'farm:plot_changed',
  FARM_CROP_GREW = 'farm:crop_grew',
  FARM_CROPS_DIED = 'farm:crops_died',
  FARM_CROP_HARVESTED = 'farm:crop_harvested',
  /** Another player harvested this plot first; our optimistic grant was rolled back */
  FARM_HARVEST_CONTESTED = 'farm:harvest_contested',

  // NPC events
  NPC_MOVED = 'npc:moved',
  NPC_SPAWNED = 'npc:spawned',
  NPC_DESPAWNED = 'npc:despawned',

  // Combat events
  COMBAT_INITIATED = 'combat:initiated',

  // Item events
  PLACED_ITEMS_CHANGED = 'items:placed_changed',
  INVENTORY_CHANGED = 'items:inventory_changed',

  // Player status events
  STAMINA_CHANGED = 'player:stamina_changed',
  // Fired specifically for a discrete activity cost (till, harvest, clearing a
  // boulder, ...) — NOT the continuous per-frame walking/lava/late-night drain.
  // StaminaBar uses this to flash itself briefly, which a per-frame event would
  // make impossible (it would just stay visible the whole time you walk).
  STAMINA_ACTIVITY_PERFORMED = 'player:stamina_activity_performed',

  // Environment events
  WEATHER_CHANGED = 'env:weather_changed',
  TIME_CHANGED = 'env:time_changed',

  // Quest events
  QUEST_STARTED = 'quest:started',
  QUEST_STAGE_CHANGED = 'quest:stage_changed',
  QUEST_COMPLETED = 'quest:completed',
  QUEST_DATA_CHANGED = 'quest:data_changed',

  // Friendship events
  FRIENDSHIP_REWARD = 'friendship:reward',
  /** Emitted whenever an NPC's friendship level (1-9) increases. The NPC
   *  garden subscribes to grow the gardener's patch for everyone. */
  FRIENDSHIP_LEVEL_CHANGED = 'friendship:level_changed',

  // Decoration crafting events
  DECORATION_CRAFTED = 'decoration:crafted',
  PAINTING_CREATED = 'decoration:painting_created',
  PAINTING_DELETED = 'decoration:painting_deleted',

  // Global events (shared between all players via Firebase)
  GLOBAL_EVENTS_UPDATED = 'global:events_updated',

  // Event chain events (YAML-based branching narratives)
  EVENT_CHAIN_UPDATED = 'chain:updated',
  EVENT_CHAIN_CHOICE_REQUIRED = 'chain:choice_required',
  EVENT_CHAIN_OBJECTIVE_REACHED = 'chain:objective_reached',

  // Cobweb events
  COBWEB_CLEANED = 'cobweb:cleaned',

  // Mess pile events (Mr Fox's Picnic)
  MESS_PILE_CLEANED = 'mess_pile:cleaned',

  // Boulder events (Wizard Trials — Strength Trial)
  BOULDER_CLEARED = 'boulder:cleared',

  // Wallpaper events
  WALLPAPER_APPLIED = 'items:wallpaper_applied',
  WALLPAPER_REMOVED = 'items:wallpaper_removed',

  // Magic events
  MAGIC_LEVEL_UP = 'magic:level_up',

  // Cooking events
  COOKING_COURSE_COMPLETE = 'cooking:course_complete',
  RECIPE_BOOK_UNLOCKED = 'cooking:recipe_book_unlocked',

  // Save events
  LOCAL_SAVE_FLUSHED = 'save:local_flushed',
  /** Quest flags, fruit trees or mini-game progress changed — see utils/localProgress.ts */
  LOCAL_PROGRESS_SAVED = 'save:local_progress',
  CLOUD_SYNC_STARTED = 'save:cloud_sync_started',
  CLOUD_SYNC_COMPLETED = 'save:cloud_sync_completed',

  // Photography events
  PHOTO_TAKEN = 'camera:photo_taken',
  PHOTO_SENT_TO_ALBUM = 'camera:photo_sent_to_album',

  /** An NPC finished saying a line — shared so nearby players can follow along */
  NPC_SPOKE = 'npc:spoke',
  /** An NPC's dialogue led to their shop. */
  NPC_SHOP_OPENED = 'npc:shop_opened',

  /**
   * The fight the local player is in has moved on a round — published so
   * nearby players can watch. Emitted by the combat mini-game; the transport is
   * useBattleController's problem, so the mini-game imports no Firebase.
   */
  BATTLE_PROGRESSED = 'battle:progressed',
  /** We stopped fighting (won, lost, fled, or closed the screen) */
  BATTLE_ENDED = 'battle:ended',
  /** Somebody watching cheered us on */
  BATTLE_CHEERED = 'battle:cheered',
  /** Another player won a fight here — apply the consequences locally */
  BATTLE_WON_NEARBY = 'battle:won_nearby',

  /** A tile of the current map was changed during play (rock mined, passage opened) */
  MAP_TILE_CHANGED = 'map:tile_changed',

  /** The player wants to ride the mine lift */
  TRAVEL_STOPS_OPENED = 'travel:stops_opened',
  LEAP_CAVE_ENTERED = 'lava:leap_cave_entered',

  // Fruit tree events
  FRUIT_TREE_CHANGED = 'fruitTree:changed',

  // Multiplayer presence events (other players entering/leaving the map)
  REMOTE_PLAYER_JOINED = 'multiplayer:player_joined',
  REMOTE_PLAYER_LEFT = 'multiplayer:player_left',
  REMOTE_PLAYER_EMOTED = 'multiplayer:player_emoted',

  // Yule celebration events
  YULE_CELEBRATION_STARTED = 'yule:celebration_started',
  YULE_CELEBRATION_ENDED = 'yule:celebration_ended',
  YULE_GIFT_GIVEN = 'yule:gift_given',
  YULE_BLACKOUT = 'yule:blackout',
  YULE_CLAIMS_SYNCED = 'yule:claims_synced',
}

// ============================================================================
// Event Payloads (Type-Safe)
// ============================================================================

/**
 * Type-safe payload definitions for each event
 */
/** What takes you between stops you have already reached. */
export type TravelBy = 'lift' | 'waystone';

export interface EventPayloads {
  /** `detail` names what was made (recipe id, potion recipe id, crop item id) for village news. */
  [GameEvent.PLAYER_MILESTONE]: { milestoneId: string; detail?: string };
  [GameEvent.FARM_PLOT_CHANGED]: {
    position?: Position;
    action?: 'till' | 'plant' | 'water' | 'harvest' | 'clear' | 'wilt' | 'die' | 'revive';
  };
  [GameEvent.FARM_CROP_GREW]: {
    position: Position;
    stage: number;
  };
  /** Emitted once per update pass when one or more crops died of thirst. */
  [GameEvent.FARM_CROPS_DIED]: {
    count: number;
  };
  [GameEvent.FARM_CROP_HARVESTED]: {
    mapId: string;
    cropId: string;
    position: Position;
  };
  [GameEvent.FARM_HARVEST_CONTESTED]: {
    mapId: string;
    position: Position;
    cropDisplayName: string;
  };
  [GameEvent.FRIENDSHIP_LEVEL_CHANGED]: {
    npcId: string;
    level: number;
  };
  [GameEvent.NPC_MOVED]: {
    npcId: string;
    position?: Position;
  };
  [GameEvent.NPC_SPAWNED]: {
    npcId: string;
    mapId: string;
  };
  [GameEvent.MAP_TILE_CHANGED]: { mapId: string; x: number; y: number };
  [GameEvent.TRAVEL_STOPS_OPENED]: { by: TravelBy };
  [GameEvent.LEAP_CAVE_ENTERED]: Record<string, never>;
  [GameEvent.NPC_DESPAWNED]: {
    npcId: string;
    mapId: string;
  };
  [GameEvent.COMBAT_INITIATED]: {
    npcId: string;
    npcName: string;
    npcSprite: string;
    miniGameId: string;
  };
  [GameEvent.PLACED_ITEMS_CHANGED]: {
    mapId: string;
    /**
     * 'sync' means another player's change arrived from the shared mirror.
     * Distinguishing it matters: the shared-placement controller must not treat
     * an inbound change as a reason to publish or delete anything.
     */
    action?: 'add' | 'remove' | 'update' | 'sync';
  };
  [GameEvent.INVENTORY_CHANGED]: {
    action: 'add' | 'remove' | 'update';
    itemId?: string;
  };
  [GameEvent.STAMINA_CHANGED]: {
    value: number;
    maxValue: number;
  };
  [GameEvent.STAMINA_ACTIVITY_PERFORMED]: {
    activity: string;
    cost: number;
  };
  [GameEvent.WEATHER_CHANGED]: {
    weather: string;
    mapId: string;
  };
  [GameEvent.TIME_CHANGED]: {
    hour: number;
    timeOfDay: 'day' | 'night';
  };
  [GameEvent.QUEST_STARTED]: {
    questId: string;
  };
  [GameEvent.QUEST_STAGE_CHANGED]: {
    questId: string;
    stage: number;
    previousStage: number;
  };
  [GameEvent.QUEST_COMPLETED]: {
    questId: string;
  };
  [GameEvent.QUEST_DATA_CHANGED]: {
    questId: string;
    key: string;
    value: unknown;
  };
  [GameEvent.FRIENDSHIP_REWARD]: {
    npcId: string;
    npcName: string;
    tier: string;
    items: Array<{ itemId: string; displayName: string; quantity: number }>;
  };
  [GameEvent.DECORATION_CRAFTED]: {
    recipeId: string;
    resultItemId: string;
    category: string;
  };
  [GameEvent.PAINTING_CREATED]: {
    paintingId: string;
  };
  [GameEvent.PAINTING_DELETED]: {
    paintingId: string;
  };
  [GameEvent.GLOBAL_EVENTS_UPDATED]: {
    eventCount: number;
    types: string[];
  };
  [GameEvent.EVENT_CHAIN_UPDATED]: {
    chainId: string;
    stageId: string;
    action: 'started' | 'advanced' | 'completed' | 'reset';
  };
  [GameEvent.EVENT_CHAIN_CHOICE_REQUIRED]: {
    chainId: string;
    stageId: string;
    stageText: string;
    choices: Array<{ text: string; next: string }>;
  };
  [GameEvent.EVENT_CHAIN_OBJECTIVE_REACHED]: {
    chainId: string;
    stageId: string;
  };
  [GameEvent.COBWEB_CLEANED]: {
    cobwebId: number;
  };
  [GameEvent.MESS_PILE_CLEANED]: {
    pileId: number;
  };
  [GameEvent.BOULDER_CLEARED]: {
    boulderId: number;
  };
  [GameEvent.WALLPAPER_APPLIED]: {
    mapId: string;
    wallpaperId: string;
  };
  [GameEvent.WALLPAPER_REMOVED]: {
    mapId: string;
  };
  [GameEvent.MAGIC_LEVEL_UP]: {
    previousLevel: 'novice' | 'journeyman' | 'master';
    newLevel: 'novice' | 'journeyman' | 'master';
  };
  [GameEvent.COOKING_COURSE_COMPLETE]: Record<string, never>;
  [GameEvent.RECIPE_BOOK_UNLOCKED]: Record<string, never>;
  [GameEvent.LOCAL_SAVE_FLUSHED]: {
    timestamp: number;
  };
  [GameEvent.LOCAL_PROGRESS_SAVED]: Record<string, never>;
  [GameEvent.CLOUD_SYNC_STARTED]: Record<string, never>;
  [GameEvent.CLOUD_SYNC_COMPLETED]: {
    success: boolean;
  };
  [GameEvent.PHOTO_TAKEN]: {
    photo: Photo;
    exposuresRemaining: number;
  };
  [GameEvent.PHOTO_SENT_TO_ALBUM]: {
    photo: Photo;
    albumSize: number;
  };
  [GameEvent.NPC_SHOP_OPENED]: { shopId: string };
  [GameEvent.NPC_SPOKE]: {
    npcId: string;
    text: string;
  };
  [GameEvent.BATTLE_PROGRESSED]: {
    npcId: string;
    enemyName: string;
    phase: BattlePhase;
    round: number;
    hitsRemaining: number;
    hitsTotal: number;
    stamina: number;
    line: string;
    /** On a win, the tile where the lava passage opened */
    entrance?: { x: number; y: number };
  };
  [GameEvent.BATTLE_ENDED]: {
    npcId: string;
    /**
     * How it ended. A win leaves its record standing so the rest of the room
     * learns the enemy fell; anything else is cleared straight away.
     */
    outcome: BattlePhase;
  };
  [GameEvent.BATTLE_CHEERED]: {
    npcId: string;
    /** Who cheered */
    name: string;
    /** Stamina this cheer restored, already applied */
    stamina: number;
  };
  [GameEvent.BATTLE_WON_NEARBY]: {
    npcId: string;
    /** Who won it */
    name: string;
    enemyName: string;
    /** Where the lava passage opened, if this fight opened one */
    entrance?: { x: number; y: number };
  };
  [GameEvent.FRUIT_TREE_CHANGED]: {
    mapId: string;
    x: number;
    y: number;
    action: 'pruned' | 'mulched' | 'harvested' | 'blessed';
  };
  [GameEvent.REMOTE_PLAYER_JOINED]: {
    uid: string;
    name: string;
  };
  [GameEvent.REMOTE_PLAYER_LEFT]: {
    uid: string;
    name: string;
  };
  [GameEvent.REMOTE_PLAYER_EMOTED]: {
    uid: string;
    name: string;
    emote: string;
  };
  [GameEvent.YULE_CELEBRATION_STARTED]: {
    year: number;
    npcWishes: Record<string, string>; // npcId -> itemId
    claimedNpcIds: string[]; // NPCs already claimed at the moment this client observed gathering start
  };
  [GameEvent.YULE_CELEBRATION_ENDED]: {
    year: number;
    giftsGiven: number;
  };
  [GameEvent.YULE_GIFT_GIVEN]: {
    npcId: string;
    itemId: string;
    wasWish: boolean;
    dialogue: string;
    rewardItemId: string;
  };
  [GameEvent.YULE_BLACKOUT]: {
    phase: 'fade_in' | 'fade_out';
  };
  [GameEvent.YULE_CLAIMS_SYNCED]: {
    claimedNpcIds: string[];
  };
}

// ============================================================================
// Event Handler Type
// ============================================================================

type EventHandler<E extends GameEvent> = (payload: EventPayloads[E]) => void;

// ============================================================================
// EventBus Class
// ============================================================================

class EventBus {
  private listeners = new Map<GameEvent, Set<EventHandler<GameEvent>>>();
  private debugEnabled = false;

  /**
   * Enable or disable debug logging for all events
   */
  setDebug(enabled: boolean): void {
    this.debugEnabled = enabled;
    if (enabled) {
      console.log('[EventBus] Debug mode enabled');
    }
  }

  /**
   * Emit an event with a type-safe payload
   */
  emit<E extends GameEvent>(event: E, payload: EventPayloads[E]): void {
    if (this.debugEnabled) {
      console.log(`[EventBus] ${event}`, payload);
    }

    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(payload);
        } catch (error) {
          console.error(`[EventBus] Error in handler for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Subscribe to an event with a type-safe handler
   * Returns an unsubscribe function
   */
  on<E extends GameEvent>(event: E, handler: EventHandler<E>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    const handlers = this.listeners.get(event)!;
    handlers.add(handler as EventHandler<GameEvent>);

    if (this.debugEnabled) {
      console.log(`[EventBus] Subscribed to ${event} (${handlers.size} listeners)`);
    }

    // Return unsubscribe function
    return () => {
      handlers.delete(handler as EventHandler<GameEvent>);
      if (this.debugEnabled) {
        console.log(`[EventBus] Unsubscribed from ${event} (${handlers.size} listeners)`);
      }
    };
  }

  /**
   * Remove a specific handler from an event
   */
  off<E extends GameEvent>(event: E, handler: EventHandler<E>): void {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.delete(handler as EventHandler<GameEvent>);
    }
  }

  /**
   * Remove all handlers for an event (use with caution)
   */
  clear(event?: GameEvent): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }

  /**
   * Get the number of listeners for an event (for debugging)
   */
  listenerCount(event: GameEvent): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const eventBus = new EventBus();

// Initialize debug mode from constants
import { DEBUG } from '../constants';
eventBus.setDebug(DEBUG.EVENTS);
