/**
 * useCutsceneController - Domain controller for cutscene playback and loading-curtain state
 *
 * Owns:
 * - Loading-screen cutscene mode (`isLoadingCutscene`, defaulting to `true` so the black
 *   curtain covers the first paint before season-cutscene checks run — issue #17)
 * - Active cutscene playback mirror (`isCutscenePlaying`)
 * - Title-screen Play/Continue transition (`handlePlay`) + standalone `autoResume` trigger,
 *   starting any due once-per-season cutscene (`startSeasonCutsceneIfDue`, issue #205)
 * - Loading-cutscene and gameplay-cutscene completion routing (fallback `onComplete`
 *   resolution, map transitions, Fairy Queen quest steps, Snowman placement, Wizard Trials)
 * - `CutsceneManager` state subscription and persistence sync into `gameState`
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Position } from '../types';
import type { UIOverlayName, OpenUIOptions } from './useUIState';
import { cutsceneManager } from '../utils/CutsceneManager';
import { ALL_CUTSCENES, getCutsceneById } from '../data/cutscenes';
import { gameState } from '../GameState';
import { markTitleExit } from '../utils/sessionDiagnostics';
import { startPlayTracking } from '../utils/playActivity';
import {
  onFirstMeetingComplete as onFairyQueenFirstMeeting,
  grantFairyFormPotion,
} from '../data/questHandlers/fairyQueenHandler';
import { snowmanManager } from '../utils/SnowmanManager';
import { miniGameManager } from '../minigames/MiniGameManager';
import { spawnWizardTrialsMordecaiIfAbsent } from '../utils/npcs/mine/mordecai';
import { debugLog } from '../utils/debugLog';

export interface CutsceneCompletionAction {
  action: string;
  cutsceneId?: string;
  mapId?: string;
  position?: { x: number; y: number };
}

export interface UseCutsceneControllerProps {
  /** Whether standalone PWA mode should auto-enter via Continue on mount */
  autoResume: boolean;
  /** Dismiss the title screen overlay when Play/Continue begins */
  setShowSplashScreen: (show: boolean) => void;
  /** Open a UI overlay (used by Wizard Trials intro cutscenes that launch mini-games) */
  openUI: (overlay: UIOverlayName, options?: OpenUIOptions) => void;
  /** Dismiss active world UI overlays, NPC dialogue, and radial menu when a cutscene starts */
  onDismissWorldUI: () => void;
  /** Execute a validated map transition on cutscene completion */
  onMapTransition: (mapId: string, position: Position) => void;
}

export interface UseCutsceneControllerReturn {
  isCutscenePlaying: boolean;
  isLoadingCutscene: boolean;
  handlePlay: () => void;
  handleCutsceneComplete: (action: CutsceneCompletionAction) => void;
  handleLoadingCutsceneComplete: (action: CutsceneCompletionAction) => void;
  finishLoadingCutscene: () => void;
}

export interface UseEnterWorldWhenReadyProps {
  showSplashScreen: boolean;
  isLoadingCutscene: boolean;
  isCutscenePlaying: boolean;
  isPixiInitialized: boolean;
  finishLoadingCutscene: () => void;
}

/**
 * Register all cutscenes and restore persisted completion/season state from `gameState`.
 * Called synchronously during Phase 1 startup initialisation before `handlePlay` runs.
 */
export function initialiseCutscenes(): void {
  cutsceneManager.registerCutscenes(ALL_CUTSCENES);
  const completedCutscenes = gameState.getCompletedCutscenes();
  const lastSeasonTriggered = gameState.getLastSeasonTriggered();
  cutsceneManager.loadState(completedCutscenes, lastSeasonTriggered);
}

