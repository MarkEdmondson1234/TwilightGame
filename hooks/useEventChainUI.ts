/**
 * useEventChainUI - Manages event chain popup queue and proximity checking
 *
 * Subscribes to EventBus for chain choice events, maintains a FIFO queue of
 * pending choice prompts (deduplicated by `(chainId, stageId)`), defers showing
 * prompts while another modal/cutscene/mini-game is open, and provides proximity
 * checking for tile triggers and objectives.
 */

import { useState, useCallback, useEffect } from 'react';
import { eventBus, GameEvent } from '../utils/EventBus';
import { eventChainManager } from '../utils/EventChainManager';

export interface ChainPopupState {
  chainId: string;
  stageId: string;
  stageText: string;
  choices: Array<{ text: string; next: string }>;
}

export interface UseEventChainUIOptions {
  /** Defer showing queued popups while another modal, dialogue, cutscene, or mini-game is active */
  blocked?: boolean;
}

export function useEventChainUI(options: UseEventChainUIOptions = {}) {
  const { blocked = false } = options;
  const [popupQueue, setPopupQueue] = useState<ChainPopupState[]>([]);

  // Subscribe to choice events from EventChainManager
  useEffect(() => {
    const unsubChoice = eventBus.on(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, (payload) => {
      setPopupQueue((queue) => {
        const nextEntry: ChainPopupState = {
          chainId: payload.chainId,
          stageId: payload.stageId,
          stageText: payload.stageText,
          choices: payload.choices,
        };
        const existingIndex = queue.findIndex(
          (item) => item.chainId === payload.chainId && item.stageId === payload.stageId
        );
        if (existingIndex >= 0) {
          const updated = [...queue];
          updated[existingIndex] = nextEntry;
          return updated;
        }
        const withoutSupersededStage = queue.filter((item) => item.chainId !== payload.chainId);
        return [...withoutSupersededStage, nextEntry];
      });
    });

    // Drop queued popups when a chain completes, resets, or moves past a queued stage
    const unsubUpdate = eventBus.on(GameEvent.EVENT_CHAIN_UPDATED, (payload) => {
      if (payload.action === 'completed' || payload.action === 'reset') {
        setPopupQueue((queue) =>
          queue.some((item) => item.chainId === payload.chainId)
            ? queue.filter((item) => item.chainId !== payload.chainId)
            : queue
        );
      } else if (payload.action === 'advanced') {
        setPopupQueue((queue) =>
          queue.some((item) => item.chainId === payload.chainId && item.stageId !== payload.stageId)
            ? queue.filter(
                (item) => item.chainId !== payload.chainId || item.stageId === payload.stageId
              )
            : queue
        );
      }
    });

    return () => {
      unsubChoice();
      unsubUpdate();
    };
  }, []);

  const activeChainPopup: ChainPopupState | null = blocked ? null : (popupQueue[0] ?? null);

  /** Call from game loop to check tile triggers and objectives */
  const checkChainProximity = useCallback((mapId: string, playerX: number, playerY: number) => {
    eventChainManager.checkTileTriggers(mapId, playerX, playerY);
    eventChainManager.checkObjectives(mapId, playerX, playerY);
  }, []);

  /** Handle a player choice in the active popup */
  const handleChainChoice = useCallback(
    (index: number) => {
      if (!activeChainPopup) return;
      const { chainId, stageId } = activeChainPopup;
      // Remove first: if the chosen stage has choices of its own, makeChoice
      // enqueues the follow-up prompt, which clearing afterwards would wipe out.
      setPopupQueue((queue) =>
        queue.filter((item) => !(item.chainId === chainId && item.stageId === stageId))
      );
      void eventChainManager.makeChoice(chainId, index);
    },
    [activeChainPopup]
  );

  /** Dismiss the active popup without making a choice (recoverable from the Journal) */
  const dismissChainPopup = useCallback(() => {
    if (!activeChainPopup) return;
    const { chainId, stageId } = activeChainPopup;
    setPopupQueue((queue) =>
      queue.filter((item) => !(item.chainId === chainId && item.stageId === stageId))
    );
  }, [activeChainPopup]);

  return {
    activeChainPopup,
    queuedChainPopupCount: popupQueue.length,
    checkChainProximity,
    handleChainChoice,
    dismissChainPopup,
  };
}
