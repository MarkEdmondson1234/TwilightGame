/**
 * The mine lift and the forest's waystones: opens the panel of stops, takes the
 * player to the one they pick, and notes each new stop they reach on foot.
 */
import { useCallback, useEffect, useState } from 'react';
import { gameState } from '../GameState';
import { FOREST_SPAWN, isForest } from '../maps/forest/stretches';
import { MINE_SPAWN } from '../maps/mine/generateMine';
import type { Position } from '../types';
import { audioManager } from '../utils/AudioManager';
import { eventBus, GameEvent, type TravelBy } from '../utils/EventBus';
import { mineLift } from '../utils/mineLift';
import { isMine } from '../utils/mineProgress';
import type { StopTravel } from '../utils/stopTravel';
import { waystone } from '../utils/waystone';

interface Journey {
  travel: StopTravel;
  isHere: (mapId: string) => boolean;
  depth: () => number;
  setDepth: (depth: number) => void;
  /** Goes one deeper than the depth, and uses the day's shared seed for it. */
  mapId: string;
  arrive: Position;
  reached: (depth: number) => string;
}

const JOURNEYS: Record<TravelBy, Journey> = {
  lift: {
    travel: mineLift,
    isHere: isMine,
    depth: () => gameState.getCaveDepth(),
    setDepth: (depth) => gameState.setCaveDepth(depth),
    mapId: 'RANDOM_CAVE',
    arrive: MINE_SPAWN,
    reached: (depth) => `The lift can bring you back to level ${depth} now!`,
  },
  waystone: {
    travel: waystone,
    isHere: isForest,
    depth: () => gameState.getForestDepth(),
    setDepth: (depth) => gameState.setForestDepth(depth),
    mapId: 'RANDOM_FOREST',
    arrive: FOREST_SPAWN,
    reached: (depth) => `The waystones can bring you back to stretch ${depth} now!`,
  },
};

interface TravelStopsConfig {
  currentMapId: string;
  onOpen: () => void;
  onClose: () => void;
  onMapTransition: (mapId: string, position: Position) => unknown;
  onShowToast: (message: string, type?: 'info' | 'success') => void;
}

export function useTravelStops(config: TravelStopsConfig): {
  by: TravelBy;
  travelTo: (depth: number) => void;
} {
  const { currentMapId, onOpen, onClose, onMapTransition, onShowToast } = config;
  const [by, setBy] = useState<TravelBy>('lift');

  useEffect(
    () =>
      eventBus.on(GameEvent.TRAVEL_STOPS_OPENED, (opened) => {
        setBy(opened.by);
        onOpen();
      }),
    [onOpen]
  );

  useEffect(() => {
    for (const { isHere, depth, travel, reached } of Object.values(JOURNEYS)) {
      if (isHere(currentMapId) && travel.arrive(depth())) onShowToast(reached(depth()), 'success');
    }
  }, [currentMapId, onShowToast]);

  const travelTo = useCallback(
    (to: number) => {
      onClose();
      const { depth, setDepth, mapId, arrive } = JOURNEYS[by];
      if (to === depth()) return;
      audioManager.playSfx('sfx_door_open');
      setDepth(to - 1);
      onMapTransition(mapId, { ...arrive });
    },
    [by, onClose, onMapTransition]
  );
  return { by, travelTo };
}
