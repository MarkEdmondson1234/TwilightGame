/** Opens the lift's panel, takes the player to the level they pick, and opens new stops. */
import { useCallback, useEffect } from 'react';
import { gameState } from '../GameState';
import { MINE_SPAWN } from '../maps/mine/generateMine';
import type { Position } from '../types';
import { audioManager } from '../utils/AudioManager';
import { eventBus, GameEvent } from '../utils/EventBus';
import { reachLevel } from '../utils/mineLift';
import { isMine } from '../utils/mineProgress';

interface MineLiftConfig {
  currentMapId: string;
  onOpen: () => void;
  onClose: () => void;
  onMapTransition: (mapId: string, position: Position) => unknown;
  onShowToast: (message: string, type?: 'info' | 'success') => void;
}

export function useMineLift(config: MineLiftConfig): (depth: number) => void {
  const { currentMapId, onOpen, onClose, onMapTransition, onShowToast } = config;

  useEffect(() => eventBus.on(GameEvent.MINE_LIFT_OPENED, onOpen), [onOpen]);

  useEffect(() => {
    if (!isMine(currentMapId)) return;
    const depth = gameState.getCaveDepth();
    if (reachLevel(depth))
      onShowToast(`The lift can bring you back to level ${depth} now!`, 'success');
  }, [currentMapId, onShowToast]);

  return useCallback(
    (depth: number) => {
      onClose();
      if (depth === gameState.getCaveDepth()) return;
      audioManager.playSfx('sfx_door_open');
      // RANDOM_CAVE goes one deeper, and uses the day's shared seed for that depth.
      gameState.setCaveDepth(depth - 1);
      onMapTransition('RANDOM_CAVE', { ...MINE_SPAWN });
    },
    [onClose, onMapTransition]
  );
}
