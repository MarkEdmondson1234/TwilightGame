/**
 * InteractionController - Domain controller for game interactions
 *
 * Consolidates all interaction-related state, refs, and logic:
 * - NPC dialogue state
 * - Radial menu state and handlers
 * - Farm action animations
 * - Canvas click handling
 *
 * Part of Phase 3 App.tsx refactoring - Domain Controllers.
 */

import type { CookingResult } from '../utils/CookingManager';
import { useState, useRef, useCallback, useEffect, type MutableRefObject } from 'react';
import { useTouchDevice } from './useTouchDevice';
import { type Position, type NPC } from '../types';
import { TILE_SIZE, INTERACTION, DEBUG } from '../constants';
import { type MouseClickInfo } from './useMouseControls';
import { type RadialMenuOption } from '../components/RadialMenu';
import { type FarmActionType } from '../components/FarmActionAnimation';
import type { EmoteId } from '../multiplayer/emotes';
import {
  type FarmActionResult,
  type ForageResult,
  type TransitionResult,
  getGiftPreferenceReveal,
  handleOpenCooking,
} from '../utils/actionHandlers';
import {
  getAvailableInteractions,
  getAvailableInteractionsWithTouchTolerance,
  type AvailableInteraction,
  type PlacedItemAction,
} from '../utils/interactions';
import { npcManager } from '../NPCManager';
import { audioManager } from '../utils/AudioManager';
import { gameState } from '../GameState';
import { eventBus, GameEvent } from '../utils/EventBus';
import { getItem } from '../data/items';
import { getShopIdForMap } from '../data/shopInventory';
import { inventoryManager } from '../utils/inventoryManager';
import { PHOTO_ITEM_ID } from '../types/photography';
import { savePaintingImage } from '../utils/paintingImageService';
import { staminaManager } from '../utils/StaminaManager';
import { registerItemSprite } from '../utils/inventoryUIHelper';
import type { MiniGameTriggerData } from '../minigames/types';
import { getDistance } from '../utils/pathfinding';
import { snowAngelManager } from '../utils/SnowAngelManager';
import { type InventoryItem } from '../components/Inventory';
import type { UseUIStateReturn } from './useUIState';
import {
  canCleanCobwebs,
  checkCobwebClick,
  cleanCobweb,
  calculateOverlayBounds,
} from '../utils/cobwebInteractions';
import {
  canCleanMessPiles,
  checkMessPileClick,
  cleanMessPile,
  calculateShedOverlayBounds,
} from '../utils/messInteractions';
import {
  canClearBoulders,
  checkBoulderClick,
  clearBoulder,
  boulderTierToActivity,
} from '../utils/boulderInteractions';
import { mapManager } from '../maps/MapManager';
import {
  onWreathPlacedInVillage,
  WREATH_ITEM_IDS,
} from '../data/questHandlers/mushraWreathHandler';
import { debugLog } from '../utils/debugLog';

// ============================================================================
// Configuration Interface
// ============================================================================

export interface UseInteractionControllerProps {
  /** Current player position */
  playerPos: Position;

  /** Ref to player position for performance-critical access */
  playerPosRef: MutableRefObject<Position>;

  /** Current map ID */
  currentMapId: string;

  /** Currently selected inventory slot */
  selectedItemSlot: number | null;

  /** Current inventory items */
  inventoryItems: InventoryItem[];

  /** UI state from useUIState hook */
  uiState: UseUIStateReturn;

  /** Whether a cutscene is playing */
  isCutscenePlaying: boolean;

  /** Reference to NPCs */
  npcsRef: MutableRefObject<NPC[]>;

  /** Active NPC (for dialogue) - passed from App.tsx for shared state */
  activeNPC: string | null;

  /** Setter for activeNPC - passed from App.tsx */
  setActiveNPC: (npcId: string | null) => void;

  // === Callbacks from App.tsx ===

  /** Callback to transition to a new map */
  onMapTransition: (mapId: string, position: Position) => Position | void;

  /** Callback to show a toast notification */
  onShowToast: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;

  /**
   * Social actions on another player, from the context menu on them.
   *
   * Optional: without multiplayer there are no other players, so the provider that uses
   * these never fires and App need not supply them.
   */
  onEmote?: (emoteId: EmoteId) => void;
  onOpenEmoteWheel?: () => void;
  onStartChat?: () => void;
  /** Open the gift picker addressed to another player. See remotePlayerProvider. */
  onGiftPlayer?: (uid: string, name: string) => void;

