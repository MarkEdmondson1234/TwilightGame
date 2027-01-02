import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { CutsceneState } from '../utils/CutsceneManager';

const hoisted = vi.hoisted(() => {
  const subscribers = new Set<(state: CutsceneState) => void>();
  let managerState: CutsceneState = {
    isPlaying: false,
    currentCutscene: null,
    currentSceneIndex: 0,
    completedCutscenes: [],
    lastPlayedAt: {},
  };

  return {
    subscribers,
    getManagerState: () => managerState,
    setManagerState: (next: Partial<CutsceneState>) => {
      managerState = { ...managerState, ...next };
    },
    emitManagerState: (next: Partial<CutsceneState>) => {
      managerState = { ...managerState, ...next };
      subscribers.forEach((cb) => cb(managerState));
    },
    resetManager: () => {
      subscribers.clear();
      managerState = {
        isPlaying: false,
        currentCutscene: null,
        currentSceneIndex: 0,
        completedCutscenes: [],
        lastPlayedAt: {},
      };
    },
    registerCutscenes: vi.fn(),
    loadState: vi.fn(),
    startSeasonCutsceneIfDue: vi.fn<() => string | null>(() => null),
    hasSelectedCharacter: vi.fn(() => true),
    getPlayerLocation: vi.fn(() => ({ mapId: 'village', position: { x: 10, y: 12 } })),
    getCompletedCutscenes: vi.fn(() => ['intro']),
    getLastSeasonTriggered: vi.fn<() => string | undefined>(() => 'autumn'),
    markCutsceneCompleted: vi.fn(),
    setLastSeasonTriggered: vi.fn(),
    markTitleExit: vi.fn(),
    startPlayTracking: vi.fn(),
    onFairyQueenFirstMeeting: vi.fn(),
    grantFairyFormPotion: vi.fn(),
    placeRandomSnowman: vi.fn<() => { x: number; y: number } | null>(() => ({ x: 15, y: 16 })),
    consumeStartRequirements: vi.fn(),
    spawnWizardTrialsMordecaiIfAbsent: vi.fn(),
  };
});

vi.mock('../utils/CutsceneManager', () => ({
  cutsceneManager: {
    registerCutscenes: hoisted.registerCutscenes,
    loadState: hoisted.loadState,
    startSeasonCutsceneIfDue: hoisted.startSeasonCutsceneIfDue,
    getState: () => hoisted.getManagerState(),
    subscribe: (listener: (state: CutsceneState) => void) => {
      hoisted.subscribers.add(listener);
      return () => {
        hoisted.subscribers.delete(listener);
      };
    },
  },
}));

vi.mock('../GameState', () => ({
  gameState: {
    hasSelectedCharacter: hoisted.hasSelectedCharacter,
    getPlayerLocation: hoisted.getPlayerLocation,
    getCompletedCutscenes: hoisted.getCompletedCutscenes,
    getLastSeasonTriggered: hoisted.getLastSeasonTriggered,
    markCutsceneCompleted: hoisted.markCutsceneCompleted,
    setLastSeasonTriggered: hoisted.setLastSeasonTriggered,
  },
}));

vi.mock('../utils/sessionDiagnostics', () => ({
  markTitleExit: hoisted.markTitleExit,
}));

vi.mock('../utils/playActivity', () => ({
  startPlayTracking: hoisted.startPlayTracking,
}));

vi.mock('../data/questHandlers/fairyQueenHandler', () => ({
  onFirstMeetingComplete: hoisted.onFairyQueenFirstMeeting,
  grantFairyFormPotion: hoisted.grantFairyFormPotion,
}));

vi.mock('../utils/SnowmanManager', () => ({
  snowmanManager: {
    placeRandom: hoisted.placeRandomSnowman,
  },
}));

vi.mock('../minigames/MiniGameManager', () => ({
  miniGameManager: {
    consumeStartRequirements: hoisted.consumeStartRequirements,
  },
}));

vi.mock('../utils/npcs/mine/mordecai', () => ({
  spawnWizardTrialsMordecaiIfAbsent: hoisted.spawnWizardTrialsMordecaiIfAbsent,
}));

import {
  initialiseCutscenes,
  useCutsceneController,
  useEnterWorldWhenReady,
} from '../hooks/useCutsceneController';

