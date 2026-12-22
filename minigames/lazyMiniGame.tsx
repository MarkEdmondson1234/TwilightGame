/**
 * lazyMiniGame — load a mini-game's code when it is first played.
 *
 * The mini-games are ~300 KB of code nobody needs to reach the title screen.
 * `lazyMiniGame` keeps a definition's `component` an ordinary component, with
 * the loading screen and the failure screen built in, so MiniGameHost does not
 * need to know.
 *
 * The failure screen matters. Each deploy replaces the hashed chunk files, so a
 * tab left open across a deploy asks for a file that no longer exists; without
 * it that rejection reaches the global ErrorBoundary and the whole game goes
 * down. `preloadMiniGames()` makes it rare by fetching every chunk in the
 * background shortly after play starts.
 */

import React, { Suspense, lazy, type ComponentType } from 'react';
import { reportErrorOnce } from '../utils/errorReporting';
import { Z_MINI_GAME, zClass } from '../zIndex';
import type { MiniGameComponentProps } from './types';

type MiniGameComponent = ComponentType<MiniGameComponentProps>;

const preloaders: Array<() => Promise<unknown>> = [];

const Screen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className={`${zClass(Z_MINI_GAME)} fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#1a1a2e] p-4 text-center text-amber-100`}
  >
    {children}
  </div>
);

const BUTTON = 'min-h-11 rounded-lg border border-amber-600/60 bg-amber-800/70 px-6 text-amber-100';

const LoadFailed: React.FC<MiniGameComponentProps> = ({ onClose }) => (
  <Screen>
    <p>This game could not be loaded. Refreshing usually helps, and your progress is saved.</p>
    <div className="flex gap-3">
      <button className={BUTTON} onClick={() => window.location.reload()}>
        Refresh
      </button>
      <button className={BUTTON} onClick={onClose}>
        Not now
      </button>
    </div>
  </Screen>
);

export function lazyMiniGame(load: () => Promise<MiniGameComponent>): MiniGameComponent {
  // One request at a time, but a failed preload is forgotten so that opening
  // the game tries again.
  let pending: Promise<MiniGameComponent> | null = null;
  const loadOnce = () => {
    pending ??= load().catch((error: unknown) => {
      pending = null;
      throw error;
    });
    return pending;
  };
  preloaders.push(loadOnce);

  const Game = lazy(async () => {
    try {
      return { default: await loadOnce() };
    } catch (error) {
      reportErrorOnce(error, 'game_crash', { stage: 'mini-game chunk' });
      return { default: LoadFailed };
    }
  });

  return function LazyMiniGame(props: MiniGameComponentProps) {
    return (
      <Suspense
        fallback={
          <Screen>
            <p>Loading…</p>
          </Screen>
        }
      >
        <Game {...props} />
      </Suspense>
    );
  };
}

/** Fetch every mini-game in turn. Failures are ignored: opening the game retries. */
export async function preloadMiniGames(): Promise<void> {
  for (const preload of preloaders) await preload().catch(() => undefined);
}
