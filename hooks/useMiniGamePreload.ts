import { useEffect } from 'react';
import { TIMING } from '../constants';
import { preloadMiniGames } from '../minigames/lazyMiniGame';

/**
 * Fetch the mini-games' code shortly after the player enters the world, so
 * opening one is instant and a later deploy cannot remove its files first.
 * The delay keeps it from competing with the first map's textures.
 */
export function useMiniGamePreload(inWorld: boolean): void {
  useEffect(() => {
    if (!inWorld) return;
    const timer = window.setTimeout(
      () => void preloadMiniGames(),
      TIMING.MINI_GAME_PRELOAD_DELAY_MS
    );
    return () => window.clearTimeout(timer);
  }, [inWorld]);
}
