/**
 * Interaction system — shared types.
 *
 * These types were previously declared inside utils/actionHandlers.ts. They live here
 * so that provider modules can import them without creating an import cycle back into
 * actionHandlers.ts (which still owns the runtime helper functions).
 *
 * See ./README.md for how the provider system fits together.
 */

import type { Position, SizeTier } from '../../types';
import type { MiniGameTriggerData } from '../../minigames/types';
import type { CookingResult } from '../CookingManager';
import type { CookingStation } from '../cookingStations';
import type { ForageResult } from '../forageHandlers';
import type { getTileData } from '../mapUtils';
import type { gameState } from '../../GameState';
import type { TransitionResult, FarmActionResult } from '../actionHandlers';
import type { EmoteId } from '../../multiplayer/emotes';

/**
 * Available interaction types
 */
export type InteractionType =
  | 'mirror'
  | 'npc'
  | 'transition'
  | 'cooking'
  | 'brewing'
  | 'farm_till'
  | 'farm_plant'
  | 'farm_water'
  | 'farm_harvest'
  | 'farm_harvest_flowers'
  | 'farm_harvest_seeds'
  | 'farm_harvest_herb'
  | 'farm_remove_herb'
  | 'farm_clear'
  | 'farm_npc_crop_not_yet'
  | 'npc_garden_admire'
  | 'harvest_strawberry'
  | 'harvest_blackberry'
  | 'harvest_blueberry'
  | 'harvest_hazelnut'
  | 'forage'
  | 'mine_rock'
  | 'use_travel_stop'
  | 'clear_brambles'
  | 'enter_leap_cave'
  | 'prune_tree'
  | 'mulch_tree'
  | 'harvest_fruit_tree'
  | 'apply_verdant_surge'
  | 'pickup_item'
  | 'eat_item'
  | 'taste_item'
  | 'collect_water'
  | 'refill_water_can'
  | 'collect_resource'
  | 'give_gift'
  | 'desk_place'
  | 'desk_pickup'
  | 'place_decoration'
  | 'open_mini_game'
  | 'fireplace_tea'
  | 'add_to_basket'
  | 'add_to_feast_table'
  | 'harvest_red_berries'
  | 'tidy_leaves'
  | 'pickup_leaves'
  | 'open_shop'
  | 'remove_curtains'
  | 'open_chest'
  | 'make_snow_angel'
  | 'sleep_furniture'
  | 'rest_furniture'
  | 'player_wave'
  | 'player_emote'
  | 'player_chat'
  | 'player_gift';

export interface AvailableInteraction {
  type: InteractionType;
  label: string;
  icon?: string;
  color?: string;
  /** Additional data for debugging/testing (interaction logic is in execute callback) */
  data?: unknown;
  /** Force the radial menu to show even when this is the only available interaction */
  requireConfirmation?: boolean;
  /** Execute this interaction */
  execute: () => void;
}

export interface PlacedItemAction {
  action: 'pickup' | 'eat' | 'taste' | 'add_to_basket' | 'add_to_feast_table';
  itemId: string;
  placedItemId: string;
  imageUrl: string; // Sprite image URL for inventory display
  /**
   * ID of the custom artwork this item carries (paintings, wreaths).
   *
   * NAMING: the same value is called `paintingId` on placed items and `decorationId` on
   * inventory items (`InventoryItem.decorationId` in utils/inventoryManager.ts). Both are
   * keys into DecorationManager's `PaintingData` store. Placing converts decorationId →
   * paintingId; picking up converts it back. Losing it mid-round-trip means the item is
   * re-matched to arbitrary artwork, which is what caused the "wrong wreath image" bug.
   */
  paintingId?: string;
}

export interface DeskAction {
  action: 'place' | 'pickup';
  deskPosition: Position;
  itemId?: string;
  slotIndex?: number;
}

