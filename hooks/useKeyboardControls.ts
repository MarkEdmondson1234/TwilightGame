/**
 * Keyboard Controls Hook
 * Handles all keyboard input for the game
 */

import { enterLeapCaveNearby } from '../utils/lavaProgress';
import { tugNearby } from '../utils/brambles';
import { mineLift } from '../utils/mineLift';
import { waystone } from '../utils/waystone';
import { mineNearby } from '../utils/mineNearby';
import { useEffect, useRef, type MutableRefObject } from 'react';
import { type Position, TileType } from '../types';
import { mapManager } from '../maps/MapManager';
import { gameState } from '../GameState';
import { audioManager } from '../utils/AudioManager';
import { cookingManager } from '../utils/CookingManager';
import { fruitTreeManager } from '../utils/fruitTreeManager';
import { TimeManager, Season } from '../utils/TimeManager';
import { getTileCoords, findTileTypeNearby } from '../utils/mapUtils';
import {
  checkMirrorInteraction,
  checkCookingStationInteraction,
  checkNPCInteraction,
  checkTransition,
  handleFarmAction,
  handleForageAction,
  type ForageResult,
} from '../utils/actionHandlers';
import {
  handleDebugKey,
  handleEscape,
  handleInventoryToggle,
  handleRecipeBook,
  handleJournal,
  handleActionCloseUI,
  isBlockingUIOpen,
} from '../utils/keyHandlers';
import { debugLog } from '../utils/debugLog';

export interface KeyboardControlsConfig {
  playerPosRef: MutableRefObject<Position>;
  activeNPC: string | null;
  /** Title screen is up. The world is live underneath it, so every key must be ignored. */
  isTitleScreenActive: boolean;
  showHelpBrowser: boolean;
  showRecipeBook: boolean;
  showJournal: boolean;
  showInventory: boolean;
  showShopUI: boolean;
  showViewingPhoto: boolean;
  showRadialMenu: boolean;
  showBrewingUI: boolean;
  showGiftModal: boolean;
  showGlamourModal: boolean;
  showBasketModal: boolean;
  showHarvestFeastModal: boolean;
  showMagicBook: boolean;
  showPhotoAlbum: boolean;
  showDevTools: boolean;
  showMiniGame: boolean;
  selectedItemSlot: number | null;
  inventoryItems: Array<{
    id: string;
    name: string;
    icon: string;
    quantity: number;
    value?: number;
  }>;
  keysPressed: Record<string, boolean>;
  onShowCharacterCreator: (show: boolean) => void;
  onSetActiveNPC: (npcId: string | null) => void;
  onSetDebugOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  onSetShowDevTools: (show: boolean | ((prev: boolean) => boolean)) => void;
  onSetShowSpriteEditor: (show: boolean | ((prev: boolean) => boolean)) => void;
  onSetShowVFXTestPanel: (show: boolean | ((prev: boolean) => boolean)) => void;
  onSetShowHelpBrowser: (show: boolean) => void;
  /** Open the recipe book to cook, if a fire is close (toasts why not otherwise). */
  onOpenCooking: () => void;
  onSetShowRecipeBook: (show: boolean) => void;
  onSetShowJournal: (show: boolean) => void;
  onSetShowInventory: (show: boolean) => void;
  onSetShowShopUI: (show: boolean) => void;
  onCloseViewingPhoto: () => void;
  onSetShowRadialMenu: (show: boolean) => void;
  onSetShowBrewingUI: (show: boolean) => void;
  onSetShowGiftModal: (show: boolean) => void;
  onSetShowGlamourModal: (show: boolean) => void;
  onSetShowBasketModal: (show: boolean) => void;
  onSetShowHarvestFeastModal: (show: boolean) => void;
  onSetShowMagicBook: (show: boolean) => void;
  onSetShowPhotoAlbum: (show: boolean) => void;
  onSetPlayerPos: (pos: Position) => void;
  onMapTransition: (mapId: string, spawnPos: Position) => Position | void;
  onFarmUpdate: () => void;
  onFarmActionAnimation: (
    action: 'till' | 'plant' | 'water' | 'harvest' | 'clear',
    tilePos?: Position
  ) => void;
  onForageResult?: (result: ForageResult) => void;
  onShowToast?: (message: string, type: 'info' | 'warning' | 'error' | 'success') => void;
  onSetSelectedItemSlot?: (slot: number | null) => void;
  /** T key — open/close the emote picker in single-player or multiplayer. */
  onToggleEmoteWheel?: () => void;
  /** Open the chat composer (M). Chat is only wired on shared maps. */
  onStartChat?: () => void;
}

