/**
 * CutsceneController — Domain controller for title-exit, season loading cutscenes,
 * and in-world gameplay cutscene playback.
 *
 * Consolidates cutscene registration, saved state restoration, standalone Home Screen
 * auto-resume, loading-veil dismissal, `CutsceneManager` state synchronisation, and
 * cutscene completion side-effects (map transitions, Fairy Queen quest steps, snowman
 * placement, and Wizard Trials mini-game / NPC triggers) out of `App.tsx`.
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import type { Position } from '../types';
import type { UIOverlayName, OpenUIOptions } from './useUIState';
import { gameState } from '../GameState';
import { cutsceneManager } from '../utils/CutsceneManager';
import { ALL_CUTSCENES, getCutsceneById } from '../data/cutscenes';
import { snowmanManager } from '../utils/SnowmanManager';
import { miniGameManager } from '../minigames/MiniGameManager';
import {
  onFirstMeetingComplete as onFairyQueenFirstMeeting,
  grantFairyFormPotion,
} from '../data/questHandlers/fairyQueenHandler';
import { spawnWizardTrialsMordecaiIfAbsent } from '../utils/npcs/mine';
import { markTitleExit } from '../utils/sessionDiagnostics';
import { startPlayTracking } from '../utils/playActivity';
import { debugLog } from '../utils/debugLog';

export interface CutsceneCompletionAction {
  action: string;
  cutsceneId?: string;
  mapId?: string;
  position?: Position;
}

export interface UseCutsceneControllerProps {
  /** Whether standalone Home Screen auto-resume is active on this boot */
  autoResume: boolean;
  /** Validated map transition handler from App.tsx */
  onMapTransition: (mapId: string, spawnPos: Position) => void;
  /** Open a UI overlay (used by Wizard Trials intro cutscenes launching mini-games) */
  openUI: (overlay: UIOverlayName, options?: OpenUIOptions) => void;
  /** Close open overlays, active NPC dialogue, and radial menus when a gameplay cutscene starts */
  onGameplayCutsceneStart: () => void;
}

export interface UseCutsceneControllerReturn {
  /** Whether the title screen is still covering the game */
  showSplashScreen: boolean;
  /** Whether any cutscene (loading or gameplay) is currently playing */
  isCutscenePlaying: boolean;
  /**
   * Whether the loading-cutscene veil still covers the world.
   * Defaults to `true` so the black overlay covers the very first paint before
   * deciding whether a season cutscene is due (issue #17).
   */
  isLoadingCutscene: boolean;
  /** Title-screen Play / Continue handler; starts any due season cutscene */
  handlePlay: () => void;
  /** Completion callback for normal gameplay cutscenes */
  handleCutsceneComplete: (action: CutsceneCompletionAction) => void;
  /** Completion callback for the loading-screen season cutscene */
  handleLoadingCutsceneComplete: (action: CutsceneCompletionAction) => void;
  /** Lift the loading veil once PixiJS textures have finished warming */
  finishLoadingCutscene: () => void;
}

export interface UseEnterWorldWhenReadyProps {
  showSplashScreen: boolean;
  isLoadingCutscene: boolean;
  isCutscenePlaying: boolean;
  isPixiInitialized: boolean;
  finishLoadingCutscene: () => void;
}

