/**
 * Mini-games load on demand, and a failed load never takes the game down.
 *
 * A deploy replaces the hashed chunk files, so a tab left open across one asks
 * for a file that is gone. Unhandled, that reaches the global ErrorBoundary and
 * the player loses the whole game rather than one mini-game.
 *
 * The last test keeps the download small: one direct import of a game component
 * from a definition puts that game back in the bundle, with nothing to show it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lazyMiniGame, preloadMiniGames } from '../minigames/lazyMiniGame';
import { useMiniGamePreload } from '../hooks/useMiniGamePreload';
import { TIMING } from '../constants';
import type { MiniGameComponentProps } from '../minigames/types';

const props = (): MiniGameComponentProps => ({
  context: {} as MiniGameComponentProps['context'],
  onClose: vi.fn(),
  onComplete: vi.fn(),
});

afterEach(cleanup);

describe('lazyMiniGame', () => {
  it('shows a loading screen, then the game', async () => {
    const Game = lazyMiniGame(async () => () => <p>Playing</p>);
    render(<Game {...props()} />);
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(await screen.findByText('Playing')).toBeTruthy();
  });

  it('offers a way out when the code cannot be fetched', async () => {
    const Game = lazyMiniGame(() => Promise.reject(new Error('404')));
    const p = props();
    render(<Game {...p} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(p.onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  it('preloads once, and opening retries after a failed preload', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(() => <p>Second try</p>);
    const Game = lazyMiniGame(load);
    await preloadMiniGames();
    render(<Game {...props()} />);
    expect(await screen.findByText('Second try')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('fetches in the background once the player has been in the world a while', () => {
    vi.useFakeTimers();
    const load = vi.fn(() => new Promise<never>(() => {}));
    lazyMiniGame(load);
    const { rerender } = renderHook(({ inWorld }) => useMiniGamePreload(inWorld), {
      initialProps: { inWorld: false },
    });
    vi.advanceTimersByTime(TIMING.MINI_GAME_PRELOAD_DELAY_MS * 2);
    expect(vi.getTimerCount()).toBe(0);
    rerender({ inWorld: true });
    rerender({ inWorld: true });
    expect(vi.getTimerCount()).toBe(1);
    vi.useRealTimers();
  });

  it('every definition loads its component through lazyMiniGame', () => {
    const root = join(process.cwd(), 'minigames');
    const problems = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap(({ name }) => {
        const file = readdirSync(join(root, name)).find((f) => /^definition\.tsx?$/.test(f));
        if (!file) return [`${name}: no definition file`];
        return readFileSync(join(root, name, file), 'utf8').includes('lazyMiniGame(')
          ? []
          : [`${name}/${file}: use lazyMiniGame(() => import(…)) for its component`];
      });
    expect(problems).toEqual([]);
  });
});
