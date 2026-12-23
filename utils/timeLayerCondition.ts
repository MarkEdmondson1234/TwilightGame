/**
 * Pure evaluation of a room layer's 'time' condition (day/sunset/night and season).
 * Kept out of BackgroundImageLayer so it can be tested without PixiJS, and so the
 * map-coverage test can check every season x phase against the real map definitions.
 */
import type { FixedDayPhase, MapDefinition, TimeLayerCondition } from '../types';
import { TimeManager } from './TimeManager';

export function matchesTimeCondition(
  condition: TimeLayerCondition,
  phase: FixedDayPhase,
  season: string
): boolean {
  const { showWhen, seasons } = condition;
  if (showWhen !== undefined) {
    const phases = Array.isArray(showWhen) ? showWhen : [showWhen];
    if (!phases.includes(phase)) return false;
  }
  if (seasons !== undefined && !(seasons as readonly string[]).includes(season)) return false;
  return true;
}

/**
 * The paintings a room shows right now: those without a condition, and those for
 * this hour and season. Layers that follow a quest or a chore load on arrival.
 */
export function getRoomLayerUrls(map: MapDefinition | undefined): string[] {
  const { hour, season } = TimeManager.getCurrentTime();
  const phase = TimeManager.getFixedDayPhase(hour);
  return (map?.layers ?? []).flatMap((layer) => {
    if (layer.type !== 'image') return [];
    const { condition } = layer;
    const showing =
      !condition || (condition.type === 'time' && matchesTimeCondition(condition, phase, season));
    return showing ? [layer.image] : [];
  });
}
