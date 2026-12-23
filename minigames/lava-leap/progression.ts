import type { CourseId } from './courses';
import type { State } from './engine';
import { finishStages } from '../../utils/lavaProgress';

/**
 * Record what a finished run completed. The whole expedition crosses the lava
 * and then one passage, so it counts for both. Returns whether a bridge rose.
 */
export function recordFinishedRun(
  state: State,
  stage: CourseId | null,
  playtest: boolean
): boolean {
  if (playtest || !state.won) return false;
  if (stage) return state.courseId === stage && finishStages([stage]);
  return state.courseId !== 'lava' && finishStages(['lava', state.courseId]);
}
