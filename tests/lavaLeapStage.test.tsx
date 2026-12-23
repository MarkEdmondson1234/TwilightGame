/**
 * In a lava level, Lava Leap is that level's one stage. Winning it has to count
 * however the player goes out, because it is the only way to raise the bridge.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MiniGameContext } from '../minigames/types';
import type { State } from '../minigames/lava-leap/engine';
import { LavaLeapGame } from '../minigames/lava-leap/LavaLeapGame';

const finishStages = vi.hoisted(() => vi.fn(() => true));
const winning = vi.hoisted(() => ({ now: false }));
vi.mock('../utils/lavaProgress', () => ({
  finishStages,
  stageHere: (mapId?: string) => (mapId?.startsWith('lava_') ? 'grotto' : null),
}));
vi.mock('../minigames/lava-leap/engine', async (load) => {
  const engine = await load<typeof import('../minigames/lava-leap/engine')>();
  return {
    ...engine,
    step: (state: State, ...rest: unknown[]) => {
      if (winning.now) state.won = true;
      return (engine.step as (...args: unknown[]) => unknown)(state, ...rest);
    },
  };
});
vi.mock('../firebase/safe', () => ({ whenFirebaseSettled: async () => false }));
vi.mock('../GameState', () => ({ gameState: { getSelectedCharacter: () => null } }));
vi.mock('../utils/characterSprites', () => ({
  DEFAULT_CHARACTER: {},
  generateCharacterSprites: () => ({ right: ['test.png'], left: ['test.png'] }),
}));

let frame: FrameRequestCallback | undefined;
beforeEach(() => {
  winning.now = false;
  finishStages.mockClear();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function play(mapId: string, saved: object = {}) {
  const onClose = vi.fn();
  const onComplete = vi.fn();
  const context = {
    triggerData: { triggerType: 'direct' },
    storage: { load: () => saved, save: vi.fn() },
    actions: { playSfx: vi.fn() },
    gameState: { currentMapId: mapId },
  } as unknown as MiniGameContext;
  render(<LavaLeapGame context={context} onClose={onClose} onComplete={onComplete} />);
  return { onClose, onComplete };
}
function win() {
  fireEvent.click(screen.getByText('Enter the cavern'));
  winning.now = true;
  act(() => {
    for (let now = performance.now(), i = 0; i < 12; i++) frame?.((now += 1000 / 60));
  });
}

describe('a stage in a lava level', () => {
  it('opens on that stage, and raises the bridge when it is finished', () => {
    const { onComplete } = play('lava_1');
    expect(screen.getByRole('heading', { name: 'Crystal Grotto' })).toBeTruthy();
    win();
    fireEvent.click(screen.getByText('Return to the caverns'));
    expect(finishStages).toHaveBeenCalledWith(['grotto']);
    expect(onComplete.mock.calls[0][0]).toMatchObject({
      goldReward: 30,
      progressData: { routesCompleted: ['grotto'] },
    });
    expect(onComplete.mock.calls[0][0].message).toContain('bridge rises');
  });

  it('counts a win even if the player presses Leave', () => {
    const { onClose, onComplete } = play('lava_1');
    win();
    fireEvent.click(screen.getByText('Leave'));
    expect(finishStages).toHaveBeenCalledWith(['grotto']);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('pays gold once for each stage, and nothing for leaving early', () => {
    const again = play('lava_1', { completed: true, routesCompleted: ['grotto'] });
    win();
    fireEvent.click(screen.getByText('Leave'));
    expect(again.onComplete.mock.calls[0][0].goldReward).toBe(0);
    cleanup();
    winning.now = false;
    const early = play('lava_1');
    fireEvent.click(screen.getByText('Leave'));
    expect(early.onComplete).not.toHaveBeenCalled();
    expect(early.onClose).toHaveBeenCalled();
  });

  it('is the whole expedition anywhere else', () => {
    play('wizard_trials');
    expect(screen.queryByRole('heading', { name: 'Crystal Grotto' })).toBeNull();
    expect(screen.getByText(/then choose one of three cave passages/)).toBeTruthy();
  });
});
