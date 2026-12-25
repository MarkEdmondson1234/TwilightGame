/**
 * Clearing brambles in the forest. Some side paths are overgrown, and there is
 * something rare behind each of those. No tool is needed: a few good tugs.
 *
 * What is cleared stays cleared for the day (utils/forestProgress.ts), for this
 * player only.
 */
import { FOREST_TRAIL } from '../constants';
import { isForest } from '../maps/forest/stretches';
import { mapManager } from '../maps/MapManager';
import { distanceToBox, solidBoxOf } from '../maps/mine/mineGrid';
import { npcManager } from '../NPCManager';
import { TileType, type Position } from '../types';
import { audioManager } from './AudioManager';
import { forestDay } from './forestProgress';
import { metadataCache } from './MetadataCache';
import { staminaManager } from './StaminaManager';

export interface TugResult {
  /** False when the player was too tired, which they have already been told. */
  tugged: boolean;
  message: string;
  messageType: 'info' | 'success';
}

/** Tugs so far at each patch. Forgotten when the game closes. */
const tugs = new Map<string, number>();

const tileAt = (x: number, y: number) => mapManager.getCurrentMap()?.grid[y]?.[x];
const reachTo = (player: Position, { x, y }: Position) =>
  distanceToBox(player, solidBoxOf(TileType.BRAMBLES, x, y)!);

function bramblesNear({ x, y }: Position): Position[] {
  const found: Position[] = [];
  for (let ty = Math.floor(y) - 2; ty <= Math.floor(y) + 2; ty++) {
    for (let tx = Math.floor(x) - 2; tx <= Math.floor(x) + 2; tx++) {
      if (tileAt(tx, ty) === TileType.BRAMBLES) found.push({ x: tx, y: ty });
    }
  }
  return found;
}

/** The brambles whose picture covers a clicked point. */
export function bramblesAt(point: Position, mapId: string): Position | null {
  if (!isForest(mapId)) return null;
  const sprite = metadataCache.getMetadata(TileType.BRAMBLES)!;
  const middle = ({ x, y }: Position) => ({
    x: x + sprite.offsetX + sprite.spriteWidth / 2,
    y: y + sprite.offsetY + sprite.spriteHeight / 2,
  });
  const away = (at: Position) => Math.hypot(middle(at).x - point.x, middle(at).y - point.y);
  return (
    bramblesNear(point)
      .filter(
        (at) =>
          Math.abs(middle(at).x - point.x) <= sprite.spriteWidth / 2 &&
          Math.abs(middle(at).y - point.y) <= sprite.spriteHeight / 2
      )
      .sort((a, b) => away(a) - away(b))[0] ?? null
  );
}

/** Any of the patch will do, as it all comes away together. */
export const areInReach = (player: Position, at: Position): boolean =>
  wholePatch(at).some((tile) => reachTo(player, tile) <= FOREST_TRAIL.BRAMBLE_REACH);

export function tugAt(at: Position, mapId: string): TugResult {
  if (!staminaManager.performActivity('forage')) {
    return { tugged: false, message: '', messageType: 'info' };
  }
  audioManager.playSfx('sfx_till');
  const patch = wholePatch(at);
  const key = `${mapId}:${Math.min(...patch.map(({ x, y }) => y * 1000 + x))}`;
  const done = (tugs.get(key) ?? 0) + 1;
  if (done < FOREST_TRAIL.BRAMBLE_TUGS) {
    tugs.set(key, done);
    // Once for each patch: a toast for every tug buries the screen.
    const message = done === 1 ? 'The brambles are coming loose. Keep going!' : '';
    return { tugged: true, message, messageType: 'info' };
  }
  tugs.delete(key);
  for (const { x, y } of patch) mapManager.setTile(x, y, TileType.GRASS);
  forestDay.recordCleared(mapId, patch);
  const message = patch.length > 1 ? 'You found a hidden path!' : 'You cleared the brambles away.';
  return { tugged: true, message, messageType: 'success' };
}

/** The action key or button. Null when it already means something else here. */
export function tugNearby(player: Position, mapId: string): (TugResult & { at: Position }) | null {
  if (!isForest(mapId)) return null;
  const at = bramblesNear(player)
    .filter((brambles) => areInReach(player, brambles))
    .sort((a, b) => reachTo(player, a) - reachTo(player, b))[0];
  if (!at || mapManager.getTransitionAt(player) || npcManager.getNPCAtPosition(player)) return null;
  return { ...tugAt(at, mapId), at };
}

/** Brambles across a path all come away together. */
function wholePatch(start: Position): Position[] {
  const patch = [{ x: start.x, y: start.y }];
  for (let i = 0; i < patch.length; i++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = patch[i].x + dx;
        const y = patch[i].y + dy;
        if (tileAt(x, y) !== TileType.BRAMBLES) continue;
        if (!patch.some((tile) => tile.x === x && tile.y === y)) patch.push({ x, y });
      }
    }
  }
  return patch;
}