  /**
   * Select an inventory slot, making it the held tool.
   *
   * Used by context-menu actions that need a specific tool in hand (see the farming
   * provider): the player asked to water a plot, so put the watering can in their hand
   * rather than telling them they are holding the wrong thing.
   */
  onSelectItemSlot: (slotIndex: number) => void;

  /** Callback to trigger VFX */
  triggerVFX: (type: string, position?: Position) => void;

  /** Callback to set click-to-move destination */
  setDestination: (pos: Position, npc?: NPC | null, onArrival?: () => void) => boolean;

  /** Callback for farm update (no-op, events handle this now) */
  onFarmUpdate: () => void;
}

// ============================================================================
// Return Interface
// ============================================================================

export interface UseInteractionControllerReturn {
  // === NPC Interaction State (passed through from props) ===
  setActiveNPC: (npcId: string | null) => void;

  // === Radial Menu State ===
  radialMenuVisible: boolean;
  radialMenuPosition: { x: number; y: number };
  radialMenuOptions: RadialMenuOption[];
  /** True when a long press opened the menu, so it can be drawn clear of the finger. */
  radialMenuOpenedByTouch: boolean;
  /**
   * Touch: the NPC in range whose actions are ready but not yet shown. Walking up
   * to someone no longer opens their menu unasked (issue #157); the name tag above
   * them becomes a button that calls openNearbyNpcMenu.
   */
  nearbyNpcId: string | null;
  openNearbyNpcMenu: (at: { x: number; y: number }) => void;
  setRadialMenuVisible: (visible: boolean) => void;

  // === Farm Action Animation State ===
  farmActionAnimation: FarmActionType | null;
  farmActionKey: number;
  waterSparklePos: Position | null;
  waterSparkleKey: number;
  showSplashEffect: boolean;
  splashKey: number;

  // === Handlers ===
  /** Handle canvas/mouse click for interactions */
  handleCanvasClick: (clickInfo: MouseClickInfo) => void;
  /** Right-click / long-press: always show every interaction, never auto-execute. */
  handleContextClick: (clickInfo: MouseClickInfo) => void;

  /** Handle farm action animation (consolidated - use from keyboard/touch/mouse) */
  handleFarmActionAnimation: (action: FarmActionType, tilePos?: Position) => void;

  /** Handle animation complete callback */
  handleAnimationComplete: () => void;

  /** Clear water sparkle effect (called when animation ends) */
  clearWaterSparkle: () => void;

