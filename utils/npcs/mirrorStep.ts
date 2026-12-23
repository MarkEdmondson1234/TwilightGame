import { Direction, type NPC } from '../../types';

/**
 * Whether to mirror this frame of an up or down walk, or undefined if the
 * character has no up/down pictures. One picture repeated is mirrored on every
 * other step so it appears to walk; separate drawings are shown as drawn.
 */
export function mirrorsVerticalStep(npc: NPC): boolean | undefined {
  const states = npc.animatedStates;
  const pictures = states?.states[states.currentState]?.directionalSprites;
  if (!states || !pictures) return undefined;
  const steps = npc.direction === Direction.Up ? pictures.up : pictures.down;
  if (steps && new Set(steps).size > 1) return false;
  return states.currentFrame % 2 === 1;
}
