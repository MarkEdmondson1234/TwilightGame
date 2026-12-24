/** What this player has dug out and beaten in the mines today. */
import { TileType, type MapDefinition, type Position } from '../types';
import { DayProgress } from './dayProgress';

export const MINE_PROGRESS_KEY = 'twilight_mine_day';

export const isMine = (mapId: string | null | undefined): mapId is string =>
  !!mapId && /^cave_\d+$/.test(mapId);

const mineDay = new DayProgress({
  key: MINE_PROGRESS_KEY,
  isHere: isMine,
  ground: TileType.MINE_FLOOR,
});

export const recordDug = (mapId: string, tiles: Position[]): void =>
  mineDay.recordCleared(mapId, tiles);
export const recordBeaten = (npcId: string, mapId: string | null): void =>
  mineDay.recordBeaten(npcId, mapId);
export const applyMineProgress = (map: MapDefinition): MapDefinition => mineDay.apply(map);