  /** Hide splash effect (called when animation ends) */
  hideSplashEffect: () => void;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useInteractionController(
  props: UseInteractionControllerProps
): UseInteractionControllerReturn {
  const {
    playerPos,
    playerPosRef,
    currentMapId,
    selectedItemSlot,
    inventoryItems,
    uiState,
    isCutscenePlaying,
    activeNPC,
    setActiveNPC,
    onMapTransition,
    onShowToast,
    onSelectItemSlot,
    onEmote,
    onOpenEmoteWheel,
    onStartChat,
    onGiftPlayer,
    triggerVFX,
    setDestination,
    onFarmUpdate,
  } = props;

  const { ui, openUI } = uiState;

  // -------------------------------------------------------------------------
  // Farm Action Animation State
  // -------------------------------------------------------------------------

  const [farmActionAnimation, setFarmActionAnimation] = useState<FarmActionType | null>(null);
  const [farmActionKey, setFarmActionKey] = useState(0);
  const [waterSparklePos, setWaterSparklePos] = useState<Position | null>(null);
  const [waterSparkleKey, setWaterSparkleKey] = useState(0);
  const [showSplashEffect, setShowSplashEffect] = useState(false);
  const [splashKey, setSplashKey] = useState(0);

  // -------------------------------------------------------------------------
  // Radial Menu State
  // -------------------------------------------------------------------------

  const [radialMenuVisible, setRadialMenuVisible] = useState(false);
  const [radialMenuPosition, setRadialMenuPosition] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [radialMenuOptions, setRadialMenuOptions] = useState<RadialMenuOption[]>([]);
  /** Lifts the menu clear of the finger that opened it. See RadialMenu's TOUCH_LIFT_PX. */
  const [radialMenuOpenedByTouch, setRadialMenuOpenedByTouch] = useState(false);
  const isTouchDevice = useTouchDevice();
  const [nearbyNpcId, setNearbyNpcId] = useState<string | null>(null);
  const nearbyNpcOptionsRef = useRef<RadialMenuOption[] | null>(null);
  const openNearbyNpcMenu = useCallback((at: { x: number; y: number }) => {
    const options = nearbyNpcOptionsRef.current;
    if (!options) return;
    setRadialMenuOptions(options);
    setRadialMenuPosition(at);
    setRadialMenuOpenedByTouch(true);
    setRadialMenuVisible(true);
  }, []);
  const radialMenuNpcIdRef = useRef<string | null>(null);

  // -------------------------------------------------------------------------
  // Check if UI is blocking interactions
  // -------------------------------------------------------------------------

  const isUIBlocking =
    activeNPC ||
    isCutscenePlaying ||
    ui.helpBrowser ||
    ui.recipeBook ||
    ui.magicBook ||
    ui.characterCreator ||
    ui.inventory ||
    ui.shopUI ||
    ui.giftModal ||
    ui.brewingUI ||
    ui.devTools ||
    ui.vfxTestPanel;

  // -------------------------------------------------------------------------
  // Consolidated Farm Action Animation Handler
  // -------------------------------------------------------------------------

  const handleFarmActionAnimation = useCallback(
    (action: FarmActionType, tilePos?: Position) => {
      debugLog('InteractionController', 'Farm action animation:', action, tilePos);
      setFarmActionAnimation(action);
      setFarmActionKey((prev) => prev + 1);

      // Play farming sound effects
      if (action === 'till') {
        audioManager.playSfx('sfx_till');
      } else if (action === 'plant') {
        audioManager.playSfx('sfx_hoe');
      } else if (action === 'water') {
        // Play watering sound effect
        audioManager.playSfx('sfx_watering');
        // Trigger water sparkle effect
        if (tilePos) {
          setWaterSparklePos({ x: tilePos.x, y: tilePos.y });
          setWaterSparkleKey((prev) => prev + 1);
        }
      } else if (action === 'harvest') {
        // Play harvest sound effect
        audioManager.playSfx('sfx_harvest');
        // Trigger harvest glow VFX
        if (tilePos) {
          triggerVFX('harvest_glow', { x: tilePos.x + 0.5, y: tilePos.y + 0.5 });
        }
      }
    },
    [triggerVFX]
  );

  // -------------------------------------------------------------------------
  // Animation Complete Handler
  // -------------------------------------------------------------------------

  const handleAnimationComplete = useCallback(() => {
    debugLog('InteractionController', 'Animation complete');
    setFarmActionAnimation(null);
  }, []);

  const hideSplashEffect = useCallback(() => {
    setShowSplashEffect(false);
  }, []);

  const clearWaterSparkle = useCallback(() => {
    setWaterSparklePos(null);
  }, []);

  // -------------------------------------------------------------------------
  // Build Interaction Callbacks
  // -------------------------------------------------------------------------

  const buildInteractionCallbacks = useCallback(() => {
    return {
      onMirror: () => openUI('characterCreator'),
      /**
       * Bring `itemId` to hand. Silently does nothing when the player is not carrying it
       * — providers are expected to have checked ownership before offering the action,
       * and a toast here would fire mid-action rather than at the decision point.
       */
      onSelectTool: (itemId: string) => {
        const slotIndex = inventoryItems.findIndex((item) => item.id === itemId);
        if (slotIndex !== -1) onSelectItemSlot(slotIndex);
      },
      onEmote,
      onOpenEmoteWheel,
      onStartChat,
      onGiftPlayer,
      onOpenShop: () => openUI('shopUI', { activeShopId: getShopIdForMap(currentMapId) }),
      onNPC: (npcId: string) => {
        // Play duck quacking if interacting with a duck
        if (npcId.toLowerCase().includes('duck')) {
          audioManager.playSfx('sfx_ducks_quack');
        }
        // Play random meow if interacting with a cat
        if (npcId.toLowerCase().includes('cat')) {
          const meowIndex = Math.floor(Math.random() * 3) + 1;
          audioManager.playSfx(`sfx_meow_0${meowIndex}`);
        }
        // Play random bark if interacting with a dog
        if (npcId.toLowerCase().includes('dog')) {
          const barkIndex = Math.floor(Math.random() * 1) + 1; // Currently 1 bark, extensible
          audioManager.playSfx(`sfx_bark_0${barkIndex}`);
        }
        // Play moo if interacting with the cow
        if (npcId.toLowerCase().includes('cow')) {
          audioManager.playSfx('sfx_bessie');
        }
        // Play sound if interacting with Mum
        if (npcId.toLowerCase().includes('mum')) {
          audioManager.playSfx('sfx_mum');
        }
        // Play humming if interacting with Mary
        if (npcId.toLowerCase().includes('child')) {
          audioManager.playSfx('sfx_girl_humming');
        }

        // Revealing Tonic effect: reveal the NPC's favourite gift category
        if (gameState.hasActivePotionEffect('reveal_gift_preference')) {
          const revealMessage = getGiftPreferenceReveal(npcManager.getNPCById(npcId));
          if (revealMessage) {
            onShowToast(revealMessage, 'info');
          }
        }

        setActiveNPC(npcId);
      },
      onGiveGift: (npcId: string) => {
        openUI('giftModal', { giftTargetNpcId: npcId });
      },
      onTransition: (result: TransitionResult) => {
        if (result.success && result.mapId && result.spawnPosition) {
          if (result.hasDoor) {
            audioManager.playSfx('sfx_door_open');
          }
          const actualSpawn = onMapTransition(result.mapId, result.spawnPosition);
          const seedMatch = result.mapId.match(/_([\d]+)$/);
          const seed = seedMatch ? parseInt(seedMatch[1]) : undefined;
          gameState.updatePlayerLocation(result.mapId, actualSpawn || result.spawnPosition, seed);
        }
      },
      onCooking: () => {
        handleOpenCooking(playerPosRef.current, currentMapId, {
          onOpenRecipeBook: () => openUI('recipeBook'),
          onShowToast,
        });
      },
      onFireplaceTea: (result: CookingResult) => {
        onShowToast(result.message, result.success ? 'success' : 'info');
      },
      onBrewing: (position?: Position) => {
        openUI('brewingUI', { brewingPosition: position });
      },
      onFarmAction: (result: FarmActionResult) => {
        if (result.handled) {
          onFarmUpdate();
        }
        if (result.message) {
          onShowToast(result.message, result.messageType || 'info');
        }
      },
      onFarmAnimation: handleFarmActionAnimation,
      onForage: (result: ForageResult) => {
        if (result.message && !result.outOfSeason) {
          onShowToast(result.message, result.found ? 'success' : 'info');
        }
      },
      onPlacedItemAction: (action: PlacedItemAction) => {
        if (action.action === 'pickup') {
          registerItemSprite(action.itemId, action.imageUrl);
          if (action.paintingId) {
            inventoryManager.addItemWithDecoration(action.itemId, action.paintingId);
          } else {
            inventoryManager.addItem(action.itemId, 1);
          }
          gameState.removePlacedItem(action.placedItemId);
          onShowToast('Picked up item', 'success');
        } else if (action.action === 'eat') {
          gameState.removePlacedItem(action.placedItemId);
          const restored = staminaManager.eatFood(action.itemId);
          onShowToast(`Ate the food (+${restored} stamina)`, 'success');
        } else if (action.action === 'taste') {
          onShowToast('Mmm, tasty!', 'info');
        } else if (action.action === 'add_to_basket') {
          openUI('basketModal');
        } else if (action.action === 'add_to_feast_table') {
          openUI('harvestFeastModal');
        }
      },
      onCollectWater: (result: { success: boolean; message: string }) => {
        if (result.success) {
          onFarmUpdate();
          onShowToast(result.message, 'success');
        }
      },
      onRefillWaterCan: (result: { success: boolean; message: string }) => {
        if (result.success) {
          setShowSplashEffect(true);
          setSplashKey((prev) => prev + 1);
          onShowToast(result.message, 'success');
        } else {
          onShowToast(result.message, 'info');
        }
      },
      onCollectResource: (result: { success: boolean; message: string }) => {
        if (result.success) {
          onFarmUpdate();
          onShowToast(result.message, 'success');
        } else {
          onShowToast(result.message, 'info');
        }
      },
      onMakeSnowAngel: (block: Position) => {
        snowAngelManager.place(block, currentMapId);
      },
      onUseFurniture: (target: Position, effect: 'sleep' | 'rest') => {
        // Walk onto the furniture; StaminaManager.update() sees the player inside the
        // footprint and takes over from there. Deliberately not a time skip — time is
        // shared between players.
        const walking = setDestination(target);
        if (!walking) {
          onShowToast("You can't get to that from here.", 'info');
          return;
        }
        onShowToast(effect === 'sleep' ? 'Off to bed…' : 'Taking a rest…', 'info');
      },
      onOpenMiniGame: (miniGameId: string, triggerData: MiniGameTriggerData) => {
        openUI('miniGame', {
          activeMiniGameId: miniGameId,
          miniGameTriggerData: triggerData,
        });
      },
      onConfirmMiniGame: (
        miniGameId: string,
        message: string,
        triggerData: MiniGameTriggerData
      ) => {
        openUI('miniGameConfirm', {
          pendingMiniGameId: miniGameId,
          pendingMiniGameMessage: message,
          pendingMiniGameTriggerData: triggerData,
        });
      },
      onPlaceDecoration: (result: {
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
      }) => {
        // Consume the instance whose artwork is being placed, not just the leading one —
        // otherwise a legacy wreath at the front of the queue is eaten instead and the
        // placed decoration stays "available" for the next placement.
        if (result.itemId === PHOTO_ITEM_ID && result.paintingId) {
          // A photo instance is keyed by its photoData, not a decorationId.
          inventoryManager.removePhotoById(result.paintingId);
        } else if (result.paintingId) {
          inventoryManager.removeItemInstanceByDecorationId(result.itemId, result.paintingId);
        } else {
          inventoryManager.removeItem(result.itemId, 1);
        }
        const placedItemDef = getItem(result.itemId);

        // Anything placed with its own artwork publishes that artwork to the
        // shared picture store, keyed by the artwork's id. The shared placed-
        // item document strips customImage (see toPublishablePayload), so this
        // is where the other player's hydration gets the picture from. Photos
        // always needed this; wreaths and paintings saved their image at craft
        // time only, so a missed or slow craft-time write left the other
        // player staring at an empty tile. Re-saving here is idempotent — same
        // id, same image — and heals whatever the earlier write missed.
        if (result.paintingId && result.customImage) {
          void savePaintingImage(
            result.paintingId,
            result.customImage,
            placedItemDef?.displayName || 'Picture'
          );
        }
        gameState.addPlacedItem({
          id: `decoration_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          itemId: result.itemId,
          position: result.position,
          mapId: currentMapId,
          image: result.image,
          timestamp: Date.now(),
          permanent: true,
          // Painting-specific fields
          ...(result.paintingId && {
            paintingId: result.paintingId,
            customImage: result.customImage,
            // Wreaths and other custom-image decorations carry paintingId but no
            // frame — an explicit `frameStyle: undefined` here reaches the shared
            // write, and Firestore rejects undefined field values outright
            // (JAVASCRIPT-REACT-9). Only include the key when there is a frame.
            ...(result.frameStyle && { frameStyle: result.frameStyle }),
          }),
          // Per-instance scale (from painting size selection)
          ...(result.customScale != null && { customScale: result.customScale }),
          // Foreground layer image for furniture (e.g. bed blanket rendered above player)
          ...(placedItemDef?.foregroundPlacedImage && {
            foregroundImage: placedItemDef.foregroundPlacedImage,
          }),
        });
        eventBus.emit(GameEvent.PLACED_ITEMS_CHANGED, { mapId: currentMapId, action: 'add' });
        // Check if a wreath was just placed in the village (for Mushra's quest)
        if (currentMapId === 'village' && WREATH_ITEM_IDS.includes(result.itemId)) {
          onWreathPlacedInVillage();
        }
        const itemDef = getItem(result.itemId);
        onShowToast(`Placed ${itemDef?.displayName || 'decoration'}`, 'success');
      },
    };
  }, [
    openUI,
    playerPosRef,
    onMapTransition,
    onFarmUpdate,
    onShowToast,
    handleFarmActionAnimation,
    currentMapId,
    setDestination,
    inventoryItems,
    onSelectItemSlot,
    onEmote,
    onOpenEmoteWheel,
    onStartChat,
    onGiftPlayer,
    setActiveNPC,
  ]);

  // -------------------------------------------------------------------------
  // Interaction collection (shared by left-click and the context menu)
  // -------------------------------------------------------------------------

  /**
   * Work out what the player could do at a clicked position.
   *
   * Shared by `handleCanvasClick` and `handleContextClick` so the two gestures can never
   * disagree about what is possible somewhere — they differ only in what they do with
   * the answer: left-click runs a lone interaction immediately, right-click always shows
   * the list.
   *
   * Returns null when there is nothing to offer, or when the player is too far away (in
   * which case it has already told them).
   */
  const collectInteractionsAt = useCallback(
    (clickInfo: MouseClickInfo, isContextMenu: boolean): AvailableInteraction[] | null => {
      const selectedItem = selectedItemSlot !== null ? inventoryItems[selectedItemSlot] : null;
      const currentTool = selectedItem?.id || 'hand';
      const callbacks = buildInteractionCallbacks();

      const interactionConfig = {
        position: clickInfo.worldPos,
        playerPosition: playerPosRef.current,
        currentMapId: currentMapId,
        currentTool: currentTool,
        selectedSeed: null, // Seeds are now part of the tool system
        isContextMenu,
        onShowToast,
        ...callbacks,
      };

      // Touch taps get extra tolerance for nearby tiles — a fingertip is far
      // less precise than a mouse cursor, so a tap near a door's edge shouldn't miss it.
      const interactions = clickInfo.isTouch
        ? getAvailableInteractionsWithTouchTolerance(interactionConfig)
        : getAvailableInteractions(interactionConfig);

      if (DEBUG.CLICK) {
        debugLog(
          'Click',
          `Tool: ${currentTool}, Context: ${isContextMenu}, Interactions: ${interactions.length}`,
          interactions.map((i) => i.type)
        );
      }

      if (interactions.length === 0) {
        return null;
      }

      // Only interact if player is nearby (no walk-to-interact)
      // Exception: background-image rooms are small single-screen rooms where
      // everything is visible — allow clicking anywhere (mini-game style)
      // Exception: fruit tree interactions use player proximity to the anchor tile
      // (checked inside getAvailableInteractions via playerPosition), so the click
      // position can legitimately be far from the player (e.g. clicking the canopy).
      // Mining is the same: its provider measures the player's reach to the rock itself.
      const OWN_REACH_TYPES = new Set([
        'mine_rock',
        'use_travel_stop',
        'clear_brambles',
        'enter_leap_cave',
        'prune_tree',
        'mulch_tree',
        'harvest_fruit_tree',
        'apply_verdant_surge',
      ]);
      const isBackgroundImageRoom = mapManager.getCurrentMap()?.renderMode === 'background-image';
      if (!isBackgroundImageRoom) {
        const currentPlayerPos = playerPosRef.current;
        const distanceToClick = getDistance(currentPlayerPos, clickInfo.worldPos);
        const isNearby = distanceToClick <= INTERACTION.RANGE;

        if (!isNearby) {
          // Something else drawn at the same spot must not put these out of reach.
          const reachable = interactions.filter((i) => OWN_REACH_TYPES.has(i.type));
          if (reachable.length > 0) return reachable;
          onShowToast('Too far away!', 'info');
          return null;
        }
      }

      return interactions;
    },
    [
      selectedItemSlot,
      inventoryItems,
      currentMapId,
      playerPosRef,
      buildInteractionCallbacks,
      onShowToast,
    ]
  );

  /** Turn interactions into radial menu options, preserving provider order. */
  const toMenuOptions = useCallback(
    (interactions: AvailableInteraction[]): RadialMenuOption[] =>
      interactions.map((interaction, index) => ({
        id: `${interaction.type}_${index}`,
        label: interaction.label,
        icon: interaction.icon,
        color: interaction.color,
        onSelect: interaction.execute,
      })),
    []
  );

  /**
   * Right-click, or long-press on touch: show everything possible here and commit to
   * nothing.
   *
   * This is the deliberate counterpart to left-click. Left-click is overloaded — it both
   * walks the player and fires a lone interaction outright — so there was no way to ask
   * "what can I do with this?" without risking doing it. Notably this never pathfinds and
   * never auto-executes, however few options there are.
   */
  const handleContextClick = useCallback(
    (clickInfo: MouseClickInfo) => {
      if (isUIBlocking) return;

      const interactions = collectInteractionsAt(clickInfo, true);
      if (!interactions) return;

      setRadialMenuOptions(toMenuOptions(interactions));
      setRadialMenuPosition(clickInfo.screenPos);
      setRadialMenuOpenedByTouch(clickInfo.isTouch);
      setRadialMenuVisible(true);
    },
    [isUIBlocking, collectInteractionsAt, toMenuOptions]
  );

  // -------------------------------------------------------------------------
  // Canvas Click Handler
  // -------------------------------------------------------------------------

  const handleCanvasClick = useCallback(
    (clickInfo: MouseClickInfo) => {
      if (DEBUG.CLICK) {
        debugLog(
          'Click',
          `Screen: (${clickInfo.screenPos.x}, ${clickInfo.screenPos.y})`,
          `World: (${clickInfo.worldPos.x.toFixed(2)}, ${clickInfo.worldPos.y.toFixed(2)})`,
          `Tile: (${clickInfo.tilePos.x}, ${clickInfo.tilePos.y})`
        );
      }

      // Don't process clicks during dialogue, cutscenes, or UI overlays
      if (isUIBlocking) {
        debugLog('Click', 'Ignoring - UI overlay active');
        return;
      }

      // Get selected item from inventory (if any)
      const selectedItem = selectedItemSlot !== null ? inventoryItems[selectedItemSlot] : null;
      const currentTool = selectedItem?.id || 'hand';

      // === Cobweb Cleaning Special Handler ===
      // Check for cobweb clicks in Althea's cottage during the chores quest
      if (canCleanCobwebs(currentMapId, currentTool)) {
        // Calculate overlay bounds based on viewport
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        // Approximate viewport scale (the BackgroundImageLayer calculates this more precisely)
        const referenceWidth = 1280;
        const referenceHeight = 720;
        const scaleX = viewportWidth / referenceWidth;
        const scaleY = viewportHeight / referenceHeight;
        const viewportScale = Math.min(scaleX, scaleY);

        const overlayBounds = calculateOverlayBounds(viewportWidth, viewportHeight, viewportScale);

        // Check if click hit a cobweb
        const cobwebResult = checkCobwebClick(
          clickInfo.screenPos.x,
          clickInfo.screenPos.y,
          overlayBounds.left,
          overlayBounds.top,
          overlayBounds.width,
          overlayBounds.height
        );

        if (cobwebResult.hit) {
          debugLog('InteractionController', 'Cobweb clicked:', cobwebResult);

          if (cobwebResult.alreadyCleaned) {
            onShowToast('This cobweb has already been cleaned.', 'info');
          } else {
            // Clean the cobweb
            const cleanResult = cleanCobweb(cobwebResult.cobwebIndex);
            if (cleanResult.success) {
              onShowToast(cleanResult.message, 'success');
              // Play a cleaning sound effect (if available)
              // audioManager.playSFX('sfx_clean');
            } else {
              onShowToast(cleanResult.message, 'info');
            }
          }
          return; // Don't process other interactions when cleaning cobwebs
        }
      }

      // === Mess Pile Cleaning Special Handler ===
      // Check for mess pile clicks in the seed shed during Mr Fox's Picnic quest
      if (canCleanMessPiles(currentMapId)) {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const referenceWidth = 1280;
        const referenceHeight = 720;
        const viewportScale = Math.min(
          viewportWidth / referenceWidth,
          viewportHeight / referenceHeight
        );

        const shedBounds = calculateShedOverlayBounds(viewportWidth, viewportHeight, viewportScale);

        const pileResult = checkMessPileClick(
          clickInfo.screenPos.x,
          clickInfo.screenPos.y,
          shedBounds.left,
          shedBounds.top,
          shedBounds.width,
          shedBounds.height
        );

        if (pileResult.hit) {
          if (pileResult.alreadyCleaned) {
            onShowToast("That's already tidied up.", 'info');
          } else {
            const staminaOk = staminaManager.performActivity('mess_clean');
            if (staminaOk) {
              const cleanResult = cleanMessPile(pileResult.pileIndex);
              onShowToast(cleanResult.message, cleanResult.allCleaned ? 'success' : 'info');
            } else {
              onShowToast("You're too tired to tidy up right now.", 'warning');
            }
          }
          return; // Don't process other interactions when cleaning mess piles
        }
      }

      // === Boulder Clearing Special Handler ===
      // Check for boulder clicks in the strength_trial room during the Wizard Trials.
      // Uses the click's grid tile (same pipeline the F3 debug overlay reads its
      // tile coordinates from) rather than screen-pixel/image-fraction math — see
      // the comment at the top of utils/boulderInteractions.ts for why.
      if (canClearBoulders(currentMapId)) {
        const boulderResult = checkBoulderClick(clickInfo.tilePos.x, clickInfo.tilePos.y);

        if (boulderResult.hit) {
          if (boulderResult.alreadyCleared) {
            onShowToast("You've already cleared that one.", 'info');
          } else if (boulderResult.tier) {
            const activity = boulderTierToActivity(boulderResult.tier);
            const staminaOk = staminaManager.performActivity(activity);
            if (staminaOk) {
              const clearResult = clearBoulder(boulderResult.boulderIndex);
              const cost = staminaManager.getActivityCost(activity);
              const message = clearResult.success
                ? `${clearResult.message} (-${cost} stamina)`
                : clearResult.message;
              onShowToast(message, clearResult.allCleared ? 'success' : 'info');
            } else {
              onShowToast("You're too tired to shift that right now.", 'warning');
            }
          }
          return; // Don't process other interactions when clearing boulders
        }
      }

      const interactions = collectInteractionsAt(clickInfo, false);
      if (!interactions) return;

      if (interactions.length === 1) {
        const sole = interactions[0];
        const soleData = sole.data as { itemId?: string } | undefined;
        const soleDef = soleData?.itemId ? getItem(soleData.itemId) : null;
        if (!soleDef?.confirmPickup && !sole.requireConfirmation) {
          sole.execute();
          return;
        }
        // confirmPickup / requireConfirmation — fall through to show radial menu for deliberate confirmation
      }

      // Multiple interactions — show radial menu
      setRadialMenuOptions(toMenuOptions(interactions));
      setRadialMenuPosition(clickInfo.screenPos);
      setRadialMenuOpenedByTouch(clickInfo.isTouch);
      setRadialMenuVisible(true);
    },
    [
      isUIBlocking,
      currentMapId,
      // Still read directly by the cobweb / mess-pile handlers above, which gate on the
      // held tool — dropping these would let those quietly act on a stale selection.
      selectedItemSlot,
      inventoryItems,
      collectInteractionsAt,
      toMenuOptions,
      onShowToast,
    ]
  );

  // -------------------------------------------------------------------------
  // Proximity-based Radial Menu for NPCs
  // -------------------------------------------------------------------------

  useEffect(() => {
    // Don't show if UI overlays are active
    if (
      activeNPC ||
      isCutscenePlaying ||
      ui.helpBrowser ||
      ui.recipeBook ||
      ui.characterCreator ||
      ui.inventory
    ) {
      return;
    }

    // Use existing npcManager method to find NPC at player position
    const nearestNPC = npcManager.getNPCAtPosition(playerPos);

    // If no NPC in range, close menu if it was showing for an NPC
    if (!nearestNPC) {
      if (radialMenuNpcIdRef.current) {
        radialMenuNpcIdRef.current = null;
        nearbyNpcOptionsRef.current = null;
        setNearbyNpcId(null);
        setRadialMenuVisible(false);
      }
      return;
    }

    // If already showing menu for this NPC, don't re-trigger
    if (radialMenuNpcIdRef.current === nearestNPC.id) {
      return;
    }

    // Get interactions for this NPC
    const selectedItem = selectedItemSlot !== null ? inventoryItems[selectedItemSlot] : null;
    const currentTool = selectedItem?.id || 'hand';

    const callbacks = buildInteractionCallbacks();

    const interactions = getAvailableInteractions({
      position: nearestNPC.position,
      currentMapId: currentMapId,
      currentTool: currentTool,
      selectedSeed: null,
      ...callbacks,
    });

    // Only show menu if there are NPC-related interactions
    const npcInteractions = interactions.filter(
      (i) =>
        i.type === 'npc' ||
        i.type === 'give_gift' ||
        i.type === 'collect_resource' ||
        i.type === 'open_mini_game'
    );
    if (npcInteractions.length === 0) {
      return;
    }

    // Calculate screen position for the NPC (center of viewport offset by NPC position)
    const viewportCenterX = window.innerWidth / 2;
    const viewportCenterY = window.innerHeight / 2;
    const npcOffsetX = (nearestNPC.position.x - playerPos.x) * TILE_SIZE;
    const npcOffsetY = (nearestNPC.position.y - playerPos.y) * TILE_SIZE;
    const screenX = viewportCenterX + npcOffsetX;
    const screenY = viewportCenterY + npcOffsetY - 50; // Offset up a bit

    radialMenuNpcIdRef.current = nearestNPC.id;
    const menuOptions: RadialMenuOption[] = npcInteractions.map((interaction, index) => ({
      id: `${interaction.type}_${index}`,
      label: interaction.label,
      icon: interaction.icon,
      color: interaction.color,
      onSelect: interaction.execute,
    }));
    if (isTouchDevice) {
      // Offer, don't open: on a phone the menu covered the screen every time the
      // player walked past someone. The tag above the NPC opens it on a tap.
      nearbyNpcOptionsRef.current = menuOptions;
      setNearbyNpcId(nearestNPC.id);
      return;
    }
    // Desktop: show the radial menu, as before.
    setRadialMenuOptions(menuOptions);
    setRadialMenuPosition({ x: screenX, y: screenY });
    setRadialMenuVisible(true);
  }, [
    playerPos,
    activeNPC,
    isCutscenePlaying,
    ui.helpBrowser,
    ui.recipeBook,
    ui.characterCreator,
    ui.inventory,
    currentMapId,
    selectedItemSlot,
    inventoryItems,
    buildInteractionCallbacks,
    isTouchDevice,
  ]);

  // -------------------------------------------------------------------------
  // Return
  // -------------------------------------------------------------------------

  return {
    // NPC state setters (state is passed as props)
    setActiveNPC,

    // Radial menu
    radialMenuVisible,
    radialMenuPosition,
    radialMenuOptions,
    radialMenuOpenedByTouch,
    nearbyNpcId,
    openNearbyNpcMenu,
    setRadialMenuVisible,

    // Farm animations
    farmActionAnimation,
    farmActionKey,
    waterSparklePos,
    waterSparkleKey,
    showSplashEffect,
    splashKey,

    // Handlers
    handleCanvasClick,
    handleContextClick,
    handleFarmActionAnimation,
    handleAnimationComplete,
    clearWaterSparkle,
    hideSplashEffect,
  };
}
