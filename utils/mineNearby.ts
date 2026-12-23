/**
 * Mining with the action key or button: the nearest rock in reach, unless the
 * player is somewhere the button already means something else.
 */
import { mapManager } from '../maps/MapManager';
import { npcManager } from '../NPCManager';
import type { Position } from '../types';
import { rockInReach, swingAt, type SwingResult } from './mining';

export function mineNearby(
  player: Position,
  mapId: string
): (SwingResult & { at: Position }) | null {
  const rock = rockInReach(player, mapId);
  if (!rock || mapManager.getTransitionAt(player) || npcManager.getNPCAtPosition(player)) {
    return null;
  }
  return { ...swingAt(rock, mapId), at: { x: rock.x, y: rock.y } };
}
