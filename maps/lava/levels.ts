/**
 * What each lava level is for. Four mazes, each with one stage of Lava Leap in
 * the middle, then King Lava Frog's lair; then round again, in bigger mazes.
 *
 * Lava *depth* counts only the mazes, because the lair is a fixed map that does
 * not change it. The level a player is shown counts the lair too.
 */
import { hashString } from '../../utils/seededRandom';
import type { Position } from '../../types';
import { COURSES, type CourseId } from '../../minigames/lava-leap/courses';

/** The order the stages are met in: Frost and Wind are learnt in the first. */
export const LAVA_STAGES: readonly CourseId[] = ['lava', 'grotto', 'heights', 'forge'];

const place = (depth: number) => (Math.max(1, depth) - 1) % LAVA_STAGES.length;
const round = (depth: number) => Math.floor((Math.max(1, depth) - 1) / LAVA_STAGES.length);

export const stageForDepth = (depth: number): CourseId => LAVA_STAGES[place(depth)];

/** Past the last stage, the way deeper is through the lair. */
export const leadsToLair = (depth: number): boolean => place(depth) === LAVA_STAGES.length - 1;

/** The level number shown to the player. */
export const lavaLevel = (depth: number): number => Math.max(1, depth) + round(depth);

export const lavaLevelName = (depth: number): string =>
  `${COURSES[stageForDepth(depth)].name}, Lava Level ${lavaLevel(depth)}`;

/** Maze size in cells. Stops growing so a phone never has to draw a huge level. */
export function lavaMazeSize(depth: number): { cols: number; rows: number; caverns: number } {
  if (depth <= 2) return { cols: 6, rows: 5, caverns: 2 };
  if (depth <= LAVA_STAGES.length) return { cols: 7, rows: 5, caverns: 2 };
  return { cols: 8, rows: 6, caverns: 3 };
}

/**
 * How dark it is away from the lava. The first level is never the darkest;
 * below that some are bright, some dusky and some lit by nothing but the rivers.
 * It changes with the day, like the maze, so everybody there sees the same.
 */
const BRIGHT = 0;
const DUSKY = 0.5;
const DARK = 0.82;
export function lavaDarkness(seed: number, depth: number): number {
  const kinds = depth <= 1 ? [BRIGHT, DUSKY] : [BRIGHT, DUSKY, DARK, DARK];
  return kinds[hashString(`lava light:${seed}`) % kinds.length];
}

/** The quest that remembers a finished stage. Saved and synchronised with the others. */
export const stageQuest = (stage: CourseId): string => `lava_leap_${stage}`;

export const isLavaMaze = (mapId: string | null | undefined): mapId is string =>
  !!mapId && /^lava_\d+$/.test(mapId);

/** Where you arrive. The same on every level, so any map can link here. */
export const LAVA_WAY_IN: Position = { x: 6, y: 14 };
export const LAVA_SPAWN: Position = { x: 7, y: 18 };
