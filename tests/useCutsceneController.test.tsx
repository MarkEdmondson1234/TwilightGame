/**
 * Domain-controller tests for `hooks/useCutsceneController.ts`.
 *
 * Covers the extracted title-exit → loading-veil / season-cutscene → gameplay-cutscene
 * lifecycle so `App.tsx` only wires the controller without owning cutscene branching:
 * - Initial state (`showSplashScreen`, `isCutscenePlaying`, `isLoadingCutscene`)
 * - Mount cutscene registration & saved state restoration, plus standalone `autoResume`
 * - `handlePlay` season-cutscene start, upfront `lastSeasonTriggered` persistence, and
 *   no-cutscene fast path
 * - `handleLoadingCutsceneComplete` + `useEnterWorldWhenReady` lifting the loading veil
 *   only once the splash is gone, any loading cutscene has ended, and PixiJS is ready
 * - Gameplay `cutsceneManager.subscribe` overlay dismissal & persistence sync (gated off
 *   during `isLoadingCutscene`)
 * - `handleCutsceneComplete` fallback action lookup, map transitions, Fairy Queen quest
 *   hooks, snowman placement, and Wizard Trials mini-game / Mordecai triggers
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { gameState } from '../GameState';
import { cutsceneManager } from '../utils/CutsceneManager';
import { TimeManager } from '../utils/TimeManager';
import { snowmanManager } from '../utils/SnowmanManager';
import { miniGameManager } from '../minigames/MiniGameManager';
import * as fairyQueenHandler from '../data/questHandlers/fairyQueenHandler';
import * as mineNpcs from '../utils/npcs/mine';
import * as sessionDiagnostics from '../utils/sessionDiagnostics';
import * as playActivity from '../utils/playActivity';
import {
  useCutsceneController,
  useEnterWorldWhenReady,
  type UseCutsceneControllerProps,
} from '../hooks/useCutsceneController';

const currentSeasonKey = () => TimeManager.getCurrentTime().season.toLowerCase();

function makeProps(overrides: Partial<UseCutsceneControllerProps> = {}): UseCutsceneControllerProps {
  return {
    autoResume: false,
    onMapTransition: vi.fn(),
    openUI: vi.fn(),
    onGameplayCutsceneStart: vi.fn(),
    ...overrides,
  };
}

describe('useCutsceneController', () => {
  beforeEach(() => {
    localStorage.clear();
    cutsceneManager.endCutscene();
    cutsceneManager.loadState([], undefined);
  });

  afterEach(() => {
    cleanup();
    cutsceneManager.endCutscene();
    vi.restoreAllMocks();
  });

  it('starts behind the splash screen and loading veil, restoring saved cutscene progress on mount', () => {
    vi.spyOn(gameState, 'getCompletedCutscenes').mockReturnValue(['fairy_oak_midnight']);
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(currentSeasonKey());

    const { result } = renderHook(() => useCutsceneController(makeProps()));

    expect(result.current.showSplashScreen).toBe(true);
    expect(result.current.isCutscenePlaying).toBe(false);
    expect(result.current.isLoadingCutscene).toBe(true);
    expect(cutsceneManager.getState().completedCutscenes).toContain('fairy_oak_midnight');
    expect(cutsceneManager.getState().lastSeasonTriggered).toBe(currentSeasonKey());
  });

  it('dismisses the splash screen, starts a due season cutscene, and persists the season immediately on handlePlay', () => {
    const setLastSeasonSpy = vi.spyOn(gameState, 'setLastSeasonTriggered');
    const markTitleExitSpy = vi.spyOn(sessionDiagnostics, 'markTitleExit');
    const startTrackingSpy = vi.spyOn(playActivity, 'startPlayTracking');
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(undefined);

    const { result } = renderHook(() => useCutsceneController(makeProps()));

    act(() => {
      result.current.handlePlay();
    });

    expect(result.current.showSplashScreen).toBe(false);
    expect(result.current.isCutscenePlaying).toBe(true);
    expect(result.current.isLoadingCutscene).toBe(true);
    expect(markTitleExitSpy).toHaveBeenCalledWith(expect.any(String), false);
    expect(startTrackingSpy).toHaveBeenCalledTimes(1);
    expect(setLastSeasonSpy).toHaveBeenCalledWith(currentSeasonKey());
  });

  it('skips starting a cutscene on handlePlay when the current season was already seen', () => {
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(currentSeasonKey());

    const { result } = renderHook(() => useCutsceneController(makeProps()));

    act(() => {
      result.current.handlePlay();
    });

    expect(result.current.showSplashScreen).toBe(false);
    expect(result.current.isCutscenePlaying).toBe(false);
    expect(result.current.isLoadingCutscene).toBe(true);
  });

  it('auto-resumes through handlePlay after mount when autoResume is true', async () => {
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(currentSeasonKey());
    const markTitleExitSpy = vi.spyOn(sessionDiagnostics, 'markTitleExit');

    const { result } = renderHook(() => useCutsceneController(makeProps({ autoResume: true })));
    expect(result.current.showSplashScreen).toBe(false);

    await act(async () => {
      await Promise.resolve();
    });

    expect(markTitleExitSpy).toHaveBeenCalledWith(expect.any(String), true);
  });

  it('records loading cutscene completion and lifts the loading veil only once PixiJS is ready', () => {
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(undefined);
    const markCompletedSpy = vi.spyOn(gameState, 'markCutsceneCompleted');

    const { result, rerender } = renderHook(
      ({ pixiReady }: { pixiReady: boolean }) => {
        const controller = useCutsceneController(makeProps());
        useEnterWorldWhenReady({
          showSplashScreen: controller.showSplashScreen,
          isLoadingCutscene: controller.isLoadingCutscene,
          isCutscenePlaying: controller.isCutscenePlaying,
          isPixiInitialized: pixiReady,
          finishLoadingCutscene: controller.finishLoadingCutscene,
        });
        return controller;
      },
      { initialProps: { pixiReady: false } }
    );

    act(() => {
      result.current.handlePlay();
    });
    expect(result.current.isCutscenePlaying).toBe(true);
    expect(result.current.isLoadingCutscene).toBe(true);

    act(() => {
      result.current.handleLoadingCutsceneComplete({
        action: 'none',
        cutsceneId: `season_change_${currentSeasonKey()}`,
      });
    });

    expect(markCompletedSpy).toHaveBeenCalledWith(`season_change_${currentSeasonKey()}`);
    expect(result.current.isCutscenePlaying).toBe(false);
    // Veil stays up while PixiJS is still warming textures
    expect(result.current.isLoadingCutscene).toBe(true);

    rerender({ pixiReady: true });
    expect(result.current.isLoadingCutscene).toBe(false);
  });

  it('ignores gameplay subscriber events during loading, then dismisses menus and syncs state once in world', () => {
    vi.spyOn(gameState, 'getLastSeasonTriggered').mockReturnValue(currentSeasonKey());
    const onGameplayCutsceneStart = vi.fn();

    const { result } = renderHook(() =>
      useCutsceneController(makeProps({ onGameplayCutsceneStart }))
    );

    // While isLoadingCutscene is true, gameplay subscriber sits out
    act(() => {
      cutsceneManager.startCutscene('exhaustion');
    });
    expect(onGameplayCutsceneStart).not.toHaveBeenCalled();
    act(() => {
      cutsceneManager.endCutscene();
    });

    // Lift loading veil, then trigger a gameplay cutscene
    act(() => {
      result.current.handlePlay();
      result.current.finishLoadingCutscene();
    });
    expect(result.current.isLoadingCutscene).toBe(false);

    act(() => {
      cutsceneManager.startCutscene('exhaustion');
    });
    expect(result.current.isCutscenePlaying).toBe(true);
    expect(onGameplayCutsceneStart).toHaveBeenCalledTimes(1);
  });

  it('resolves fallback completion actions, transitions, quest callbacks, and mini-game launches on handleCutsceneComplete', () => {
    const onMapTransition = vi.fn();
    const openUI = vi.fn();
    const firstMeetingSpy = vi
      .spyOn(fairyQueenHandler, 'onFirstMeetingComplete')
      .mockImplementation(() => {});
    const grantPotionSpy = vi
      .spyOn(fairyQueenHandler, 'grantFairyFormPotion')
      .mockImplementation(() => {});
    const snowmanSpy = vi
      .spyOn(snowmanManager, 'placeRandom')
      .mockReturnValue({ x: 14, y: 18 });
    const consumeReqsSpy = vi
      .spyOn(miniGameManager, 'consumeStartRequirements')
      .mockReturnValue(true);
    const spawnMordecaiSpy = vi
      .spyOn(mineNpcs, 'spawnWizardTrialsMordecaiIfAbsent')
      .mockImplementation(() => {});

    const { result } = renderHook(() =>
      useCutsceneController(makeProps({ onMapTransition, openUI }))
    );

    // 1. 'return' fallback resolves actual 'transition' from cutscene definition ('exhaustion' → mums_kitchen)
    act(() => {
      result.current.handleCutsceneComplete({ action: 'return', cutsceneId: 'exhaustion' });
    });
    expect(onMapTransition).toHaveBeenCalledWith('mums_kitchen', expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));

    // 2. Fairy Queen completions
    act(() => {
      result.current.handleCutsceneComplete({ action: 'none', cutsceneId: 'fairy_oak_midnight' });
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'fairy_oak_midnight_return',
      });
    });
    expect(firstMeetingSpy).toHaveBeenCalledTimes(1);
    expect(grantPotionSpy).toHaveBeenCalledTimes(1);

    // 3. Build snowman places random village snowman and transitions there
    onMapTransition.mockClear();
    act(() => {
      result.current.handleCutsceneComplete({ action: 'none', cutsceneId: 'build_snowman' });
    });
    expect(snowmanSpy).toHaveBeenCalledWith('village');
    expect(onMapTransition).toHaveBeenCalledWith('village', { x: 14, y: 18 });

    // 4. Wizard Trials intro cutscenes launch their mini-games
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'wizard_trials_wits_intro',
      });
      result.current.handleCutsceneComplete({
        action: 'none',
        cutsceneId: 'wizard_trials_agility_intro',
      });
    });
    expect(consumeReqsSpy).toHaveBeenCalledWith('sliding-crate-puzzle');
    expect(consumeReqsSpy).toHaveBeenCalledWith('test-of-agility');
    expect(openUI).toHaveBeenCalledWith(
      'miniGame',
      expect.objectContaining({ activeMiniGameId: 'sliding-crate-puzzle' })
    );
    expect(openUI).toHaveBeenCalledWith(
      'miniGame',
      expect.objectContaining({ activeMiniGameId: 'test-of-agility' })
    );

    // 5. Apprentice pass transitions first, then spawns trapped Mordecai
    act(() => {
      result.current.handleCutsceneComplete({
        action: 'transition',
        cutsceneId: 'wizard_trials_apprentice_pass',
        mapId: 'wizard_trials',
        position: { x: 7, y: 10 },
      });
    });
    expect(onMapTransition).toHaveBeenCalledWith('wizard_trials', { x: 7, y: 10 });
    expect(spawnMordecaiSpy).toHaveBeenCalledTimes(1);
    expect(result.current.isCutscenePlaying).toBe(false);
  });
});
