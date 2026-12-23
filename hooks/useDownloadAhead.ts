import { useEffect } from 'react';
import { gameState } from '../GameState';
import { downloadAhead } from '../utils/downloadAhead';
import { getResidentTextureUrls, toSeasonKey } from '../utils/mapTextureSet';
import { getCachedPerformanceSettings } from '../utils/performanceTier';
import { resolveTextureUrl } from '../utils/textureVariants';

/**
 * While `waiting` (the title page is up and the renderer is not started), fetch
 * the files the first map needs. See utils/downloadAhead.ts.
 */
export function useDownloadAhead(waiting: boolean, mapId: string, season: string): void {
  useEffect(() => {
    if (!waiting) return;
    const { halfResolutionSprites, maxConcurrentTextureLoads } = getCachedPerformanceSettings();
    const character = gameState.getSelectedCharacter();
    const urls = getResidentTextureUrls(
      mapId,
      toSeasonKey(season),
      character?.characterId,
      character?.outfit
    ).map((url) => resolveTextureUrl(url, halfResolutionSprites));
    return downloadAhead(urls, maxConcurrentTextureLoads);
  }, [waiting, mapId, season]);
}
