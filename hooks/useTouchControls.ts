/**
 * Touch Controls Hook
 * Handles touch input for mobile devices
 */

import { enterLeapCaveNearby } from '../utils/lavaProgress';
import { tugNearby } from '../utils/brambles';
import { mineLift } from '../utils/mineLift';
import { waystone } from '../utils/waystone';
import { mineNearby } from '../utils/mineNearby';
import { type MutableRefObject, useCallback } from 'react';
import { type Position } from '../types';
import { mapManager } from '../maps/MapManager';
import { gameState } from '../GameState';
import { audioManager } from '../utils/AudioManager';
import {
  checkMirrorInteraction,
  checkCookingStationInteraction,
  checkNPCInteraction,
  checkTransition,
  handleFarmAction,
  handleForageAction,
  type ForageResult,
} from '../utils/actionHandlers';
import { debugLog } from '../utils/debugLog';

export interface TouchControlsConfig {
  playerPosRef: MutableRefObject<Position>;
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
  /** Open the recipe book to cook, if a fire is close. */
  onOpenCooking: () => void;
  onSetActiveNPC: (npcId: string | null) => void;
  onSetPlayerPos: (pos: Position) => void;
  onMapTransition: (mapId: string, spawnPos: Position) => Position | void;
  onFarmUpdate: () => void;
  onFarmActionAnimation: (
    action: 'till' | 'plant' | 'water' | 'harvest' | 'clear',
    tilePos?: Position
  ) => void;
  onForageResult?: (result: ForageResult) => void;
  onShowToast?: (message: string, type: 'info' | 'warning' | 'error' | 'success') => void;
  onTakePhoto?: () => void;
}

export function useTouchControls(config: TouchControlsConfig) {
  const {
    playerPosRef,
    selectedItemSlot,
    inventoryItems,
    keysPressed,
    onShowCharacterCreator,
    onOpenCooking,
    onSetActiveNPC,
    onSetPlayerPos,
    onMapTransition,
    onFarmUpdate,
    onFarmActionAnimation,
    onForageResult,
    onShowToast,
    onTakePhoto,
  } = config;

  // Stable: TouchControls is memoised on these, and keysPressed is a shared
  // mutable object that never changes identity.
  const handleDirectionPress = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      const keyMap = { up: 'w', down: 's', left: 'a', right: 'd' };
      keysPressed[keyMap[direction]] = true;
    },
    [keysPressed]
  );

  const handleDirectionRelease = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      const keyMap = { up: 'w', down: 's', left: 'a', right: 'd' };
      keysPressed[keyMap[direction]] = false;
    },
    [keysPressed]
  );

  const handleActionPress = () => {
    debugLog(
      'Touch Action',
      `Player at (${playerPosRef.current.x.toFixed(2)}, ${playerPosRef.current.y.toFixed(2)})`
    );

    const currentMapId = mapManager.getCurrentMapId();

    // Check for farm action first (on current tile)
    if (currentMapId) {
      // Get selected item from inventory (if any)
      const selectedItem = selectedItemSlot !== null ? inventoryItems[selectedItemSlot] : null;
      const currentTool = selectedItem?.id || 'hand'; // Use selected item or default to 'hand'

      debugLog('Touch Action', `Using tool: ${currentTool} (selected slot: ${selectedItemSlot})`);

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
    }

    // Check for mirror interaction
    const foundMirror = checkMirrorInteraction(playerPosRef.current);
    if (foundMirror) {
      onShowCharacterCreator(true);
      return; // Don't check for transitions if we found a mirror
    }

    // Check for NPC interaction
    const npcId = checkNPCInteraction(playerPosRef.current);
    if (npcId) {
      onSetActiveNPC(npcId);
      return; // Don't check for transitions if talking to NPC
    }

    // Beside a stove, campfire or Mum's fireplace: open the recipe book to cook.
    // Same order as the keyboard E key, so both inputs agree.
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
  };

  const handleResetPress = () => {
    const currentMap = mapManager.getCurrentMap();
    if (currentMap && currentMap.spawnPoint) {
      debugLog('Touch Reset', 'Teleporting to spawn point:', currentMap.spawnPoint);
      onSetPlayerPos(currentMap.spawnPoint);
      playerPosRef.current = currentMap.spawnPoint;
    }
  };

  const handleForagePress = () => {
    const currentMapId = mapManager.getCurrentMapId();
    if (currentMapId) {
      const result = handleForageAction(playerPosRef.current, currentMapId);
      debugLog('Touch Forage', `${result.message}`);
      onForageResult?.(result);
    }
  };

  const handlePhotoPress = () => {
    onTakePhoto?.();
  };

  return {
    handleDirectionPress,
    handleDirectionRelease,
    handleActionPress,
    handleResetPress,
    handleForagePress,
    handlePhotoPress,
  };
}