export function useCutsceneController({
  autoResume,
  onMapTransition,
  openUI,
  onGameplayCutsceneStart,
}: UseCutsceneControllerProps): UseCutsceneControllerReturn {
  const [showSplashScreen, setShowSplashScreen] = useState(!autoResume);
  const [isCutscenePlaying, setIsCutscenePlaying] = useState(false);
  // Defaults to true (not false!) so the black loading overlay covers the very
  // first paint, before deciding whether a season cutscene is due — otherwise
  // interaction prompts near the player's spawn point can render and be clickable
  // for a frame (issue #17).
  const [isLoadingCutscene, setIsLoadingCutscene] = useState(true);
  const loadingCutsceneDoneRef = useRef(false);

  // Store App callbacks in a ref so stable handlers/subscribers always invoke the
  // latest closures without re-subscribing on unrelated App commits.
  const callbacksRef = useRef({ onMapTransition, openUI, onGameplayCutsceneStart });
  callbacksRef.current = { onMapTransition, openUI, onGameplayCutsceneStart };

  // Register cutscene definitions and restore saved completion/season state on mount
  // before any auto-resume microtask or Play click can inspect `startSeasonCutsceneIfDue`.
  useEffect(() => {
    cutsceneManager.registerCutscenes(ALL_CUTSCENES);
    const completedCutscenes = gameState.getCompletedCutscenes();
    const lastSeasonTriggered = gameState.getLastSeasonTriggered();
    cutsceneManager.loadState(completedCutscenes, lastSeasonTriggered);
  }, []);

  // Title screen "Play" or "Continue" — the point where the game actually begins.
  // Started here rather than on mount so the season cutscene plays as the curtain
  // between the title screen and the world instead of playing unseen behind the splash.
  const handlePlay = useCallback(() => {
    setShowSplashScreen(false);

    markTitleExit(gameState.hasSelectedCharacter() ? 'continue' : 'new', autoResume);
    startPlayTracking();

    // Continue goes straight back in, except the first time in each new season (#205).
    const playerLocation = gameState.getPlayerLocation();
    const startedId = cutsceneManager.startSeasonCutsceneIfDue({
      mapId: playerLocation.mapId,
      position: playerLocation.position,
    });

    if (!startedId) {
      loadingCutsceneDoneRef.current = true;
      return;
    }

    debugLog('App', `Season cutscene started: ${startedId}`);
    loadingCutsceneDoneRef.current = false;
    setIsCutscenePlaying(true);

    // Persist "this season's cutscene has run" NOW, at the start, not when it ends.
    // The gameplay subscriber deliberately sits out the loading phase, and recording
    // up front ensures closing the tab midway through does not replay the cutscene.
    const lastSeason = cutsceneManager.getState().lastSeasonTriggered;
    if (lastSeason) {
      gameState.setLastSeasonTriggered(lastSeason);
    }
  }, [autoResume]);

  // Standalone Home Screen auto-resume: run the ordinary Continue path after mount
  // cutscene registration, cancelling the first scheduled microtask under StrictMode.
  useEffect(() => {
    if (!autoResume) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) handlePlay();
    });
    return () => {
      cancelled = true;
    };
  }, [autoResume, handlePlay]);

  // Gameplay cutscene subscriber (sits out the initial loading phase so it cannot
  // interfere with the loading-screen season cutscene).
  useEffect(() => {
    const unsubscribe = cutsceneManager.subscribe((state) => {
      if (isLoadingCutscene) return;

      setIsCutscenePlaying(state.isPlaying);

      if (state.isPlaying) {
        callbacksRef.current.onGameplayCutsceneStart();
      }

      if (state.completedCutscenes.length > 0) {
        state.completedCutscenes.forEach((id) => {
          gameState.markCutsceneCompleted(id);
        });
      }

      if (state.lastSeasonTriggered) {
        gameState.setLastSeasonTriggered(state.lastSeasonTriggered);
      }
    });

    return unsubscribe;
  }, [isLoadingCutscene]);

  const handleLoadingCutsceneComplete = useCallback((action: CutsceneCompletionAction) => {
    debugLog('App', 'Loading cutscene animation finished');
    loadingCutsceneDoneRef.current = true;
    setIsCutscenePlaying(false);

    // Record completion directly because the gameplay subscriber above sits out
    // the entire loading phase.
    if (action.cutsceneId) {
      gameState.markCutsceneCompleted(action.cutsceneId);
    }
  }, []);

  const handleCutsceneComplete = useCallback((action: CutsceneCompletionAction) => {
    // If the subscriber fell back to `{ action: 'return' }` (because `endCutscene()`
    // clears `currentCutscene` before notifying), look up the cutscene definition.
    let resolvedAction = action;
    if (action.action === 'return' && action.cutsceneId) {
      const cutscene = getCutsceneById(action.cutsceneId);
      if (cutscene && cutscene.onComplete.action !== 'return') {
        resolvedAction = {
          ...cutscene.onComplete,
          cutsceneId: action.cutsceneId,
        };
      }
    }

    if (resolvedAction.action === 'transition' && resolvedAction.mapId && resolvedAction.position) {
      callbacksRef.current.onMapTransition(resolvedAction.mapId, resolvedAction.position);
    }

    if (action.cutsceneId === 'fairy_oak_midnight') {
      onFairyQueenFirstMeeting();
    } else if (action.cutsceneId === 'fairy_oak_midnight_return') {
      grantFairyFormPotion();
    } else if (action.cutsceneId === 'build_snowman') {
      const pos = snowmanManager.placeRandom('village');
      if (pos) callbacksRef.current.onMapTransition('village', pos);
    }

    // Wizard Trials: intro cutscenes precede a mini-game rather than a map transition.
    if (action.cutsceneId === 'wizard_trials_wits_intro') {
      miniGameManager.consumeStartRequirements('sliding-crate-puzzle');
      callbacksRef.current.openUI('miniGame', {
        activeMiniGameId: 'sliding-crate-puzzle',
        miniGameTriggerData: {
          triggerType: 'mapLocation',
          position: { x: 12, y: 7 },
          extra: { mapId: 'wizard_trials', x: 12, y: 7 },
        },
      });
    } else if (action.cutsceneId === 'wizard_trials_agility_intro') {
      miniGameManager.consumeStartRequirements('test-of-agility');
      callbacksRef.current.openUI('miniGame', {
        activeMiniGameId: 'test-of-agility',
        miniGameTriggerData: {
          triggerType: 'mapLocation',
          position: { x: 7, y: 4 },
          extra: { mapId: 'strength_trial', x: 7, y: 4 },
        },
      });
    } else if (action.cutsceneId === 'wizard_trials_apprentice_pass') {
      // Runs after `onMapTransition` above has already moved the player into `wizard_trials`.
      spawnWizardTrialsMordecaiIfAbsent();
    }

    setIsCutscenePlaying(false);
  }, []);

  const finishLoadingCutscene = useCallback(() => {
    debugLog('App', 'Entering the game');
    setIsLoadingCutscene(false);
  }, []);

  return {
    showSplashScreen,
    isCutscenePlaying,
    isLoadingCutscene,
    handlePlay,
    handleCutsceneComplete,
    handleLoadingCutsceneComplete,
    finishLoadingCutscene,
  };
}

/**
 * Lift the loading veil once the title screen is gone, any loading-screen season
 * cutscene has finished playing, and PixiJS has finished preparing the first map.
 */
export function useEnterWorldWhenReady({
  showSplashScreen,
  isLoadingCutscene,
  isCutscenePlaying,
  isPixiInitialized,
  finishLoadingCutscene,
}: UseEnterWorldWhenReadyProps): void {
  const isGameReady = isLoadingCutscene && !isCutscenePlaying && isPixiInitialized;
  useEffect(() => {
    if (!showSplashScreen && isGameReady) {
      finishLoadingCutscene();
    }
  }, [showSplashScreen, isGameReady, finishLoadingCutscene]);
}