export function useKeyboardControls(config: KeyboardControlsConfig) {
  const {
    playerPosRef,
    activeNPC,
    isTitleScreenActive,
    showHelpBrowser,
    showRecipeBook,
    showJournal,
    showInventory,
    showShopUI,
    showViewingPhoto,
    showRadialMenu,
    showBrewingUI,
    showGiftModal,
    showGlamourModal,
    showBasketModal,
    showHarvestFeastModal,
    showMagicBook,
    showPhotoAlbum,
    showDevTools,
    showMiniGame,
    selectedItemSlot,
    inventoryItems,
    keysPressed,
    onShowCharacterCreator,
    onSetActiveNPC,
    onSetDebugOpen,
    onSetShowDevTools,
    onSetShowSpriteEditor,
    onSetShowVFXTestPanel,
    onSetShowHelpBrowser,
    onOpenCooking,
    onSetShowRecipeBook,
    onSetShowJournal,
    onSetShowInventory,
    onSetShowShopUI,
    onCloseViewingPhoto,
    onSetShowRadialMenu,
    onSetShowBrewingUI,
    onSetShowGiftModal,
    onSetShowGlamourModal,
    onSetShowBasketModal,
    onSetShowHarvestFeastModal,
    onSetShowMagicBook,
    onSetShowPhotoAlbum,
    onSetPlayerPos,
    onMapTransition,
    onFarmUpdate,
    onFarmActionAnimation,
    onForageResult,
    onShowToast,
    onSetSelectedItemSlot,
    onToggleEmoteWheel,
    onStartChat,
  } = config;

  // Create refs for values that need to be accessed in the event handler with latest values
  const selectedItemSlotRef = useRef(selectedItemSlot);
  const inventoryItemsRef = useRef(inventoryItems);
  const activeNPCRef = useRef(activeNPC);
  const showInventoryRef = useRef(showInventory);
  const showShopUIRef = useRef(showShopUI);
  const showRecipeBookRef = useRef(showRecipeBook);
  const showJournalRef = useRef(showJournal);
  const showHelpBrowserRef = useRef(showHelpBrowser);
  const showMiniGameRef = useRef(showMiniGame);
  const isTitleScreenActiveRef = useRef(isTitleScreenActive);

  // Update refs when values change
  selectedItemSlotRef.current = selectedItemSlot;
  inventoryItemsRef.current = inventoryItems;
  activeNPCRef.current = activeNPC;
  showInventoryRef.current = showInventory;
  showShopUIRef.current = showShopUI;
  showRecipeBookRef.current = showRecipeBook;
  showJournalRef.current = showJournal;
  showHelpBrowserRef.current = showHelpBrowser;
  showMiniGameRef.current = showMiniGame;
  isTitleScreenActiveRef.current = isTitleScreenActive;

  // Build handlers object for key handler utilities
  const uiHandlers = {
    showHelpBrowser,
    showRecipeBook,
    showJournal,
    showInventory,
    showShopUI,
    showViewingPhoto,
    showRadialMenu,
    showBrewingUI,
    showGiftModal,
    showGlamourModal,
    showBasketModal,
    showHarvestFeastModal,
    showMagicBook,
    showPhotoAlbum,
    showDevTools,
    showMiniGame,
    onSetShowHelpBrowser,
    onSetShowRecipeBook,
    onSetShowJournal,
    onSetShowInventory,
    onSetShowShopUI,
    onCloseViewingPhoto,
    onSetShowRadialMenu,
    onSetShowBrewingUI,
    onSetShowGiftModal,
    onSetShowGlamourModal,
    onSetShowBasketModal,
    onSetShowHarvestFeastModal,
    onSetShowMagicBook,
    onSetShowPhotoAlbum,
    onSetShowDevTools: (show: boolean) => onSetShowDevTools(show),
  };

  const debugHandlers = {
    ...uiHandlers,
    onSetDebugOpen,
    onSetShowDevTools,
    onSetShowSpriteEditor,
    onSetShowVFXTestPanel,
    onFarmUpdate,
    onMapTransition,
  };

  const handleKeyDown = useRef((e: KeyboardEvent) => {
    if (typeof e.key !== 'string' || !e.key) return;
    // Ignore all keys if user is typing in an input/textarea
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      return;
    }

    // Title screen swallows everything — including the debug keys below, since
    // the splash renders above every game overlay they would open. The game is
    // already loading (and possibly rendering) behind it, so an ungated WASD
    // here would walk the player around a world they can't see yet.
    if (isTitleScreenActiveRef.current) {
      return;
    }

    // Debug keys (F1-F8) work even during dialogue
    if (handleDebugKey(e.key, debugHandlers)) {
      e.preventDefault();
      return;
    }

    // I key to toggle inventory (works during dialogue, but not over a full-screen mini-game)
    if ((e.key === 'i' || e.key === 'I') && !showMiniGameRef.current) {
      e.preventDefault();
      handleInventoryToggle(uiHandlers);
      return;
    }

    // T key to toggle the emote picker in single-player or multiplayer.
    if ((e.key === 't' || e.key === 'T') && onToggleEmoteWheel && !showMiniGameRef.current) {
      e.preventDefault();
      onToggleEmoteWheel();
      return;
    }

    // Space (or M) to start typing a chat message. The composer is an <input>,
    // and the guard at the top of this handler ignores keys while one has focus,
    // so the player types instead of walking.
    //
    // Space rather than Enter: Enter is half of the action key (E/Enter) and
    // taking it would break every prompt and dialogue. Space was unbound, and
    // "press space to talk" is a shorter thing to remember than a letter.
    // preventDefault matters here — space scrolls the page otherwise.
    if (
      (e.key === ' ' || e.key === 'm' || e.key === 'M') &&
      onStartChat &&
      !showMiniGameRef.current
    ) {
      e.preventDefault();
      onStartChat();
      return;
    }

    // Escape key to close modals
    if (e.key === 'Escape') {
      if (handleEscape(uiHandlers)) {
        e.preventDefault();
      }
      return;
    }

    // Action key (E or Enter) - close open UIs first
    if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
      if (handleActionCloseUI(uiHandlers)) {
        e.preventDefault();
        return;
      }
    }

    // Don't process gameplay keys if blocking UI is open
    // Use refs to get current values (avoid stale closure)
    if (
      isBlockingUIOpen(activeNPCRef.current, {
        showShopUI: showShopUIRef.current,
        showRecipeBook: showRecipeBookRef.current,
        showJournal: showJournalRef.current,
        showInventory: showInventoryRef.current,
        showMiniGame: showMiniGameRef.current,
      })
    ) {
      return;
    }

    // Now track movement keys (only if dialogue is closed)
    keysPressed[e.key.toLowerCase()] = true;

    // R key to reset to spawn point if stuck
    if (e.key === 'r' || e.key === 'R') {
      const currentMap = mapManager.getCurrentMap();
      if (currentMap && currentMap.spawnPoint) {
        debugLog('Reset', 'Teleporting to spawn point:', currentMap.spawnPoint);
        onSetPlayerPos(currentMap.spawnPoint);
        playerPosRef.current = currentMap.spawnPoint;
      }
    }

    // Action key (E or Enter) to trigger transitions, farming, or mirror
    if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
      e.preventDefault();
      debugLog(
        'Action Key Pressed',
        `Player at (${playerPosRef.current.x.toFixed(2)}, ${playerPosRef.current.y.toFixed(2)})`
      );

      const currentMapId = mapManager.getCurrentMapId();

      // Check for farm action first (on current tile)
      if (currentMapId) {
        // Get selected item from inventory (if any) - use refs to get latest values
        const selectedItem =
          selectedItemSlotRef.current !== null
            ? inventoryItemsRef.current[selectedItemSlotRef.current]
            : null;
        const currentTool = selectedItem?.id || 'hand'; // Use selected item or default to 'hand'

        debugLog(
          'Keyboard Action',
          `Using tool: ${currentTool} (selected slot: ${selectedItemSlotRef.current})`
        );

        if (mineLift.openNearby(playerPosRef.current, currentMapId)) return;
        if (waystone.openNearby(playerPosRef.current, currentMapId)) return;
        if (enterLeapCaveNearby(playerPosRef.current, currentMapId)) return;

        // A rock within reach of the pickaxe, or brambles. Null when there is a door or somebody to talk to.
        const swing = mineNearby(playerPosRef.current, currentMapId);
        const tug = swing ? null : tugNearby(playerPosRef.current, currentMapId);
        if (tug) {
          if (tug.tugged) onFarmActionAnimation('till', tug.at);
          if (tug.message) onShowToast?.(tug.message, tug.messageType);
          return;
        }
        if (swing) {
          if (swing.swung) onFarmActionAnimation('till', swing.at);
          if (swing.message) onShowToast?.(swing.message, swing.messageType);
          return;
        }

        const farmResult = handleFarmAction(
          playerPosRef.current,
          currentTool,
          currentMapId,
          onFarmActionAnimation
        );

        if (farmResult.handled) {
          onFarmUpdate();
          return; // Don't check for other interactions
        }

        // Show feedback message if action failed with a reason
        if (farmResult.message && onShowToast) {
          onShowToast(farmResult.message, farmResult.messageType || 'warning');
          return; // Don't check for other interactions after showing message
        }

        // Check for fruit tree interactions (prune in winter, mulch in spring, harvest in autumn)
        const treePos = getTileCoords(playerPosRef.current);
        const nearAppleTree = findTileTypeNearby(treePos.x, treePos.y, [TileType.APPLE_TREE], 1);
        if (nearAppleTree.found && nearAppleTree.position) {
          const { x: tx, y: ty } = nearAppleTree.position;
          const currentSeason = TimeManager.getCurrentTime().season;

          if (currentSeason === Season.WINTER) {
            if (!fruitTreeManager.isPruned(currentMapId, tx, ty)) {
              fruitTreeManager.pruneTree(currentMapId, tx, ty);
              onShowToast?.('You pruned the apple tree.', 'success');
            } else {
              onShowToast?.('This tree has already been pruned this winter.', 'info');
            }
            return;
          }

          if (currentSeason === Season.SPRING) {
            if (!fruitTreeManager.isMulched(currentMapId, tx, ty)) {
              fruitTreeManager.mulchTree(currentMapId, tx, ty);
              onShowToast?.('You mulched around the apple tree.', 'success');
            } else {
              onShowToast?.('This tree has already been mulched this spring.', 'info');
            }
            return;
          }

          if (currentSeason === Season.AUTUMN) {
            if (!fruitTreeManager.isHarvested(currentMapId, tx, ty)) {
              const wasAbundant = fruitTreeManager.isAbundant(currentMapId, tx, ty);
              const result = fruitTreeManager.harvestTree(currentMapId, tx, ty);
              if (result.success) {
                const hint = wasAbundant
                  ? ''
                  : ' (Prune in winter and mulch in spring for a fuller crop.)';
                const bonus = result.bonusGoldenApple ? ' A golden apple gleams among them!' : '';
                onShowToast?.(
                  `Harvested ${result.quantity} apple${result.quantity !== 1 ? 's' : ''}!${hint}${bonus}`,
                  'success'
                );
              } else {
                onShowToast?.("You're too tired to harvest right now.", 'warning');
              }
            } else {
              onShowToast?.('Already harvested this tree this year.', 'info');
            }
            return;
          }
        }
      }

      // Check for mirror interaction
      const foundMirror = checkMirrorInteraction(playerPosRef.current);
      if (foundMirror) {
        onShowCharacterCreator(true);
        return; // Don't check for transitions if we found a mirror
      }

      // Check for NPC interaction (including shop fox which opens shop UI)
      const npcId = checkNPCInteraction(playerPosRef.current);
      if (npcId) {
        onSetActiveNPC(npcId);
        return; // Don't check for transitions if interacting with NPC
      }

      // Beside a stove, campfire or Mum's fireplace: open the recipe book to cook.
      // After NPCs, so standing by the fire next to Mum still talks to Mum.
      if (checkCookingStationInteraction(playerPosRef.current, currentMapId)) {
        onOpenCooking();
        return;
      }

      // Check for transition
      const transitionResult = checkTransition(playerPosRef.current, currentMapId);
      if (transitionResult.success && transitionResult.mapId && transitionResult.spawnPosition) {
        if (transitionResult.hasDoor) {
          audioManager.playSfx('sfx_door_open');
        }
        const actualSpawn = onMapTransition(transitionResult.mapId, transitionResult.spawnPosition);

        // Save player location when transitioning maps
        const seedMatch = transitionResult.mapId.match(/_([\d]+)$/);
        const seed = seedMatch ? parseInt(seedMatch[1]) : undefined;
        gameState.updatePlayerLocation(
          transitionResult.mapId,
          actualSpawn || transitionResult.spawnPosition,
          seed
        );
      }
    }

    // Keys 1-9 for quick slot selection (inventory system)
    if (e.key >= '1' && e.key <= '9') {
      const slotIndex = parseInt(e.key) - 1; // Convert 1-9 to 0-8
      onSetSelectedItemSlot?.(slotIndex);
      debugLog('Inventory', `Quick slot ${e.key} selected (index: ${slotIndex})`);
      return;
    }

    // F key to forage for seeds (only in forest)
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      const currentMapId = mapManager.getCurrentMapId();
      if (currentMapId) {
        const result = handleForageAction(playerPosRef.current, currentMapId);
        debugLog('Forage', `${result.message}`);
        onForageResult?.(result);
      }
      return;
    }

    // C key to cook — opens the recipe book beside a fire, otherwise says where to go
    if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      onOpenCooking();
      return;
    }

    // B key to open recipe book
    if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      // Check if recipe book is unlocked (use cookingManager as single source of truth)
      if (!cookingManager.isRecipeBookUnlocked()) {
        debugLog('Keyboard', 'Recipe book is locked - talk to Mum first');
        onShowToast?.('Talk to Mum if you want to learn how to cook!', 'info');
        return;
      }
      handleRecipeBook(uiHandlers);
      return;
    }

    // J key to open journal
    if (e.key === 'j' || e.key === 'J') {
      e.preventDefault();
      handleJournal(uiHandlers);
      return;
    }
  }).current;

  const handleKeyUp = useRef((e: KeyboardEvent) => {
    if (typeof e.key !== 'string' || !e.key) return;
    keysPressed[e.key.toLowerCase()] = false;
  }).current;

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  return { handleKeyDown, handleKeyUp };
}
