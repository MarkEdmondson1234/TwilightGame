import { useEffect } from 'react';
import { gameState } from '../GameState';
import { mapManager } from '../maps/MapManager';
import { downloadAhead } from '../utils/downloadAhead';
import { getNeighbourUrls, getResidentTextureUrls, toSeasonKey } from '../utils/mapTextureSet';
import { getCachedPerformanceSettings } from '../utils/performanceTier';
import { textureManager } from '../utils/TextureManager';
import { getRoomLayerUrls } from '../utils/timeLayerCondition';
import { textureFileUrl } from '../utils/textureVariants';

/** One at a time: this must never compete with what the current area still needs. */
const NEIGHBOUR_DOWNLOADS = 1;

/**
 * While `waiting` (the title page is up and the renderer is not started), fetch
 * the files the first map needs. See utils/downloadAhead.ts.
 */
export function useDownloadAhead(waiting: boolean, mapId: string, season: string): void {
  useEffect(() => {
    if (!waiting) return;
    const { halfResolutionSprites, maxConcurrentTextureLoads } = getCachedPerformanceSettings();
    const character = gameState.getSelectedCharacter();
    const urls = [
      ...getResidentTextureUrls(
        mapId,
        toSeasonKey(season),
        character?.characterId,
        character?.outfit
      ),
      ...getRoomLayerUrls(mapManager.getMap(mapId)),
    ].map((url) => textureFileUrl(url, halfResolutionSprites));
    return downloadAhead(urls, maxConcurrentTextureLoads);
  }, [waiting, mapId, season]);
}

/** The player's browser is set to use less data (Android; Safari does not say). */
const wantsLessData = (): boolean =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Once an area has everything it needs (null until then), fetch what is behind
 * its doors, so the next area is there when the player walks in.
 */
export function useNeighbourDownloads(mapId: string | null, season: string): void {
  useEffect(() => {
    if (!mapId) return;
    const { halfResolutionSprites } = getCachedPerformanceSettings();
    const urls = getNeighbourUrls(mapId, toSeasonKey(season), !wantsLessData())
      .filter((url) => !textureManager.hasTexture(url))
      .map((url) => textureFileUrl(url, halfResolutionSprites));
    return downloadAhead(urls, NEIGHBOUR_DOWNLOADS);
  }, [mapId, season]);
}