/**
 * Lift the loading curtain automatically once the title screen is dismissed,
 * any due season cutscene has finished, and PixiJS textures are ready.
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
      debugLog('App', 'Entering the game');
      finishLoadingCutscene();
    }
  }, [showSplashScreen, isGameReady, finishLoadingCutscene]);
}

export function useCutsceneController({
  autoResume,
  setShowSplashScreen,
  openUI,
  onDismissWorldUI,
  onMapTransition,
}: UseCutsceneControllerProps): UseCutsceneControllerReturn {
  const [isCutscenePlaying, setIsCutscenePlaying] = useState(false);

  // Defaults to true (not false!) so the black loading overlay covers the very
  // first paint, before Play/autoResume has decided whether a season cutscene is
  // due — otherwise interaction prompts near the player's spawn point can render
  // and be clickable for a frame before that resolves (issue #17).
  const [isLoadingCutscene, setIsLoadingCutscene] = useState(true);
  const loadingCutsceneDoneRef = useRef(false);

  // Keep late-bound App callbacks fresh in a ref so inline closures referencing
  // handlers declared further down in App.tsx never re-subscribe CutsceneManager.
  const callbacksRef = useRef({ onDismissWorldUI, onMapTransition });
  callbacksRef.current = { onDismissWorldUI, onMapTransition };

  const finishLoadingCutscene = useCallback(() => {
    setIsLoadingCutscene(false);
  }, []);

  const handleCutsceneComplete = useCallback(
    (action: CutsceneCompletionAction) => {
      // Resolve the real completion action — if the subscriber fell back to { action: 'return' }
      // (because endCutscene() clears currentCutscene before notifying), look up the cutscene
      // definition to find what it actually wanted to do.
      let resolvedAction = action;
      if (action.action === 'return' && action.cutsceneId) {
        const cutscene = getCutsceneById(action.cutsceneId);
        if (cutscene && cutscene.onComplete.action !== 'return') {
          resolvedAction = {
            ...(cutscene.onComplete as CutsceneCompletionAction),
            cutsceneId: action.cutsceneId,
          };
        }
      }

      if (
        resolvedAction.action === 'transition' &&
        resolvedAction.mapId &&
        resolvedAction.position
      ) {
        callbacksRef.current.onMapTransition(resolvedAction.mapId, resolvedAction.position);
      }

      // Handle Fairy Queen cutscene completions
      if (action.cutsceneId === 'fairy_oak_midnight') {
        onFairyQueenFirstMeeting();
      } else if (action.cutsceneId === 'fairy_oak_midnight_return') {
        grantFairyFormPotion();
      } else if (action.cutsceneId === 'build_snowman') {
        // Place the new snowman at a random free village tile and bring the
        // player there — the destination is computed at runtime, so this
        // cannot be expressed as a static onComplete.transition position.
        const pos = snowmanManager.placeRandom('village');
        if (pos) callbacksRef.current.onMapTransition('village', pos);
      }

      // Wizard Trials: these two cutscenes precede a mini-game rather than a map
      // transition (their onComplete is 'none') — launch the mini-game directly here,
      // the same way mapLocationProvider would have without the cutscene in between.
      if (action.cutsceneId === 'wizard_trials_wits_intro') {
        miniGameManager.consumeStartRequirements('sliding-crate-puzzle');
        openUI('miniGame', {
          activeMiniGameId: 'sliding-crate-puzzle',
          miniGameTriggerData: {
            triggerType: 'mapLocation',
            position: { x: 12, y: 7 },
            extra: { mapId: 'wizard_trials', x: 12, y: 7 },
          },
        });
      } else if (action.cutsceneId === 'wizard_trials_agility_intro') {
        miniGameManager.consumeStartRequirements('test-of-agility');
        openUI('miniGame', {
          activeMiniGameId: 'test-of-agility',
          miniGameTriggerData: {
            triggerType: 'mapLocation',
            position: { x: 7, y: 4 },
            extra: { mapId: 'strength_trial', x: 7, y: 4 },
          },
        });
      } else if (action.cutsceneId === 'wizard_trials_apprentice_pass') {
        // The time bubble containing the trapped Mordecai emerges in the antechamber
        // the moment the player passes the trials — this runs after onMapTransition
        // above has already moved the player back into wizard_trials.
        spawnWizardTrialsMordecaiIfAbsent();
      }

      setIsCutscenePlaying(false);
    },
    [openUI]
  );

  // Loading-screen cutscene completion handler (no quest logic, just end cutscene phase)
  const handleLoadingCutsceneComplete = useCallback((action: CutsceneCompletionAction) => {
    debugLog('App', 'Loading cutscene animation finished');
    loadingCutsceneDoneRef.current = true;
    setIsCutscenePlaying(false);

    // Record the completion ourselves. The cutscene subscriber below is the
    // usual route from CutsceneManager into gameState, but it early-returns
    // for the entire loading phase — which is exactly when this cutscene
    // runs, whether it played out or was skipped with Escape.
    if (action.cutsceneId) {
      gameState.markCutsceneCompleted(action.cutsceneId);
    }
    // isLoadingCutscene stays true until PixiJS is also ready — checked in useEnterWorldWhenReady
  }, []);

  // Title screen "Play" or "Continue" — the point where the game actually begins.
  //
  // This is where the season cutscene starts, not on mount: the splash is what
  // covers loading now, so a cutscene started on mount would play to an empty
  // room behind it and mark itself completed without anyone seeing it. Started
  // here, it plays as the curtain between the title screen and the world.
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

    // Persist "this season's cutscene has run" NOW, at the start, not when it
    // ends. The subscriber that normally mirrors CutsceneManager state into
    // gameState deliberately sits out the whole loading phase, so nothing else
    // writes this — and recording it up front also means closing the tab midway
    // through doesn't hand the player the same cutscene again on their next visit.
    const lastSeason = cutsceneManager.getState().lastSeasonTriggered;
    if (lastSeason) {
      gameState.setLastSeasonTriggered(lastSeason);
    }
  }, [autoResume, setShowSplashScreen]);

  // Subscribe to cutscene state changes during gameplay
  useEffect(() => {
    const unsubscribe = cutsceneManager.subscribe((state) => {
      // Don't let gameplay cutscene subscriber interfere with loading cutscene
      if (isLoadingCutscene) return;

      setIsCutscenePlaying(state.isPlaying);

      // Close all UI overlays and dismiss dialogue when cutscene starts
      if (state.isPlaying) {
        callbacksRef.current.onDismissWorldUI();
      }

      // Sync completed cutscenes to game state
      if (state.completedCutscenes.length > 0) {
        state.completedCutscenes.forEach((id) => {
          gameState.markCutsceneCompleted(id);
        });
      }

      // Sync last season triggered to game state
      if (state.lastSeasonTriggered) {
        gameState.setLastSeasonTriggered(state.lastSeasonTriggered);
      }
    });

    return unsubscribe;
  }, [isLoadingCutscene]);

  // Use the ordinary Continue path after mount effects (including cutscene registration)
  // have completed. Cancel the first scheduled start when StrictMode replays mount effects.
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

  return {
    isCutscenePlaying,
    isLoadingCutscene,
    handlePlay,
    handleCutsceneComplete,
    handleLoadingCutsceneComplete,
    finishLoadingCutscene,
  };
}
