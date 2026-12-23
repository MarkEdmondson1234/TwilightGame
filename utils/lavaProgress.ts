/**
 * Which Lava Leap stages this player has finished, and the bridges that raises.
 *
 * It belongs to the player, not the level: a friend in the same cavern still has
 * their own stages to finish before their bridge comes up.
 */
import { gameState } from '../GameState';
import { mapManager } from '../maps/MapManager';
import { isLavaMaze, LAVA_STAGES, stageForDepth, stageQuest } from '../maps/lava/levels';
import type { CourseId } from '../minigames/lava-leap/courses';
import { TileType, type MapDefinition, type Position } from '../types';
import { distanceToBox, solidBoxOf } from '../maps/mine/mineGrid';
import { npcManager } from '../NPCManager';
import { MINING } from '../constants';
import { eventBus, GameEvent } from './EventBus';
import { metadataCache } from './MetadataCache';

/** From when finishing Lava Leap once opened every level. */
const OLD_QUEST = 'lava_leap_passage';
const OLD_PROGRESS_KEY = 'twilight_minigame_lava-leap';

export const isStageFinished = (stage: CourseId): boolean =>
  gameState.isQuestStarted(stageQuest(stage)) && gameState.getQuestStage(stageQuest(stage)) >= 1;

function remember(stage: CourseId): void {
  if (isStageFinished(stage)) return;
  gameState.startQuest(stageQuest(stage));
  gameState.setQuestStage(stageQuest(stage), 1);
  gameState.completeQuest(stageQuest(stage));
}

/** Players who finished Lava Leap before it was split up keep what they did. */
function carryOverOldProgress(): void {
  if (!gameState.isQuestStarted(OLD_QUEST) || isStageFinished('lava')) return;
  remember('lava');
  try {
    const saved = JSON.parse(localStorage.getItem(OLD_PROGRESS_KEY) ?? '{}') as {
      routesCompleted?: string[];
    };
    for (const stage of LAVA_STAGES) if (saved.routesCompleted?.includes(stage)) remember(stage);
  } catch {
    // Unreadable: they keep the first stage, which everybody had to finish.
  }
}

/** Raise the bridges of a freshly built level if its stage is already finished. */
export function applyLavaProgress(map: MapDefinition, depth: number): MapDefinition {
  carryOverOldProgress();
  if (isStageFinished(stageForDepth(depth))) {
    for (const row of map.grid) {
      row.forEach((tile, x) => {
        if (tile === TileType.LAVA_BRIDGE_SUNK) row[x] = TileType.LAVA_BRIDGE;
      });
    }
  }
  return map;
}

/** The stage in the lava level the player is standing in, or null anywhere else. */
export const stageHere = (mapId: string | null | undefined): CourseId | null =>
  isLavaMaze(mapId) ? stageForDepth(gameState.getLavaDepth()) : null;

/** Note finished stages. Returns whether that raised a bridge where the player is. */
export function finishStages(stages: CourseId[]): boolean {
  stages.forEach(remember);
  const map = mapManager.getCurrentMap();
  const here = stageHere(map?.id);
  if (!map || !here || !stages.includes(here)) return false;
  let raised = false;
  map.grid.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (tile !== TileType.LAVA_BRIDGE_SUNK) return;
      mapManager.setTile(x, y, TileType.LAVA_BRIDGE);
      raised = true;
    })
  );
  return raised;
}

// --- The way into the stage -------------------------------------------------------

function findCave(mapId: string): Position | null {
  const map = mapManager.getCurrentMap();
  if (!isLavaMaze(mapId) || map?.id !== mapId) return null;
  for (let y = 0; y < map.grid.length; y++) {
    const x = map.grid[y].indexOf(TileType.LAVA_LEAP_CAVE);
    if (x >= 0) return { x, y };
  }
  return null;
}

/** Whether the picture of the cave covers a clicked point. */
export function isLeapCaveAt(point: Position, mapId: string): boolean {
  const cave = findCave(mapId);
  if (!cave) return false;
  const sprite = metadataCache.getMetadata(TileType.LAVA_LEAP_CAVE)!;
  const left = cave.x + sprite.offsetX;
  const top = cave.y + sprite.offsetY;
  return (
    point.x >= left &&
    point.x <= left + sprite.spriteWidth &&
    point.y >= top &&
    point.y <= top + sprite.spriteHeight
  );
}

export function isLeapCaveInReach(player: Position, mapId: string): boolean {
  const cave = findCave(mapId);
  if (!cave) return false;
  const box = solidBoxOf(TileType.LAVA_LEAP_CAVE, cave.x, cave.y)!;
  return distanceToBox(player, box) <= MINING.LIFT_REACH;
}

export const enterLeapCave = (): void => eventBus.emit(GameEvent.LEAP_CAVE_ENTERED, {});

/** The action key or button. Somebody to talk to comes first. Returns whether it opened. */
export function enterLeapCaveNearby(player: Position, mapId: string): boolean {
  if (!isLeapCaveInReach(player, mapId) || npcManager.getNPCAtPosition(player)) return false;
  enterLeapCave();
  return true;
}