export interface GetInteractionsConfig {
  position: Position;
  /** Player's world position — used for large multi-tile sprites (e.g. fruit trees)
   *  where the click target may be on the canopy, far above the anchor tile. */
  playerPosition?: Position;
  currentMapId: string;
  currentTool: string;
  selectedSeed: string | null;
  /**
   * This collection is for a right-click / long-press context menu rather than a plain
   * click.
   *
   * Providers may use it to offer actions the held tool does not currently allow — the
   * player is asking what is *possible* here, not committing to anything, and nothing
   * auto-executes from a context menu. A provider that does this must still check the
   * player owns the required tool, and must switch to it via `onSelectTool` when the
   * action runs. See providers/farming.ts, the motivating case.
   */
  isContextMenu?: boolean;
  playerSizeTier?: SizeTier; // Player's current size tier for size-restricted transitions
  onMirror?: () => void;
  onNPC?: (npcId: string) => void;
  onGiveGift?: (npcId: string) => void;
  onTransition?: (result: TransitionResult) => void;
  /** Open cooking (the recipe book) at a station the player is standing beside. */
  onCooking?: (station: CookingStation) => void;
  onFireplaceTea?: (result: CookingResult) => void;
  onBrewing?: (position?: Position) => void;
  onFarmAction?: (result: FarmActionResult) => void;
  /**
   * Select the inventory slot holding `itemId`, making it the held tool.
   *
   * Lets a context-menu action bring the right tool to hand instead of failing silently
   * because the player was holding the watering can. No-ops when the item is not in the
   * inventory.
   */
  onSelectTool?: (itemId: string) => void;
  onFarmAnimation?: (
    action: 'till' | 'plant' | 'water' | 'harvest' | 'clear',
    tilePos?: Position
  ) => void;
  onForage?: (result: ForageResult) => void;
  onPlacedItemAction?: (action: PlacedItemAction) => void;
  onCollectWater?: (result: { success: boolean; message: string }) => void;
  onRefillWaterCan?: (result: { success: boolean; message: string }) => void;
  onCollectResource?: (result: { success: boolean; message: string; itemId?: string }) => void;
  onDeskAction?: (action: DeskAction) => void;
  onPlaceDecoration?: (result: {
    itemId: string;
    position: Position;
    image: string;
    paintingId?: string;
    customImage?: string;
    frameStyle?: {
      colour: string;
      secondaryColour?: string;
      borderWidth: number;
      pattern: 'solid' | 'gradient' | 'double' | 'filigree' | 'frosted';
    };
    customScale?: number;
  }) => void;
  onOpenShop?: () => void;
  /** Open a mini-game by ID with trigger data */
  onOpenMiniGame?: (miniGameId: string, triggerData: MiniGameTriggerData) => void;
  /** Ask the player to confirm before opening a mini-game (used when the definition sets `confirmMessage`) */
  onConfirmMiniGame?: (
    miniGameId: string,
    message: string,
    triggerData: MiniGameTriggerData
  ) => void;
  onShowToast?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  /** Make a snow angel — block is the top-left tile of the clear 2x2 area found near the click */
  onMakeSnowAngel?: (block: Position) => void;
  /**
   * Use a placed bed/bench/armchair: walk the player onto `target` so the passive restore
   * in StaminaManager.update() takes over. Not a time skip — time is shared between players.
   */
  onUseFurniture?: (target: Position, effect: 'sleep' | 'rest') => void;
  /** Broadcast one of the closed-vocabulary emotes (see multiplayer/emotes.ts). */
  onEmote?: (emoteId: EmoteId) => void;
  /** Open the emote picker, for the emotes not offered directly in a menu. */
  onOpenEmoteWheel?: () => void;
  /** Focus the chat composer so the player can type. */
  onStartChat?: () => void;
  /**
   * Open the gift picker for another player. Targeted by uid — display names
   * are not unique and the gift is addressed by uid on the wire.
   */
  onGiftPlayer?: (uid: string, name: string) => void;
}

// ---------------------------------------------------------------------------
// Provider system
// ---------------------------------------------------------------------------

/** A placed item as stored on the map. */
export type PlacedItem = ReturnType<typeof gameState.getPlacedItems>[number];

/**
 * Everything a provider needs to decide which interactions it can offer.
 *
 * It is the caller's `GetInteractionsConfig` (inputs + callbacks) plus the handful of
 * values every provider would otherwise recompute — the resolved tile coordinates, the
 * tile under the cursor, and the placed items on the current map.
 */
export interface InteractionContext extends GetInteractionsConfig {
  /** Player's size tier, defaulted to 0 when the caller omits it. */
  playerSizeTier: SizeTier;
  /** Integer tile X of the interaction position. */
  tileX: number;
  /** Integer tile Y of the interaction position. */
  tileY: number;
  /** Tile data at (tileX, tileY), if any. */
  tileData: ReturnType<typeof getTileData>;
  /** Convenience `{ x: tileX, y: tileY }`. */
  tilePos: Position;
  /** All items placed on the current map. */
  placedItems: PlacedItem[];
  /**
   * The placed item under the interaction position, if any. Accounts for the scaled
   * bounding box of large decorations, not just the anchor tile.
   */
  itemAtPosition: PlacedItem | undefined;
}

/**
 * Returned by a provider that needs to suppress every provider after it.
 *
 * Used where one interaction fully owns the click — e.g. a shop counter, where offering
 * "talk to the shopkeeper" alongside "browse the shop" would be wrong.
 */
export interface ProviderResult {
  interactions: AvailableInteraction[];
  /** When true, no further providers run. */
  exclusive?: boolean;
}

/**
 * A provider inspects the context and returns the interactions it can offer there.
 *
 * Providers must be side-effect free at *collection* time — any game-state mutation
 * belongs inside an interaction's `execute` callback, which only runs if the player
 * actually picks that option.
 */
export type InteractionProvider = (
  ctx: InteractionContext
) => AvailableInteraction[] | ProviderResult;
