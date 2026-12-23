/**
 * The mine lift: how far down this player's lift goes, and finding it from
 * where they stand or click. It belongs to the player, so a friend who has
 * never been past level 3 cannot ride to 20.
 */
import { MINING } from '../constants';
import { mapManager } from '../maps/MapManager';
import { isLiftLevel, LIFT_POSITION, liftStops } from '../maps/mine/lift';
import { distanceToBox, solidBoxOf } from '../maps/mine/mineGrid';
import { npcManager } from '../NPCManager';
import { TileType, type Position } from '../types';
import { reportErrorOnce } from './errorReporting';
import { eventBus, GameEvent } from './EventBus';
import { MINE_LIFT_KEY, writeProgress } from './localProgress';
import { metadataCache } from './MetadataCache';
import { isMine } from './mineProgress';

/** Kept for this visit even if the device cannot store it. */
let deepestThisVisit = 1;

/** The deepest stop this player has reached. */
export function deepestStop(): number {
  const saved = Number(localStorage.getItem(MINE_LIFT_KEY));
  return Math.max(deepestThisVisit, Number.isFinite(saved) ? saved : 1);
}

export const availableStops = (): number[] => liftStops(deepestStop());

/** Note arriving on a level. Returns whether that opened a new stop. */
export function reachLevel(depth: number): boolean {
  if (!isLiftLevel(depth) || depth <= deepestStop()) return false;
  deepestThisVisit = depth;
  try {
    writeProgress(MINE_LIFT_KEY, String(depth));
  } catch (error) {
    reportErrorOnce(error, 'persistence', { what: 'mine lift' });
  }
  return true;
}

const hasLift = (mapId: string): boolean =>
  isMine(mapId) &&
  mapManager.getCurrentMap()?.grid[LIFT_POSITION.y]?.[LIFT_POSITION.x] === TileType.MINE_LIFT;

/** Whether the picture of the lift covers a clicked point. */
export function isLiftAt(point: Position, mapId: string): boolean {
  if (!hasLift(mapId)) return false;
  const sprite = metadataCache.getMetadata(TileType.MINE_LIFT)!;
  const left = LIFT_POSITION.x + sprite.offsetX;
  const top = LIFT_POSITION.y + sprite.offsetY;
  return (
    point.x >= left &&
    point.x <= left + sprite.spriteWidth &&
    point.y >= top &&
    point.y <= top + sprite.spriteHeight
  );
}

export function isLiftInReach(player: Position, mapId: string): boolean {
  if (!hasLift(mapId)) return false;
  const box = solidBoxOf(TileType.MINE_LIFT, LIFT_POSITION.x, LIFT_POSITION.y)!;
  return distanceToBox(player, box) <= MINING.LIFT_REACH;
}

export const openLift = (): void => eventBus.emit(GameEvent.MINE_LIFT_OPENED, {});

/** The action key or button. Somebody to talk to comes first. Returns whether it opened. */
export function openLiftNearby(player: Position, mapId: string): boolean {
  if (!isLiftInReach(player, mapId) || npcManager.getNPCAtPosition(player)) return false;
  openLift();
  return true;
}