describe('useCutsceneController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.resetManager();
    hoisted.startSeasonCutsceneIfDue.mockReturnValue(null);
    hoisted.hasSelectedCharacter.mockReturnValue(true);
    hoisted.placeRandomSnowman.mockReturnValue({ x: 15, y: 16 });
  });

  it('starts in loading-cutscene mode so the first paint is covered (#17)', () => {
    const { result } = renderHook(() =>
      useCutsceneController({
        autoResume: false,
        setShowSplashScreen: vi.fn(),
        openUI: vi.fn(),
        onDismissWorldUI: vi.fn(),
        onMapTransition: vi.fn(),
      })
    );

    expect(result.current.isLoadingCutscene).toBe(true);
    expect(result.current.isCutscenePlaying).toBe(false);
  });

  it('registers all cutscenes and restores saved state via initialiseCutscenes()', () => {
    initialiseCutscenes();

    expect(hoisted.registerCutscenes).toHaveBeenCalledTimes(1);
    expect(hoisted.registerCutscenes.mock.calls[0][0].length).toBeGreaterThan(0);
    expect(hoisted.loadState).toHaveBeenCalledWith(['intro'], 'autumn');
  });

  it('starts a due season cutscene on Play, persists season up front, and enters world after cutscene + Pixi readiness', () => {
    hoisted.startSeasonCutsceneIfDue.mockImplementation(() => {
      hoisted.setManagerState({ isPlaying: true, lastSeasonTriggered: 'winter' });
      return 'season_change_winter';
    });

    const setShowSplashScreen = vi.fn();
    const { result, rerender } = renderHook(
      ({ showSplashScreen, isPixiInitialized }) => {
        const controller = useCutsceneController({
          autoResume: false,
          setShowSplashScreen,
          openUI: vi.fn(),
          onDismissWorldUI: vi.fn(),
          onMapTransition: vi.fn(),
        });
        useEnterWorldWhenReady({
          showSplashScreen,
          isLoadingCutscene: controller.isLoadingCutscene,
          isCutscenePlaying: controller.isCutscenePlaying,
          isPixiInitialized,
          finishLoadingCutscene: controller.finishLoadingCutscene,
        });
        return controller;
      },
      { initialProps: { showSplashScreen: true, isPixiInitialized: false } }
    );

    act(() => {
      result.current.handlePlay();
    });

    expect(setShowSplashScreen).toHaveBeenCalledWith(false);
    expect(hoisted.markTitleExit).toHaveBeenCalledWith('continue', false);
    expect(hoisted.startPlayTracking).toHaveBeenCalledTimes(1);
    expect(hoisted.startSeasonCutsceneIfDue).toHaveBeenCalledWith({
      mapId: 'village',
      position: { x: 10, y: 12 },
    });
    expect(result.current.isCutscenePlaying).toBe(true);
    expect(result.current.isLoadingCutscene).toBe(true);
    expect(hoisted.setLastSeasonTriggered).toHaveBeenCalledWith('winter');

    // Loading cutscene finishes while PixiJS is still loading textures
    act(() => {
      result.current.handleLoadingCutsceneComplete({
        action: 'none',
        cutsceneId: 'season_change_winter',
      });
    });

    expect(result.current.isCutscenePlaying).toBe(false);
    expect(hoisted.markCutsceneCompleted).toHaveBeenCalledWith('season_change_winter');
    expect(result.current.isLoadingCutscene).toBe(true);

    // Once splash is dismissed and PixiJS finishes initialising, loading curtain lifts
    rerender({ showSplashScreen: false, isPixiInitialized: true });
    expect(result.current.isLoadingCutscene).toBe(false);
  });

  it('enters the world immediately on Play when no season cutscene is due and PixiJS is ready', () => {
    hoisted.hasSelectedCharacter.mockReturnValue(false);
    const setShowSplashScreen = vi.fn();

    const { result, rerender } = renderHook(
      ({ showSplashScreen, isPixiInitialized }) => {
        const controller = useCutsceneController({
          autoResume: false,
          setShowSplashScreen,
          openUI: vi.fn(),
          onDismissWorldUI: vi.fn(),
          onMapTransition: vi.fn(),
        });
        useEnterWorldWhenReady({
          showSplashScreen,
          isLoadingCutscene: controller.isLoadingCutscene,
          isCutscenePlaying: controller.isCutscenePlaying,
          isPixiInitialized,
          finishLoadingCutscene: controller.finishLoadingCutscene,
        });
        return controller;
      },
      { initialProps: { showSplashScreen: true, isPixiInitialized: true } }
    );

    act(() => {
      result.current.handlePlay();
    });

    expect(hoisted.markTitleExit).toHaveBeenCalledWith('new', false);
    expect(result.current.isCutscenePlaying).toBe(false);

    rerender({ showSplashScreen: false, isPixiInitialized: true });
    expect(result.current.isLoadingCutscene).toBe(false);
  });

  it('schedules handlePlay via microtask when autoResume is true and cancels on early unmount', async () => {
    const setShowSplashScreen = vi.fn();

    const first = renderHook(() =>
      useCutsceneController({
        autoResume: true,
        setShowSplashScreen,
        openUI: vi.fn(),
        onDismissWorldUI: vi.fn(),
        onMapTransition: vi.fn(),
      })
    );
    // Simulate StrictMode immediate unmount before microtask drains
    first.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(setShowSplashScreen).not.toHaveBeenCalled();

    renderHook(() =>
      useCutsceneController({
        autoResume: true,
        setShowSplashScreen,
        openUI: vi.fn(),
        onDismissWorldUI: vi.fn(),
        onMapTransition: vi.fn(),
      })
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(setShowSplashScreen).toHaveBeenCalledWith(false);
    expect(hoisted.markTitleExit).toHaveBeenCalledWith('continue', true);
  });

  it('ignores subscriber broadcasts during loading and syncs UI/state during gameplay', () => {
    const onDismissWorldUI = vi.fn();

    const { result } = renderHook(() =>
      useCutsceneController({
        autoResume: false,
        setShowSplashScreen: vi.fn(),
        openUI: vi.fn(),
        onDismissWorldUI,
        onMapTransition: vi.fn(),
      })
    );

    // Broadcast during loading phase is ignored by gameplay subscriber
    act(() => {
      hoisted.emitManagerState({
        isPlaying: true,
        completedCutscenes: ['should_ignore'],
        lastSeasonTriggered: 'spring',
      });
    });
    expect(onDismissWorldUI).not.toHaveBeenCalled();
    expect(hoisted.markCutsceneCompleted).not.toHaveBeenCalled();

    // Lift loading curtain and emit gameplay cutscene start + completion
    act(() => {
      result.current.finishLoadingCutscene();
    });
    expect(result.current.isLoadingCutscene).toBe(false);

    act(() => {
      hoisted.emitManagerState({
        isPlaying: true,
        completedCutscenes: ['elder_memory'],
        lastSeasonTriggered: 'summer',
      });
    });

    expect(result.current.isCutscenePlaying).toBe(true);
    expect(onDismissWorldUI).toHaveBeenCalledTimes(1);
    expect(hoisted.markCutsceneCompleted).toHaveBeenCalledWith('elder_memory');
    expect(hoisted.setLastSeasonTriggered).toHaveBeenCalledWith('summer');
  });

  it('routes gameplay cutscene completions across fallback transitions, Fairy Queen, Snowman, and Wizard Trials', () => {
    const openUI = vi.fn();
    const onMapTransition = vi.fn();

    const { result } = renderHook(() =>
      useCutsceneController({
        autoResume: false,
        setShowSplashScreen: vi.fn(),
        openUI,
        onDismissWorldUI: vi.fn(),
        onMapTransition,
      })
    );

    // 1. Fallback { action: 'return' } resolves real transition from cutscene registry (exhaustion -> mums_kitchen)
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'return',
        cutsceneId: 'exhaustion',
      });
    });
    expect(onMapTransition).toHaveBeenCalledWith('mums_kitchen', expect.any(Object));
    expect(result.current.isCutscenePlaying).toBe(false);

    // 2. Fairy Queen completions
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'fairy_oak_midnight',
      });
    });
    expect(hoisted.onFairyQueenFirstMeeting).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'fairy_oak_midnight_return',
      });
    });
    expect(hoisted.grantFairyFormPotion).toHaveBeenCalledTimes(1);

    // 3. Build snowman places random village snowman and transitions there
    onMapTransition.mockClear();
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'build_snowman',
      });
    });
    expect(hoisted.placeRandomSnowman).toHaveBeenCalledWith('village');
    expect(onMapTransition).toHaveBeenCalledWith('village', { x: 15, y: 16 });

    // 4. Wizard Trials mini-game launches & apprentice pass Mordecai spawn
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'wizard_trials_wits_intro',
      });
    });
    expect(hoisted.consumeStartRequirements).toHaveBeenCalledWith('sliding-crate-puzzle');
    expect(openUI).toHaveBeenCalledWith(
      'miniGame',
      expect.objectContaining({ activeMiniGameId: 'sliding-crate-puzzle' })
    );

    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'wizard_trials_agility_intro',
      });
    });
    expect(hoisted.consumeStartRequirements).toHaveBeenCalledWith('test-of-agility');
    expect(openUI).toHaveBeenCalledWith(
      'miniGame',
      expect.objectContaining({ activeMiniGameId: 'test-of-agility' })
    );

    act(() => {
      result.current.handleCutsceneComplete({
        action: 'transition',
        cutsceneId: 'wizard_trials_apprentice_pass',
        mapId: 'wizard_trials',
        position: { x: 8, y: 10 },
      });
    });
    expect(hoisted.spawnWizardTrialsMordecaiIfAbsent).toHaveBeenCalledTimes(1);
  });
});
